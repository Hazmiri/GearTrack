# GearTrack · GT-104 · Browser check

Started (UTC): 2026-12-16T11:41:52.923Z

Report generated (UTC): 2026-12-16T11:42:17.446Z

Browser identifier: Chrome/158.0.0.0 · http://127.0.0.1:5500

Result: All checks passed. 6 passed, 0 failed, 0 untested.

## Method

Load the locally served application in the browser checker with one active sample loan (LN-501, Sony FX3, EQ-102). Use Tab to reach Mark Returned and press Enter. The checker observes the interface, reads the stored status pair and reloads the application once if the return was saved.

| Check           | Expected                                                                                        | Observed                                    | Result |
| --------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------- | ------ |
| Initial loan    | Sony FX3: EQ-102 loaned, LN-501 the only active loan; return button present.                    | active / loaned; active: 1                  | Pass   |
| Keyboard return | Reach Mark Returned with Tab, then activate it with Enter.                                      | Tab and Enter observed.                     | Pass   |
| Updated lists   | Sony FX3 available with Checkout; no active loans remain.                                       | Available with Checkout; empty list shown.  | Pass   |
| Keyboard focus  | Focus moves to the Active Loans heading (#active-loans-heading).                                | Active Loans heading focused.               | Pass   |
| Saved records   | LN-501 returned and EQ-102 available in localStorage.                                           | returned / available; active: 0             | Pass   |
| After refresh   | A fresh load still shows the available camera, the empty active list and the saved status pair. | returned / available; both lists confirmed. | Pass   |

The loan status is shown first. This check concerns a single browser session. It does not test failure recovery, competing tabs, closing the browser or assistive technology.
