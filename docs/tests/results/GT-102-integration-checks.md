# GT-102 · Category filter integration

18 December 2026 · Automated review of the latest supplied files

Playwright drove Chromium 158.0.8127.0 over local HTTP with temporary records.
The browser date was fixed to 18 December 2026 in Europe/London. The
[local screenshots](GT-102-evidence.md) are separate evidence.

## Acceptance criteria

| Requirement                      | Check                                                                                       | Observed result                                                                                                  |
| -------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Include all four choices.        | Read the menu built from the original records.                                              | All, Cameras, Accessories and Laptops appeared once each.                                                        |
| Filter without reloading.        | Run the [navigation check](../GT-102-Navigation-Check.html) and check the names and counts. | All → Cameras → Accessories → Laptops → All gave 4, 2, 1, 1 and 4 items. Four changes, no additional page loads. |
| Generate the menu from the data. | Add an Audio record to a temporary inventory and reload once.                               | Audio appeared without changing the HTML. Only Test microphone appeared under Audio, 1 of 5.                     |

## Additional results

| Check                                               | Observed result                                                                                                                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Filter function](../GT-102-Filter-Check.html)      | 13 of 13 passed. Each result was a new array with the expected IDs in order. The original input was unchanged.                                                                                                 |
| Keyboard and data access                            | Tab reached Category. Arrow Down and Home changed the list without moving focus. No new document request or extra call to `getEquipment()` occurred. Stored values were unchanged.                             |
| Spaces and blank names                              | `"Cameras"` and `"   Cameras  "` gave one option and two matching camera badges. A blank category added no choice.                                                                                             |
| Checkout and return                                 | Accessories stayed at 1 of 4 while the tripod changed from available to loaned and back. Focus moved to Active Loans after each action.                                                                        |
| Return outside the selected category                | With Laptops selected, returning the tripod removed only the tripod loan. The Sony loan remained visible. In a separate run, returning the Sony as the only loan left Laptops selected and Active Loans empty. |
| Category removed                                    | After both cameras were reclassified and a return refreshed the inventory, All showed 4 of 4.                                                                                                                  |
| Empty inventory                                     | No cards appeared. The counter read “No equipment to display.”                                                                                                                                                 |
| Interrupted checkout                                | Blocking the second save restored both stored values. A retry succeeded. A duplicate request was rejected without changing either value.                                                                       |
| [Return service](../GearTrack-Return-Check-v2.html) | 5 of 5 passed.                                                                                                                                                                                                 |
| [Return interface](../GT-104-Browser-Check.html)    | 6 of 6 passed, including keyboard activation, focus and the stored result after a reload.                                                                                                                      |

## Narrow screens: a case the sample data missed

The sample Accessories view fitted a 320 CSS pixel viewport. Checking
out the tripod with `department.equipment.loans@example.org` exposed
horizontal scrolling in the loan panel. A separate trial added
`overflow-wrap: anywhere` to the equipment and loan cards.

| Viewport (CSS pixels) | Original page width | Page width with wrapping |
| --------------------: | ------------------: | -----------------------: |
|                   320 |                 387 |                      320 |
|                   375 |                 387 |                      375 |
|                   768 |                 768 |                      768 |
|                  1280 |                1280 |                     1280 |

The trial also checked that the tripod could be returned at 320 pixels
with Accessories still selected.

## Repeat and interpret the checks

Use a fresh private window for each independent test. Serve the project
over local HTTP and open the linked checkers. For the keyboard check,
start with the default items and the sample Sony loan. Press Tab to
reach Category, then Arrow Down three times and Home. Compare the card
names with the selected category, including the loaned camera.

For the spacing check, surround one camera’s category with spaces and
give the tripod a blank category in a temporary inventory. Reload once
and select Cameras. The menu should have one Cameras entry, and both
camera cards should appear.

The navigation checker observes page loads. The extra checks of storage
values, service calls and failed writes used separate instrumentation.
The results cover one browser engine. They do not establish screen
reader behaviour or consistency across simultaneous tabs.

## Files tested

SHA-256 identifies the exact files, including line endings, from the
automated review. The HTML was taken from the previously supplied
GT-102 copy. The two stylesheet versions distinguish the original
layout from the wrapping trial.

- `index.html`: `619c9508f0cc4dfc756049a9121f136f6a0bacefda4b8a8d72814b34a99be948`
- `js/app.js`: `c56233623873c930bf7916697b9fdc835cd79c4d394fbd6054fbd5e5e8d57b53`
- `js/dataService.js`: `4cab3a4d9579343e9feb8a2b544ce1e8ffa41cc4f396d21a735e1c586d82bfd8`
- `js/equipmentFilter.js`: `ff2238ba9c3ee54d968fd4a7e15873feb683e8121ce6a35a9b9eb272d6e69864`
- `css/main.css`: `f32ba61dbbb39dc9b8bba87e36449b720c78b8f3d38ec0526f87073da04a055b`
- `css/components.css`: `d6f0c01b95122780b2c061e0c09075be13ddc1d679cb247c5b7aa4964238c9ce`
- `css/components.css` (wrapping trial): `af8b56d8cfead7e3d5b584737cb5ddbc7fda4e0273d0e90d153e61cb9aa63321`
