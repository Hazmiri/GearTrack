# GT-102 · Equipment category filtering

18 December 2026 · [ADR-0004](../../adr/0004-equipment-category-filtering.md)

## Local browser observations

The first six screenshots use four items. The final screenshot uses a
separate inventory with a fifth item to check how the menu handles a new
category.

| Screenshot                                                                       | Expected                                              | Observed                                                                                          |
| -------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [01 · All](../../adr/assets/0004-01-all-equipment.png)                           | Display the full inventory.                           | 4 of 4. Both cameras, the tripod and the laptop were available. No active loans.                  |
| [02 · Cameras](../../adr/assets/0004-02-cameras-filter.png)                      | Display only cameras.                                 | 2 of 4. Canon EOS R6 and Sony FX3 were both available.                                            |
| [03 · Accessories](../../adr/assets/0004-03-accessories-filter.png)              | Display only accessories.                             | 1 of 4. The Manfrotto Tripod was the only item.                                                   |
| [04 · Checkout](../../adr/assets/0004-04-filter-after-checkout.png)              | Keep Cameras selected when a camera goes on loan.     | 2 of 4. The Canon was available. The Sony was loaned and appeared in Active Loans.                |
| [05 · Independent panels](../../adr/assets/0004-05-independent-active-loans.png) | Keep the Sony loan visible when selecting Laptops.    | 1 of 4. The MacBook was the only item on the left. The Sony could still be returned on the right. |
| [06 · Return](../../adr/assets/0004-06-filter-after-return.png)                  | Keep Laptops selected after the Sony is returned.     | 1 of 4. The MacBook remained visible and Active Loans was empty.                                  |
| [07 · Additional category](../../adr/assets/0004-07-dynamic-category.png)        | Offer Audio when the inventory includes a microphone. | 1 of 5. Only the test microphone appeared. The sample Sony loan remained visible.                 |

Checking the names as well as the totals matters. Accessories and
Laptops both give 1 of 4. A stale tripod card could therefore pass a
check based on the count alone.

## What the screenshots cannot show

Two screenshots cannot establish whether the browser reloaded between
them. In a separate automated run, the [navigation check](../GT-102-Navigation-Check.html)
recorded four changes and no additional page loads. The same document
remained open throughout.

Screenshot 06 shows that the loan disappeared. It does not show the
Sony’s availability because Laptops is still selected. In a separate
Chromium run, selecting Cameras after the return showed both cameras
available with Checkout buttons. The stored Sony loan was marked
`returned` and the camera was `available`.

## How to repeat

1. Serve GearTrack over local HTTP in a fresh private session. Return
   the sample Sony loan to start with four available items.
2. Select All, Cameras and Accessories. Return to Cameras and check out
   the Sony using fictional details and a future date.
3. Select Laptops. Return the Sony from Active Loans. Check the laptop
   remains visible, then switch to Cameras to check availability.
4. In a separate test session, add a fifth available item named Test
   microphone with category Audio. Reload once to load the new inventory.
   Select Audio without editing the HTML.

The [integration report](GT-102-integration-checks.md) records the
function, navigation and regression results. The [earlier report](GT-102-browser-checks.md)
covers the initial version before the filter became a separate module.
