# ADR-0001: DOM-based XSS mitigation in equipment and loan rendering

- Status: Accepted
- Date: 11/12/2026

## Context

The starter codebase (`app.js`) rendered both the equipment list and the
active loans list by building HTML as template literal strings and
assigning them directly to `element.innerHTML`. For example:

```javascript
container.innerHTML = loans
  .map(
    (loan) => `
    <div class="loan-card">
        <p>${loan.borrowerName}</p>
    </div>
`,
  )
  .join("");
```

MDN documents that `innerHTML` parses its argument as HTML and
explicitly warns that it is "probably the most common vector for
cross-site scripting (XSS) attacks" when the assigned string includes
unsanitised user input (Mozilla Developer Network, n.d.a).

Borrower name and email are free text fields a staff member types
into the checkout form, not developer controlled data. Testing this
by submitting a borrower name of `<img src=x onerror="alert(1)">`
confirmed the browser created a genuine `<img>` element, whose failed
image load triggered the `onerror` handler and executed arbitrary
JavaScript. This matches the documented example of the same attack
shown in MDN's own security considerations section for `innerHTML`
(Mozilla Developer Network, n.d.a).

OWASP classifies this specific category as DOM based XSS, since the
attack is injected and executed entirely on the client, with no need
for the malicious string to ever touch the server or a database
(OWASP, n.d.a). OWASP's DOM based XSS cheat sheet also notes that
plain encoding of attribute values does not fully protect against
this case when the attribute in question is itself an event handler
such as `onerror`, because the browser implicitly evaluates it as
JavaScript regardless of encoding (OWASP, n.d.a). This means the
underlying risk is structural, caused by where the untrusted string
is written to, rather than caused by any specific character sequence
that could simply be filtered out.

## Decision

Replace all `innerHTML` assignment of dynamic, user derived data with
explicit DOM construction, using `document.createElement()` for
structure and `.textContent` or `.append()` for inserting dynamic
values. MDN states plainly that using `textContent` instead of
`innerHTML` "may prevent XSS attacks" because the assigned value is
always treated as plain text and is never parsed as markup (Mozilla
Developer Network, n.d.b). This was applied to both
`renderEquipmentList()` and `renderActiveLoans()`, since both render
data that either already is, or could in future become, user
supplied.

Alternatives considered:

1. An HTML escaping helper function, manually replacing characters
   such as `<` and `>` before interpolating into a template literal
   still assigned to `innerHTML`. This was rejected because it
   depends on remembering to escape correctly in every future render
   function. OWASP's general Cross Site Scripting Prevention Cheat
   Sheet notes that encoding must match the specific output context
   it is used in and that getting this wrong, or placing untrusted
   data into a "dangerous context" such as an event handler, can
   still result in a successful attack even with encoding applied
   (OWASP, n.d.b). Using safe DOM APIs by default avoids having to
   get that context judgement right on every call site.
2. A sanitisation library such as DOMPurify, which OWASP recommends
   for cases that require inserting legitimately formatted HTML from
   an untrusted source (OWASP, n.d.b). This was rejected for this
   assessment as unnecessary overhead, since the app has no
   requirement to render user supplied HTML formatting of any kind.

## Evidence

Before, using the vulnerable `innerHTML` rendering, the injected
payload executes:

![XSS alert fires](./assets/0001-before-alert-popup.png)

After the change to safe DOM construction, the payload renders as
inert text and no alert fires:

![Payload rendered as inert text](./assets/0001-after-sanitised-text.png)

## Consequences

Positive:

- Borrower and equipment supplied text can never be interpreted as
  HTML or executed as script, regardless of content.
- The fix is structural, meaning it depends on which API is used
  rather than on remembering a manual sanitisation step each time,
  which should make it harder to accidentally regress in future
  tickets.

Negative:

- Render functions are more verbose than the equivalent template
  literal, since each piece of structure is built and appended
  explicitly rather than written as one HTML string.

## References

Mozilla Developer Network (n.d.a) _Element: innerHTML property_.
Available at: https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML
(Accessed: 11 December 2026).

Mozilla Developer Network (n.d.b) _Node: textContent property_.
Available at: https://developer.mozilla.org/en-US/docs/Web/API/Node/textContent
(Accessed: 11 December 2026).

OWASP (n.d.a) _DOM based XSS Prevention Cheat Sheet_. Available at:
https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html
(Accessed: 11 December 2026).

OWASP (n.d.b) _Cross Site Scripting Prevention Cheat Sheet_. Available
at: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html
(Accessed: 11 December 2026).
