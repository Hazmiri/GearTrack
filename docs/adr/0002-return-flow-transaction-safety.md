# ADR-0002: Rollback Recovery and Concurrent-Write Guard for Equipment Returns

- Status: Accepted
- Date: 16 December 2026
- Feature: GT-104 · Mark Returneds
- Implementation: `2d46b74`

## Context

In [`js/dataService.js`](../../js/dataService.js), `returnLoan(loanId)` updates two separate `localStorage` keys. For the Sony FX3, the loan (`LN-501`) must change from `active` to `returned`, and the camera (`EQ-102`) must change from `loaned` to `available`.

Checking the loan and equipment before saving cannot prevent a later storage failure. For example, `setItem()` can raise a `QuotaExceededError` (MDN contributors, 2025). The browser does not combine the two writes into a single transaction (WHATWG, 2026).

In the original implementation, a failure on the second write left the loan closed while the camera remained on loan. The active list no longer showed the loan. Retrying did not repair the equipment record because `returnLoan()` exited as soon as it found that the loan was already marked as `returned`.

## Decision

1. **Take a snapshot before changing the records.** Serialise the original loan list as `originalLoans`. After updating the two statuses in memory, serialise the amended loan list as `updatedLoans`.
2. **Limit recovery to the second write.** Save `updatedLoans` under `STORAGE_KEYS.LOANS`. If that write fails, there is no previous write from this return to undo. Pass the error to the caller. If saving `STORAGE_KEYS.EQUIPMENT` fails, attempt to restore the original loan list.
3. **Check for intervening changes.** Read `STORAGE_KEYS.LOANS` again. Restore `originalLoans` only if the stored text still matches `updatedLoans`. A mismatch means that restoring the snapshot could overwrite a newer change.
4. **Distinguish a failed return from a failed recovery.** If restoration succeeds, rethrow `saveError`. This lets the operator retry because the loan is active again. If the comparison or restoration fails, report `RETURN_INCOMPLETE` with `saveError` as its cause. The [button handler](../../js/app.js) disables the button on the current card, changes its label to “Return incomplete” and asks staff to check both records before lending the item again.

## Alternatives considered

- **Rely on input validation alone.** Even a valid request can fail during saving. Validation cannot undo a previous write.
- **Restore the original list unconditionally.** Another tab may have recorded a new loan or return. Restoring an older copy of the entire list could erase that change.

## Evidence

### Service verification

The [return checker](../tests/GearTrack-Return-Check-v2.html) used temporary records. Each pair shows the loan status first and the equipment status second.

| Check                                  | [12 December: before the fix](../tests/results/GT-104-before-fix.md) | [15 December: after the fix](../tests/results/GT-104-after-fix.md) |
| -------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 4. Block the second write              | `returned / loaned`                                                  | `active / loaned`                                                  |
| 5. Retry without resetting the records | `returned / loaned`                                                  | `returned / available`                                             |
| All five checks                        | 3 passed, 2 failed                                                   | 5 passed, 0 failed                                                 |

In check 4, rejecting the request was necessary but insufficient. The checker also compared both stored lists with their original contents. Check 5 then reused those records. Resetting them before the retry would have concealed the original defect.

### Browser verification

On 16 December 2026, six browser checks were conducted using Chrome 158 through the local development server.

All six checks passed. The return operation was completed using the keyboard, focus moved to the Active Loans heading, and both the equipment and loan records retained their expected states following a page refresh.

These results complement the five automated service checks. The browser assessment covered a single session and did not establish behaviour under concurrent access or assistive technology.

[Browser test report](../tests/results/GT-104-browser-checks.md)

## Consequences and limitations

The comparison reduces the risk of losing another tab’s changes during recovery. It does not lock the loan list (WHATWG, 2026). For example, a second tab could save a new loan after the first tab reads the list but before it restores the snapshot. The new loan could then be lost. This is a time-of-check to time-of-use race condition (MITRE, n.d.).

Recovery depends on a further write succeeding. If the page closes between the two original writes, the recovery code may never run. Disabling the button affects only the current card. The recorded checks did not exercise a failed restoration or verify the warning shown in that case.

If GearTrack moves to server-side storage in Term 2, a database transaction could group the two updates. The design would still need to specify how to handle competing requests and test that behaviour.

## References

- MDN contributors (2025) [_Storage: setItem() method_](https://developer.mozilla.org/en-US/docs/Web/API/Storage/setItem). MDN Web Docs. Updated 19 August 2025 (Accessed: 16 December 2026).
- MITRE (n.d.) [_CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition_](https://cwe.mitre.org/data/definitions/367.html) (Accessed: 16 December 2026).
- WHATWG (2026) [_HTML Living Standard: Web storage_](https://html.spec.whatwg.org/multipage/webstorage.html) (Accessed: 16 December 2026).
