/**
 * Pure filtering and debouncing helpers for GearTrack equipment lists (GT-102 & GT-106).
 * Contains zero DOM or localStorage dependencies for standalone unit testing.
 * @module equipmentFilter
 */

/**
 * Normalise a category label by trimming surrounding spaces while preserving case.
 *
 * @param {unknown} value - Category name or current dropdown selection.
 * @returns {string} Trimmed category string, or empty string.
 */
export function normaliseCategory(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Filter equipment by exact trimmed category intersected with a case-insensitive
 * name or ID substring query, without mutating the source array.
 *
 * @param {import('./dataService.js').Equipment[]} items - Full inventory list.
 * @param {string|null|undefined} selectedCategory - Exact category filter; "" = All.
 * @param {string} [query=""] - Case-insensitive name or ID search fragment.
 * @returns {import('./dataService.js').Equipment[]} New array of matching equipment items.
 */
export function filterEquipment(items, selectedCategory, query = "") {
  // Defensive guard so unexpected input returns an empty array instead of throwing.
  if (!Array.isArray(items)) {
    return [];
  }

  const targetCategory = normaliseCategory(selectedCategory);
  const term = typeof query === "string" ? query.trim().toLowerCase() : "";

  if (!targetCategory && !term) {
    return [...items];
  }

  return items.filter((item) => {
    if (
      targetCategory &&
      normaliseCategory(item?.category) !== targetCategory
    ) {
      return false;
    }

    if (!term) return true;

    return [item?.id, item?.name].some(
      (field) =>
        typeof field === "string" && field.toLowerCase().includes(term),
    );
  });
}

/**
 * Trailing-edge debounce helper with an explicit cancel() method so an
 * immediate category selection cancels any queued search redraw.
 *
 * @template {(...args: any[]) => void} T
 * @param {T} callback - Function to invoke after quiet period.
 * @param {number} [delay=250] - Delay in milliseconds.
 * @returns {T & { cancel: () => void }} Debounced wrapper.
 */
export function debounce(callback, delay = 250) {
  let timer;

  function schedule(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => callback(...args), delay);
  }

  schedule.cancel = () => clearTimeout(timer);
  return schedule;
}
