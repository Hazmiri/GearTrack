/**
 * GearTrack dashboard UI controller.
 * All record reads and writes flow through js/dataService.js (zero direct localStorage calls).
 * All dynamic text enters the DOM via createElement()/textContent/append() (ADR-0001).
 * @module app
 */

import {
  addLocalDays,
  dataService,
  localDay,
  validDay,
} from "./dataService.js";
import {
  debounce,
  filterEquipment,
  normaliseCategory,
} from "./equipmentFilter.js";
import { downloadLoans } from "./loanCsv.js";

const byId = (id) => document.getElementById(id);
const categoryFilter = byId("equipment-category");
const search = byId("equipment-search");
const searchLater = debounce(renderEquipmentCards);

let selectedEquipmentId = null;
let equipmentItems = [];
let latestActiveCount = 0;
let refreshNumber = 0;
let dayTimer;
let statusTimer;

window.addEventListener("DOMContentLoaded", start);

/**
 * Wire UI listeners, cross-tab sync, keyboard shortcuts, and perform initial load.
 */
function start() {
  setupCheckoutModal();
  setupExport();
  setupKeyboardShortcuts();

  categoryFilter.addEventListener("change", renderEquipmentCards);
  search.addEventListener("input", searchLater);

  byId("clear-filters").addEventListener("click", () => {
    categoryFilter.value = "";
    search.value = "";
    renderEquipmentCards();
    search.focus();
  });

  dataService.onChange(debounce(refreshInBackground, 80));

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshInBackground();
  });

  refreshInBackground();
}

/**
 * Power-user keyboard ergonomics:
 * - Press "/" outside inputs/dialogs to focus the search bar immediately.
 * - Press "Escape" inside the search bar to clear an active query.
 */
function setupKeyboardShortcuts() {
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !document.querySelector("dialog[open]")
    ) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      event.preventDefault();
      search.focus();
      search.select();
    }
  });

  search.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && search.value) {
      event.preventDefault();
      search.value = "";
      renderEquipmentCards();
    }
  });
}

/**
 * Display a brief polite confirmation banner for non-error actions (e.g. CSV export).
 *
 * @param {string} message - Plain text status confirmation.
 */
function showActionStatus(message) {
  const box = byId("action-status");
  if (!box) return;
  clearTimeout(statusTimer);
  box.textContent = message;
  box.hidden = false;
  statusTimer = setTimeout(() => {
    box.hidden = true;
    box.textContent = "";
  }, 6000);
}

/**
 * Schedule a single timeout for the next local midnight (DST-safe on 23/25-hour days),
 * avoiding wasteful polling intervals.
 */
function scheduleDayChange() {
  clearTimeout(dayTimer);
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  dayTimer = setTimeout(refreshInBackground, tomorrow - now + 100);
}

/**
 * Refresh dashboard safely, displaying a non-destructive error banner if storage is unreadable.
 */
async function refreshInBackground() {
  try {
    await refreshDashboard();
  } catch {
    byId("load-error").textContent =
      "Could not load the latest records. Check browser storage and refresh before lending.";
    byId("load-error").hidden = false;
    byId("export-csv").disabled = true;
  }
}

/**
 * Fetch one consistent dashboard snapshot and update stats, integrity alerts,
 * equipment cards, and active loans together.
 */
async function refreshDashboard() {
  const request = ++refreshNumber;
  const { equipment, activeLoans, stats, today, integrityIssues } =
    await dataService.getDashboard();

  // Discard stale responses if a newer refresh already completed.
  if (request !== refreshNumber) return;

  const focused = document.activeElement;
  const restoreKey = focused?.dataset.actionKey;

  equipmentItems = equipment;
  latestActiveCount = activeLoans.length;

  renderIntegrityBanner(integrityIssues);
  populateCategoryFilter();
  renderEquipmentCards();
  renderActiveLoans(activeLoans);
  renderMetrics(stats);

  const pill = byId("overdue-count");
  pill.textContent =
    stats.overdueItems +
    (stats.overdueItems === 1 ? " Overdue Loan" : " Overdue Loans");
  pill.classList.toggle("warning", stats.overdueItems > 0);

  byId("export-csv").disabled = !activeLoans.length;

  const todayEl = byId("today");
  todayEl.dateTime = today;
  todayEl.textContent = new Date(today + "T12:00:00").toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", year: "numeric" },
  );

  byId("return-date").min = today;
  byId("load-error").hidden = true;

  if (restoreKey) {
    const replacement = [
      ...document.querySelectorAll("[data-action-key]"),
    ].find((button) => button.dataset.actionKey === restoreKey);
    (replacement ?? byId("active-loans-heading")).focus({
      preventScroll: true,
    });
  }

  scheduleDayChange();
}

/**
 * Update the three department metric cards and the live utilisation progress bar (GT-107).
 */
function renderMetrics(stats) {
  byId("total-items").textContent = String(stats.totalItems);
  byId("loaned-percentage").textContent = `${stats.loanedPercentage}%`;
  byId("loaned-ratio").textContent =
    `${stats.loanedItems} of ${stats.totalItems}`;
  byId("overdue-items").textContent = String(stats.overdueItems);

  const overdueCard = byId("overdue-metric-card");
  if (overdueCard) {
    overdueCard.classList.toggle("metric-has-overdue", stats.overdueItems > 0);
  }

  const bar = byId("utilisation-bar");
  const fill = byId("utilisation-fill");
  if (bar && fill) {
    const pct = Math.max(0, Math.min(100, stats.loanedPercentage));
    bar.setAttribute("aria-valuenow", String(pct));
    fill.style.width = `${pct}%`;
    fill.classList.toggle("load-medium", pct >= 60 && pct < 85);
    fill.classList.toggle("load-high", pct >= 85);
  }
}

/**
 * Render storage reconciliation warnings only when auditIntegrity() reports issues.
 *
 * @param {string[]} issues - Plain-text integrity warnings.
 */
function renderIntegrityBanner(issues) {
  const banner = byId("integrity-banner");
  const list = byId("integrity-list");
  if (!banner || !list) return;

  list.replaceChildren();
  if (!Array.isArray(issues) || issues.length === 0) {
    banner.hidden = true;
    return;
  }

  for (const issue of issues) {
    const item = document.createElement("li");
    item.textContent = issue;
    list.append(item);
  }
  banner.hidden = false;
}

/**
 * Refresh after a committed write without letting a UI failure masquerade as a save error.
 *
 * @param {'checkout'|'return'} action - Completed operation name.
 */
async function afterSave(action) {
  const feedback = byId("loan-feedback");
  feedback.textContent = "";

  try {
    await refreshDashboard();
  } catch {
    feedback.textContent =
      `The ${action} was saved, but the display could not be updated. ` +
      "Please refresh the page.";
    return;
  }

  byId("active-loans-heading")?.focus();
}

/**
 * Configure the privacy-disclosure export modal (GT-108).
 */
function setupExport() {
  const dialog = byId("export-dialog");
  const detail = byId("export-detail");
  const error = byId("export-error");
  const confirm = byId("export-confirm");

  byId("export-csv").addEventListener("click", () => {
    error.hidden = true;
    // Dynamically state the exact count of records about to be disclosed.
    const countLabel =
      latestActiveCount === 1
        ? "1 active loan"
        : `${latestActiveCount} active loans`;
    detail.textContent =
      `This CSV includes borrower names and email addresses for all ${countLabel}, ` +
      "even when equipment is filtered. Save it only in an approved location " +
      "and delete it when it is no longer needed.";
    dialog.showModal();
  });

  byId("export-cancel").addEventListener("click", () => dialog.close());

  confirm.addEventListener("click", async () => {
    confirm.disabled = true;
    try {
      const { activeLoans, today } = await dataService.getDashboard();
      if (!dialog.open) return;

      if (!activeLoans.length) {
        error.textContent =
          "No active loans remain. There is nothing to export.";
        error.hidden = false;
        return;
      }

      downloadLoans(activeLoans, today);
      dialog.close();
      showActionStatus(
        `Downloaded geartrack-loans-${today}.csv (${activeLoans.length} active ${
          activeLoans.length === 1 ? "loan" : "loans"
        }).`,
      );
    } catch {
      error.textContent =
        "Could not prepare the export. Check your records and try again.";
      error.hidden = false;
    } finally {
      confirm.disabled = false;
    }
  });
}

/**
 * Configure the shared checkout dialog, quick-date presets, validation, and save flow (GT-101).
 */
function setupCheckoutModal() {
  const dialog = byId("checkout-dialog");
  const form = byId("checkout-form");
  const cancelButton = byId("checkout-cancel");
  const submitButton = byId("checkout-submit");
  const errorBox = byId("checkout-error");
  const returnDateInput = byId("return-date");

  if (!dialog || !form || !cancelButton || !submitButton || !errorBox) return;

  cancelButton.addEventListener("click", () => {
    dialog.close();
  });

  // Quick local-date chips fill the return date input cleanly without bypassing validation.
  dialog.querySelectorAll("[data-days-offset]").forEach((button) => {
    button.addEventListener("click", () => {
      if (!returnDateInput) return;
      const offset = Number(button.dataset.daysOffset);
      returnDateInput.value = addLocalDays(offset);
      returnDateInput.focus();
    });
  });

  // Prevent Escape dismissal while a write is actively in flight.
  dialog.addEventListener("cancel", (event) => {
    if (cancelButton.disabled) {
      event.preventDefault();
    }
  });

  // Uniform reset across Cancel button, Escape key, and successful save.
  dialog.addEventListener("close", () => {
    selectedEquipmentId = null;
    form.reset();
    errorBox.hidden = true;
    errorBox.textContent = "";
    cancelButton.disabled = false;
    submitButton.disabled = false;
    submitButton.textContent = "Confirm Checkout";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitButton.disabled) return;

    if (!selectedEquipmentId) {
      errorBox.textContent =
        "No equipment item selected. Please close the dialog and try again.";
      errorBox.hidden = false;
      return;
    }

    const formData = new FormData(form);
    const borrowerName = String(formData.get("borrowerName") ?? "").trim();
    const borrowerEmail = String(formData.get("borrowerEmail") ?? "").trim();
    const dueDate = String(formData.get("dueDate") ?? "").trim();
    const today = localDay();

    // Closes whitespace-only gap left by native HTML 'required'.
    if (!borrowerName || !borrowerEmail || !dueDate) {
      errorBox.textContent =
        "Please complete all fields before confirming checkout.";
      errorBox.hidden = false;
      return;
    }

    // Defence-in-depth local date validation alongside input[min].
    if (!validDay(dueDate) || dueDate < today) {
      errorBox.textContent = "Choose today or a later date.";
      errorBox.hidden = false;
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Saving…";
    cancelButton.disabled = true;
    errorBox.hidden = true;
    errorBox.textContent = "";

    try {
      await dataService.saveLoan({
        equipmentId: selectedEquipmentId,
        borrowerName,
        borrowerEmail,
        dueDate,
      });
    } catch (error) {
      errorBox.hidden = false;

      if (error.code === "INVALID_LOAN") {
        errorBox.textContent =
          "Check the borrower details and choose today or a later date.";
        submitButton.disabled = false;
        submitButton.textContent = "Confirm Checkout";
        return;
      }

      if (error.code === "CHECKOUT_INCOMPLETE") {
        errorBox.textContent =
          "Check both records before lending this item again. " +
          "The loan and equipment statuses may disagree.";
        submitButton.textContent = "Checkout incomplete";
        submitButton.disabled = true;
        return;
      }

      if (error.code === "ITEM_UNAVAILABLE") {
        errorBox.textContent =
          "This item is no longer available. Close the dialog and refresh the page.";
        submitButton.textContent = "Item unavailable";
        submitButton.disabled = true;
        return;
      }

      errorBox.textContent =
        "The checkout could not be saved. Please try again.";
      submitButton.disabled = false;
      submitButton.textContent = "Confirm Checkout";
      return;
    } finally {
      cancelButton.disabled = false;
    }

    // Close before refreshing so a render error can never invite a duplicate save.
    dialog.close();
    await afterSave("checkout");
  });
}

/**
 * Populate and open the shared checkout modal for the selected item.
 *
 * @param {import('./dataService.js').Equipment} item
 */
function openCheckoutModal(item) {
  const dialog = byId("checkout-dialog");
  const form = byId("checkout-form");
  const itemName = byId("checkout-item-name");
  const returnDateInput = byId("return-date");
  const errorBox = byId("checkout-error");

  if (!dialog || !form || !itemName || !errorBox) return;

  selectedEquipmentId = item.id;
  form.reset();
  errorBox.hidden = true;
  errorBox.textContent = "";
  itemName.textContent = `Item: ${item.name}`;

  if (returnDateInput) {
    returnDateInput.min = localDay();
  }

  dialog.showModal();
}

/**
 * Derive distinct categories dynamically from the complete inventory,
 * rebuilding <option> nodes only when the option list actually changes.
 */
function populateCategoryFilter() {
  const previousCategory = categoryFilter.value;
  const categories = new Set();

  for (const item of equipmentItems) {
    const category = normaliseCategory(item?.category);
    if (category) categories.add(category);
  }

  const expected = ["", ...categories];
  const existing = [...categoryFilter.options].map((opt) => opt.value);
  const changed =
    expected.length !== existing.length ||
    expected.some((val, i) => val !== existing[i]);

  if (changed) {
    categoryFilter.replaceChildren(new Option("All", ""));
    for (const category of categories) {
      categoryFilter.add(new Option(category, category));
    }
  }

  categoryFilter.value = categories.has(previousCategory)
    ? previousCategory
    : "";
}

/**
 * Render filtered equipment cards using safe DOM APIs (GT-102, GT-103, GT-106).
 */
function renderEquipmentCards() {
  const container = byId("equipment-list");
  const count = byId("equipment-count");

  // Cancel any pending debounced search redraw when triggered directly.
  searchLater.cancel();

  const visibleItems = filterEquipment(
    equipmentItems,
    categoryFilter.value,
    search.value,
  );

  byId("no-matches").hidden = !equipmentItems.length || visibleItems.length > 0;

  count.textContent = equipmentItems.length
    ? `Showing ${visibleItems.length} of ${equipmentItems.length}`
    : "No equipment to display.";

  container.replaceChildren();

  visibleItems.forEach((item) => {
    const card = document.createElement("li");
    card.className = `equipment-card status-${item.status}`;

    const heading = document.createElement("h3");
    heading.textContent = item.name;

    const code = document.createElement("span");
    code.className = "item-id";
    code.textContent = item.id;

    card.append(heading, code);

    const categoryName = normaliseCategory(item.category);
    if (categoryName) {
      const category = document.createElement("span");
      category.className = "badge";
      category.textContent = categoryName;
      card.append(category);
    }

    const status = document.createElement("p");
    const statusValue = document.createElement("strong");
    statusValue.textContent = item.status;
    status.append("Status: ", statusValue);
    card.append(status);

    if (item.status === "available") {
      const checkoutButton = document.createElement("button");
      checkoutButton.dataset.actionKey = "out-" + item.id;
      checkoutButton.type = "button";
      checkoutButton.className = "btn btn-primary";
      checkoutButton.textContent = "Checkout";
      checkoutButton.setAttribute("aria-label", `Checkout: ${item.name}`);

      checkoutButton.addEventListener("click", () => {
        openCheckoutModal(item);
      });

      card.append(checkoutButton);
    }

    container.append(card);
  });
}

/**
 * Format a concise human-readable timing badge from daysDelta (dueDate - today).
 *
 * @param {number|null} delta - Whole-day difference.
 * @returns {{ text: string, className: string }|null} Badge spec or null.
 */
function describeDueDelta(delta) {
  if (typeof delta !== "number") return null;
  if (delta < 0) {
    const lateDays = Math.abs(delta);
    return {
      text: `Overdue · ${lateDays}d`,
      className: "late-label",
    };
  }
  if (delta === 0) {
    return { text: "Due today", className: "due-chip due-today" };
  }
  if (delta === 1) {
    return { text: "Due tomorrow", className: "due-chip" };
  }
  return { text: `In ${delta} days`, className: "due-chip" };
}

/**
 * Render active loans independently of equipment filters (GT-103, GT-104, GT-105).
 */
function renderActiveLoans(activeLoans) {
  const container = byId("active-loans-list");
  container.replaceChildren();

  if (activeLoans.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No active loans.";
    container.append(message);
    return;
  }

  activeLoans.forEach((loan) => {
    const card = document.createElement("div");
    card.className = "loan-card";
    card.classList.toggle("overdue", loan.overdue);
    card.dataset.loanId = loan.id;

    const heading = document.createElement("h3");
    heading.textContent = loan.equipmentName;

    const borrower = document.createElement("p");
    const borrowerLabel = document.createElement("strong");
    borrowerLabel.textContent = "Borrower: ";
    borrower.append(
      borrowerLabel,
      `${loan.borrowerName} (${loan.borrowerEmail})`,
    );

    const dueDate = document.createElement("p");
    const dueDateLabel = document.createElement("strong");
    dueDateLabel.textContent = "Due Date: ";
    dueDate.append(dueDateLabel, loan.dateValid ? loan.dueDate : "Check date");

    const timingBadge = describeDueDelta(loan.daysDelta);
    if (timingBadge) {
      const badgeEl = document.createElement("span");
      badgeEl.className = timingBadge.className;
      badgeEl.textContent = timingBadge.text;
      dueDate.append(badgeEl);
    }

    const returnButton = document.createElement("button");
    returnButton.type = "button";
    returnButton.className = "btn btn-secondary";
    returnButton.dataset.actionKey = "in-" + loan.id;
    returnButton.textContent = "Mark Returned";
    returnButton.setAttribute(
      "aria-label",
      `Mark Returned: ${heading.textContent}`,
    );

    const returnError = document.createElement("p");
    returnError.setAttribute("role", "alert");
    returnError.hidden = true;

    returnButton.addEventListener("click", async () => {
      const feedback = byId("loan-feedback");

      returnButton.disabled = true;
      returnButton.textContent = "Returning…";
      returnError.hidden = true;
      feedback.textContent = "";

      try {
        await dataService.returnLoan(loan.id);
      } catch (error) {
        returnError.hidden = false;

        if (error.code === "RETURN_INCOMPLETE") {
          returnError.textContent =
            "Check both records before lending this item again. " +
            "The loan and equipment statuses may disagree.";
          returnButton.textContent = "Return incomplete";
          returnButton.disabled = true;
          return;
        }

        returnError.textContent =
          "The return could not be saved. Please try again.";
        returnButton.textContent = "Mark Returned";
        returnButton.disabled = false;
        return;
      }

      returnButton.textContent = "Returned";
      await afterSave("return");
    });

    card.append(heading, borrower, dueDate, returnButton, returnError);
    container.append(card);
  });
}
