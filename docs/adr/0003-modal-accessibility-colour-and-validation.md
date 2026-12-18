# ADR-0003: Modal accessibility, layered validation, and colour contrast for the checkout flow

- Status: Accepted
- Date: 17/12/2026
- Feature: GT-101 · Checkout Equipment modal

## Context

GT-101 required a modal for staff to check out available equipment,
collecting a borrower name, email, and return date, then calling
`dataService.saveLoan()`. A naive implementation carries several
risks that are easy to miss without deliberate checks: a modal built
from a plain `<div>` does not manage keyboard focus or dismissal on
its own, leaving the rest of the page reachable by Tab while the
dialog is meant to be the only active thing on screen; relying on a
single layer of validation can look thorough while leaving real gaps,
such as a required text field that technically has content but is
only whitespace; comparing dates without accounting for timezone can
misclassify a legitimate same-day return as being in the past; and
colour choices made by eye, without measurement, can fail contrast
requirements that are only obvious once actually tested.

## Decision

1. **Use the native `<dialog>` element rather than a plain `<div>`.**
   Calling `.showModal()` promotes the dialog to the browser's top
   layer, which automatically renders a `::backdrop`, traps keyboard
   focus and Tab navigation inside the dialog, makes the rest of the
   page, including `<main>`, inert to pointer and screen reader
   interaction while open, and closes the dialog on Escape, all
   without custom focus-management or keydown-listener code (Mozilla
   Developer Network, n.d.a; Mozilla Developer Network, n.d.b).
2. **Layer native HTML5 constraint validation with manual checks,
   and treat each layer as covering a distinct gap rather than
   duplicating the other.** `type="email"` and `required` on the
   borrower email field cause the browser to block form submission
   and show its own validation message before the `submit` event
   ever fires, so a malformed or empty email never reaches the
   custom validation code at all. However, `required` alone does not
   reject a value that is technically present but meaningless, such
   as a borrower name of a single space, so `borrowerName` is
   trimmed and checked for emptiness in the submit handler
   specifically to close that gap. A manual past-date check on
   `dueDate` is also kept even though the date input's `min`
   attribute already restricts the native date picker to today or
   later, since a user can still type a date manually in some
   browsers, bypassing the picker's restriction.
3. **Compare the due date against the local calendar day, not UTC.**
   `new Date().toLocaleDateString('en-CA')` was used instead of
   `new Date().toISOString().slice(0, 10)` specifically because
   `toISOString()` always returns the date in UTC. For any user
   whose local time is behind UTC, which includes the UK outside
   British Summer Time, the local calendar day can still be, for
   example, the 17th, while the UTC day has already rolled over to
   the 18th late in the local evening. A same-day return date
   entered by the user would then be incorrectly rejected as being
   in the past. `toLocaleDateString('en-CA')`, called with no
   explicit `timeZone` option, uses the browser's local timezone by
   default, and the `en-CA` locale happens to format dates in
   year-month-day order, which is what allows the result to be
   compared directly as a string against the ISO-formatted
   `dueDate`.
4. **Reuse the existing `--danger-text` / `--danger-bg` variables for
   `#checkout-error` rather than keep the hex values first used
   during development.** Both the original `#checkout-error` colours
   and the existing `--danger-text` / `--danger-bg` pair were
   measured against WCAG 2.1 Success Criterion 1.4.3, which requires
   a contrast ratio of at least 4.5:1 for normal text at Level AA,
   and 7:1 at Level AAA (W3C, n.d.). Both pairs passed comfortably,
   but since the starter stylesheet already defined a danger colour
   pair for this exact purpose, reusing it avoids maintaining two
   separate colour pairs for the same semantic meaning.

## Alternatives considered

- **A plain `<div>` styled to look like a modal.** This would have
  required manually trapping focus inside the dialog, manually
  restoring focus to the triggering element on close, and adding a
  `keydown` listener to detect and handle the Escape key, all
  behaviour `<dialog>` provides without additional code.
- **Relying on native HTML5 validation alone, with no manual
  JavaScript checks.** This was rejected because `required` does not
  reject whitespace-only input, and because a user can still bypass
  a date input's `min` restriction by typing a date directly in some
  browsers.
- **`new Date().toISOString().slice(0, 10)` for the date
  comparison.** More immediately familiar to a reader unfamiliar with
  locale formatting quirks, but rejected because it operates in UTC
  and can misclassify a legitimate same-day date as being in the
  past, depending on the user's timezone and time of day.

## Evidence

All three colour pairs used in the checkout modal were measured with
the WebAIM Contrast Checker (WebAIM, n.d.) against WCAG 2.1 Success
Criterion 1.4.3 (W3C, n.d.):

| Element / Token                           | Foreground | Background | Ratio   | Result        |
| ----------------------------------------- | ---------- | ---------- | ------- | ------------- |
| Initial `#checkout-error` (superseded)    | `#991B1B`  | `#FEF2F2`  | 7.59:1  | AA & AAA Pass |
| `.modal-subtitle`                         | `#2d3748`  | `#FFFFFF`  | 11.98:1 | AA & AAA Pass |
| `--danger-text` / `--danger-bg` (adopted) | `#742A2A`  | `#FED7D7`  | 7.55:1  | AA & AAA Pass |

![WebAIM Contrast Checker showing #991B1B on #FEF2F2 with a 7.59:1 contrast ratio, passing WCAG AA and AAA for normal and large text and AA for UI components](./assets/0003-wcag-evidence-checkout-error.png)

![WebAIM Contrast Checker showing #2d3748 on #FFFFFF with a 11.98:1 contrast ratio, passing WCAG AA and AAA for normal and large text and AA for UI components](./assets/0003-wcag-evidence-modal-subtitle.png)

![WebAIM Contrast Checker showing #742A2A on #FED7D7 with a 7.55:1 contrast ratio, passing WCAG AA and AAA for normal and large text and AA for UI components](./assets/0003-wcag-evidence-danger-pair.png)

## Consequences

Positive:

- The modal's focus containment, inert background, and Escape
  handling come from the browser's own implementation of `<dialog>`,
  reducing the amount of custom accessibility code that could
  contain bugs.
- Validation gaps that either layer alone would miss, a
  whitespace-only name or a manually typed past date, are covered by
  the manual checks specifically added for them.
- The due date comparison behaves correctly regardless of the user's
  timezone relative to UTC.
- Reusing an existing, already-verified colour pair keeps the
  stylesheet's danger-state colours consistent in one place.

Negative:

- The reliance on `<dialog>`'s native behaviour means the modal's
  accessibility depends on correct browser implementation of the
  specification, rather than code this project controls directly.
- The manual validation checks duplicate, to a limited extent, logic
  the browser already partially enforces, which is a deliberate
  trade-off for closing specific gaps rather than an oversight.

## References

Mozilla Developer Network (n.d.a) _The Dialog element_. Available at:
https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/dialog
(Accessed: 17 December 2026).

Mozilla Developer Network (n.d.b) _HTMLDialogElement: showModal()
method_. Available at:
https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal
(Accessed: 17 December 2026).

W3C (n.d.) _Understanding Success Criterion 1.4.3: Contrast
(Minimum)_. Available at:
https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html
(Accessed: 17 December 2026).

WebAIM (n.d.) _WebAIM Contrast Checker_. Available at:
https://webaim.org/resources/contrastchecker/ (Accessed: 17 December
2026).
