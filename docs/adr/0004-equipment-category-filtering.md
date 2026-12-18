# ADR-0004: Filtering equipment by category without hiding active loans

- Status: Proposed
- Date: 18/12/2026
- Feature: GT-102 · Equipment Category Filtering

## Context

A member of staff looking for a laptop may still need to record the
return of a camera. If both panels followed the Category menu, the
camera loan would disappear just when the member of staff needed it.

[GT-102](../../backlog.md) also requires the menu to reflect the
inventory. The only tripod in the original inventory belongs to
Accessories. Lending it changes its availability, but it is still an
accessory and should remain visible under that category.

## Decision

1. **Build the menu from the full inventory.** In
   [app.js](../../js/app.js), `populateCategoryFilter()` collects distinct
   category names in a `Set` (MDN contributors, n.d.b). Only All is fixed.
   The two cameras therefore share one option, even when one is on loan.
2. **Use the same comparison for the menu and the cards.** The original
   menu could treat `"Cameras"` and `" Cameras "` as separate choices.
   [equipmentFilter.js](../../js/equipmentFilter.js) now supplies
   `normaliseCategory()` for the menu, badges and comparisons. It trims
   surrounding spaces and preserves case. Blank names add no option.
3. **Change the equipment view independently.** Selecting a category
   calls `renderEquipmentCards()` with the inventory already in memory.
   The function `filterEquipment()`
   returns a new array without reading the page or browser storage.
   The matching records remain shared with the original array
   (MDN contributors, n.d.a). Active Loans continues to list outstanding
   loans across all categories.
4. **Retain a valid selection.** After [checkout](./0003-modal-accessibility-colour-and-validation.md)
   or [return](./0002-return-flow-transaction-safety.md), the application
   refreshes both panels because the equipment and loan records have
   changed. It restores the selected category if it still exists and
   selects All otherwise.

## Alternatives considered

- **Write the choices in HTML.** Adding a microphone under Audio would
  then require a separate change to the page.
- **Build the menu from available items alone.** Lending the last item
  in a category would remove the category from the menu.
- **Apply the selection to both panels.** Staff would have to change
  category to process an unrelated return.

## Evidence

The [seven screenshots](../tests/results/GT-102-evidence.md) show why
the two panels need different rules. Selecting Laptops left the Sony
FX3 loan visible. After the return, the MacBook was still the only
item displayed and Active Loans was empty. A separate inventory with
a test microphone added Audio to the menu without an HTML change.

The [browser checks](../tests/results/GT-102-integration-checks.md)
recorded four category changes with no further page loads. In the
spacing test, both camera records appeared under a single option.

## Consequences

The filter can be tested without loading the dashboard. Using the
inventory already in memory avoids a storage read on each selection.
A change in another tab may remain unseen until the next inventory
refresh. The application does not store a preferred category.

## References

MDN contributors (n.d.a) _Array.prototype.filter()_. Available at:
https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/filter
(Accessed: 18 December 2026).

MDN contributors (n.d.b) _Set_. Available at:
https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set
(Accessed: 18 December 2026).
