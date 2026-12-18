# GT-102 · Earlier browser checks

18 December 2026 · Initial implementation on `feature/GT-102-category-filter`

This record predates the extraction of `filterEquipment()` into its own
module. The file hashes below identify that earlier build. The automated
checkout used the Manfrotto Tripod. The [later screenshots](GT-102-evidence.md)
follow the Sony FX3 instead. See the [integration checks](GT-102-integration-checks.md)
for the results after the change.

## Automated browser check

| Check                           | Expected                                                            | Observed                                                                                                                                      | Result |
| ------------------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| Choices                         | One choice per category, plus All.                                  | All, Cameras, Accessories, Laptops. Cameras appeared once.                                                                                    | Pass   |
| Keyboard                        | Tab reaches Category. Changing the choice updates the list.         | Arrow Down selected Cameras (2 of 4), Accessories (1 of 4) and Laptops (1 of 4). Home restored All (4 of 4). Focus stayed on the selector.    | Pass   |
| Change category only            | No page reload, additional equipment read or change to the records. | No new document request, no additional calls to `getEquipment()` and identical stored values before and after the four changes.               | Pass   |
| Check out and return the tripod | Retain Accessories and update both panels.                          | The tripod remained the sole accessory. Its status changed to loaned and back to available. Focus moved to Active Loans after each operation. | Pass   |
| Return the tripod under Laptops | Keep the laptop visible and remove only the returned loan.          | Both loans remained visible under Cameras and Laptops. After return, the MacBook remained at 1 of 4 and the Sony loan remained active.        | Pass   |
| New category                    | Derive Audio from an extra record without editing HTML.             | Selecting Audio showed only the test microphone, 1 of 5.                                                                                      | Pass   |
| Empty inventory                 | Display an explanation instead of an incorrect count.               | “No equipment to display.” No equipment cards.                                                                                                | Pass   |
| Narrow screen                   | No horizontal scrolling with the sample data.                       | With Accessories selected, the page and viewport both measured 320 CSS pixels across.                                                         | Pass   |

The existing [return service checker](../GearTrack-Return-Check-v2.html) passed 5 of 5 checks. The [return browser checker](../GT-104-Browser-Check.html) passed 6 of 6, including keyboard activation, focus and the saved records after a reload.

## How to repeat

1. Serve a test copy over local HTTP. Open it in a fresh private browser session. Confirm that the Sony FX3 is on loan.
2. After the initial load, clear the Network log, enable Preserve log and filter by Doc. Use Tab, the arrow keys and Home to repeat the choices above. Check the item names as well as the counts. Accessories and Laptops both show 1 of 4.
3. Select Accessories. Check out the tripod using fictional details and a future date. Return it. Repeat the checkout, switch to Cameras and then Laptops, and return the tripod from Active Loans.
4. In a disposable copy, add a fifth item to the initial equipment data with category Audio and name Test microphone. Use fresh storage so the sample records load again. Leave the HTML unchanged. Repeat with an empty equipment and loan list for the empty state.

The automated run counted document requests, wrapped `getEquipment()` temporarily to count calls and compared stored values. The Network panel alone cannot establish the last two results. These checks cover one browser engine and do not assess screen reader announcements or simultaneous changes in other tabs.

## Files tested

SHA-256 of the uploaded files, including their original line endings:

- `index.html`: `619c9508f0cc4dfc756049a9121f136f6a0bacefda4b8a8d72814b34a99be948`
- `js/app.js`: `86bcaafe8cddf0cdd5e90c3e3206fedebaa33bee018b4faa7394ea311084f078`
- `js/dataService.js`: `0fdc177af122d44a6441b668bb5422cb11d5ef6428384242eac3997084e44bd7`
- `css/main.css`: `f32ba61dbbb39dc9b8bba87e36449b720c78b8f3d38ec0526f87073da04a055b`
- `css/components.css`: `d6f0c01b95122780b2c061e0c09075be13ddc1d679cb247c5b7aa4964238c9ce`
