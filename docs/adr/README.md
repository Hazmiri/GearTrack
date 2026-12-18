# Architectural Decision Records

| Record                                                        | Decision                                                                            | Backlog         |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------- |
| [ADR-0001](0001-xss-mitigation.md)                            | Render equipment and borrower data as text.                                         | GT-103          |
| [ADR-0002](0002-return-flow-transaction-safety.md)            | Recover a partial return without overwriting a newer loan list.                     | GT-104          |
| [ADR-0003](0003-modal-accessibility-colour-and-validation.md) | Use a native checkout dialog, layered validation and an explicit focus destination. | GT-101          |
| [ADR-0004](0004-equipment-category-filtering.md)              | Filter equipment independently of active loans.                                     | GT-102          |
| [ADR-0005](0005-overdue-loans-and-statistics.md)              | Use one local date and the complete inventory for overdue warnings and utilisation. | GT-105 / GT-107 |

The [combined review edition](../review/GearTrack-ADR.html) revisits these decisions against the integrated dashboard, including the search and CSV additions. It has five records and an evaluation appendix. The [walkthrough](../review/GearTrack-Walkthrough.html) shows the application in use.

The earlier GT-102 and GT-104 reports describe historical builds. Consult the [integrated checks](../tests/results/dashboard-checks.md) for the current view, recovery behaviour and browser coverage. See the [plan](../review/plan.md) for dependencies and the order of work.
