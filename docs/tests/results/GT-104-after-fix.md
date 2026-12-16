# GearTrack · GT-104 · Loan return checks

Completed (UTC): 2026-12-15T20:59:21.489Z

File: `js/dataService.js`  
SHA-256 of selected file: 71e1abc914acce69d2b3ffb5e1a1ae0e61fa64596d82a18d65abad1a084a0ca8  
Checker: GearTrack-Return-Check-v2.html  
Results: 5 passed, 0 failed, 0 untested.

These checks used temporary records. They did not test the page controls or real browser storage.

| Check | Expected loan / equipment | Observed loan / equipment | Request | Result |
| --- | --- | --- | --- | --- |
| 1. Return the Sony camera | returned / available | returned / available | ok | Pass |
| 2. Repeat the same return | returned / available | returned / available | ok | Pass |
| 3. Reject an unknown loan ID | active / loaned | active / loaned | rejected | Pass |
| 4. Block the second save | active / loaned | active / loaned | rejected | Pass |
| 5. Retry after the failure | returned / available | returned / available | ok | Pass |

## How to repeat

Open the checker and choose the same version of js/dataService.js. The Sony and Canon loans both start active. The Canon must remain on loan throughout.

Checks 1 and 2 use the same Sony loan. Check 3 uses an unknown ID. Check 4 simulates a failure on the second storage write and expects the original records to be restored. Check 5 retries without resetting those records.

A rejected request is expected in checks 3 and 4. If a second write never occurs, the fault and retry checks are marked untested.
