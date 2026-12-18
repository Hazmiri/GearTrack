/**
 * Pure filtering helpers for GearTrack equipment lists.
 * Contains no DOM or localStorage access so it can be tested independently.
 * @module equipmentFilter
 */

/**
 * Use the same spelling for the menu, badges and comparisons.
 * Keep case significant, but ignore spaces around a category name.
 *
 * @param {unknown} value - A category name or the current selection.
 * @returns {string} A trimmed category name, or an empty string.
 */
export function normaliseCategory(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Return equipment items matching the chosen category without mutating items.
 *
 * @param {import('./dataService.js').Equipment[]} items - Equipment records to filter.
 * @param {string|null|undefined} selectedCategory - Category value; empty string returns all items.
 * @returns {import('./dataService.js').Equipment[]} A new array of matching equipment records.
 */
export function filterEquipment(items, selectedCategory) {
  // Defensive guard so unexpected input returns an empty list instead of throwing.
  if (!Array.isArray(items)) {
    return [];
  }

  // Trim whitespace; an empty string (or non-string) means "All categories".
  const targetCategory = normaliseCategory(selectedCategory);

  if (!targetCategory) {
    // The array is new; the equipment records themselves are still shared.
    return [...items];
  }

  return items.filter(
    (item) => normaliseCategory(item?.category) === targetCategory,
  );
}
