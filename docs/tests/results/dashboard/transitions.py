"""Two integration risks that require more than a single fixed-time page."""
import argparse
import json
from datetime import datetime, timezone
from functools import partial
from pathlib import Path
from threading import Thread
from dashboard import Quiet, ROOT, ThreadingHTTPServer, sync_playwright


def run(browser, url):
    with browser.new_context(timezone_id="Europe/London") as context:
        context.set_default_timeout(5000)
        p = context.new_page()
        # Set the clock just before UK midnight, then advance it with the dashboard open.
        p.clock.install(time=datetime(2026, 7, 1, 22, 59, 30, tzinfo=timezone.utc))
        p.goto(url)
        p.wait_for_selector(".loan-card")
        p.evaluate("""() => {
          const loans=JSON.parse(localStorage.geartrack_loans);
          loans[0].dueDate='2026-07-01';
          localStorage.geartrack_loans=JSON.stringify(loans);
        }""")
        p.reload()
        p.wait_for_selector(".loan-card")
        before = p.inner_text("#overdue-count")
        assert before == "0 Overdue Loans"
        p.clock.fast_forward(35000)
        p.wait_for_selector(".loan-card.overdue")
        after = p.inner_text("#overdue-count")
        assert after == "1 Overdue Loan"
        assert p.get_attribute("#today", "datetime") == "2026-07-02"
    with browser.new_context(timezone_id="Europe/London") as context:
        context.set_default_timeout(5000)
        a, b = context.new_page(), context.new_page()
        for tab in (a, b):
            tab.clock.set_fixed_time(datetime(2026,12,18,11,tzinfo=timezone.utc))
            tab.goto(url)
            tab.fill("#equipment-search","  MaiN  ")
            tab.wait_for_selector("#no-matches")
            tab.fill("#equipment-search"," CaNoN ")
            tab.wait_for_selector(".equipment-card button")
            assert tab.locator(".equipment-card h3").all_text_contents()==["Canon EOS R6"]
            tab.click(".equipment-card button")
            tab.fill("#borrower-name","Example")
            tab.fill("#borrower-email","test@example.org")
            tab.fill("#return-date","2026-12-22")
        a.click("#checkout-submit")
        b.wait_for_function("document.querySelector('#loaned-percentage').textContent==='50%'")
        b.click("#checkout-submit")
        b.wait_for_selector("#checkout-error")
        conflict = b.inner_text("#checkout-error")
        assert "no longer available" in conflict and b.is_disabled("#checkout-submit")
        assert a.evaluate("JSON.parse(localStorage.geartrack_loans).filter(l=>l.equipmentId==='EQ-101').length") == 1
    return {"ukMidnight":[before, after], "tabs":conflict, "activeCanonLoans":1,
            "nameSearch":"CaNoN after empty result matched Canon EOS R6"}


if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--chromium-path")
    args=parser.parse_args()
    if not __debug__:
        raise SystemExit("Run without -O.")
    with ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=str(Path(args.chromium_path).resolve())
                                       if args.chromium_path else None)
            print(json.dumps(run(browser,f"http://127.0.0.1:{server.server_port}/"),indent=2))
            browser.close()
        server.shutdown()
