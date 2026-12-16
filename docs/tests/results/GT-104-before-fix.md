# GearTrack · GT-104 · Loan return checks

Completed (UTC): 2026-12-12T08:25:01.979Z

File: `js/dataService.js`
SHA-256 of selected file: 368780626986fff250275b1301d8852240f1fb5712192c0a32319014551276d4
Checker: GearTrack-Return-Check-v2.html
Results: 3 passed, 2 failed, 0 untested.

These checks used temporary records. They did not test the page controls or real browser storage.

| Check                        | Expected loan / equipment | Observed loan / equipment | Request  | Result |
| ---------------------------- | ------------------------- | ------------------------- | -------- | ------ |
| 1. Return the Sony camera    | returned / available      | returned / available      | ok       | Pass   |
| 2. Repeat the same return    | returned / available      | returned / available      | ok       | Pass   |
| 3. Reject an unknown loan ID | active / loaned           | active / loaned           | rejected | Pass   |
| 4. Block the second save     | active / loaned           | returned / loaned         | rejected | Fail   |
| 5. Retry after the failure   | returned / available      | returned / loaned         | ok       | Fail   |

## How to repeat

Open the checker and choose the same version of js/dataService.js. The Sony and Canon loans both start active. The Canon must remain on loan throughout.

Checks 1 and 2 use the same Sony loan. Check 3 uses an unknown ID. Check 4 simulates a failure on the second storage write and expects the original records to be restored. Check 5 retries without resetting those records.

A rejected request is expected in checks 3 and 4. If a second write never occurs, the fault and retry checks are marked untested.
