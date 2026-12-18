# GearTrack | Department Equipment Loan Manager

Department staff can check out equipment, track late loans and record returns. Filtering the inventory never hides a return action. The three totals describe the whole department, even if the current search has no matches.

## Run the app

From the project folder serve `index.html` using VS Code Live Server or run:

```powershell
py -m http.server 5501 --bind 127.0.0.1
```

Open [GearTrack](http://127.0.0.1:5501/) in a fresh private window. Opening the HTML directly does not serve ES modules. There is no build step, runtime package install or backend. Closing the last private window ends that browser session.

For a quick demonstration, select Accessories, type `trip` and check out the tripod to `Sample User` at `sample@example.org`, due today. With the original Sony loan outstanding, utilisation changes from 25% to 50%. Select Laptops: the tripod can still be returned on the right. The MacBook stays on the left when the return completes. Use **Clear filters** to see the entire inventory again.

## Where to look

| File                                                              | Responsibility                                                                                                                                        |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| [index.html](index.html)                                          | Stable dashboard headings, labelled controls, status messages and native dialogs.                                                                     |
| [app.js](js/app.js)                                               | Events, rendering, focus, midnight refresh and shared updates after checkout or return.                                                               |
| [dataService.js](js/dataService.js)                               | The sole application storage boundary. Read and write via asynchronous service methods. Validate dates, join IDs and derive utilisation and warnings. |
| [equipmentFilter.js](js/equipmentFilter.js)                       | Category and name/ID matching plus the debounce helper.                                                                                               |
| [loanCsv.js](js/loanCsv.js)                                       | Format active rows separately from browser download handling.                                                                                         |
| [main.css](css/main.css) and [components.css](css/components.css) | Shared colours and layout, card states and form controls.                                                                                             |

Keep native ES modules, `const` by default, `let` for reassignment, camelCase functions, PascalCase constructors and kebab-case CSS selectors. Render record values as text. Keep direct storage access out of the UI; test fixtures deliberately manipulate isolated storage.

## Data and limits

- The keys `geartrack_equipment` and `geartrack_loans` belong to the browser origin. A different port uses separate storage. Use fictional records. There are no accounts or shared database.
- A successful new return clears that loan’s **borrower name and email**, retaining its ID, equipment ID, due date and returned status. Earlier returned records are not scrubbed. Decide whether the department needs a documented retention period before adopting this behaviour.
- A CSV includes active contacts, even for equipment hidden by filters. It is a separate copy; a later return does not remove it. Import fields as text and remove test downloads when finished.
- The browser clock supplies the business date. Recovery checks for a changed value before restoring a failed second write. This cannot make separate storage keys transactional across tabs.

## Scope and evidence

[Original backlog](backlog.md) · [Integration plan](docs/review/plan.md) · [Decision records](docs/adr/README.md) · [Test report](docs/tests/results/dashboard-checks.md) · [Review guide](docs/review/assessment.md)

The core is GT-101 through GT-104. The selected extensions are GT-105 (overdue) and GT-107 (statistics). GT-106 (search) and GT-108 (download) are additional features.

## Repeat the automated checks

The app itself needs no Python packages. For the test suite only, use Python 3.10+ and install the browser builds once. In PowerShell from the repository root:

```powershell
py -m pip install playwright==1.62.0
py -m playwright install chromium firefox webkit
py -B docs/tests/dashboard.py --report "$env:TEMP\geartrack-checks.json"
py -B docs/tests/transitions.py
```

The runners start a loopback server and use isolated browser profiles. The first command for testing runs all three engines. Append `--engines chromium` for a single engine. For a repeat of the optional accessibility scan, add `--axe "C:\path\to\axe.min.js"` with a local copy of axe-core 4.14.1. Only use `--capture` if intentionally replacing the eight dashboard PNGs. Keep the report and screenshots from the same build.

For the earlier in-browser tests open [filter](docs/tests/GT-102-Filter-Check.html), [navigation](docs/tests/GT-102-Navigation-Check.html), [returns](docs/tests/GearTrack-Return-Check-v2.html) and [return UI](docs/tests/GT-104-Browser-Check.html) over the same HTTP server. Use a separate disposable profile with no live loans open. The return tests simulate storage failures.
