# GearTrack · Independent Integrity & Date Helper Checks

Completed (UTC): 2026-12-18T13:08:22.574Z

Result: 9 passed, 0 failed.

| Check | Expected | Observed | Result |
| --- | --- | --- | --- |
| Healthy records report 0 integrity issues | `0` | `0` | Pass |
| Duplicate active loans on EQ-102 trigger reconciliation alert | `true` | `true` | Pass |
| getStats() counts 1 distinct overdue item despite 2 overdue loan rows | `items=1 / loans=2` | `items=1 / loans=2` | Pass |
| Active loan pointing to available item is detected | `true` | `true` | Pass |
| Loaned item with zero active loans is detected | `true` | `true` | Pass |
| daysBetween() returns negative for past, 0 for today, positive for future | `-3 / 0 / 7` | `-3 / 0 / 7` | Pass |
| addLocalDays(+7) rolls cleanly across New Year boundary | `2027-01-03` | `2027-01-03` | Pass |
| activeLoansCsv(null) returns valid header row without throwing | `Loan ID,Equipment Name,Borrower Name,Borrower Email,Due Date\r\n` | `Loan ID,Equipment Name,Borrower Name,Borrower Email,Due Date\r\n` | Pass |
| quoteField() guards full-width equals sign and leading spaces | `"'＝SUM(1,2)"` | `"'＝SUM(1,2)"` | Pass |
