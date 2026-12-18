/**
 * Application entry point for rendering equipment and loan data.
 * @module app
 */

import { dataService } from "./dataService.js";

// Module-level state shared by openCheckoutModal(), close cleanup, and submit.
let selectedEquipmentId = null;

window.addEventListener("DOMContentLoaded", start);

/**
 * Initialise modal listeners and render the equipment and loans.
 */
function start() {
  setupCheckoutModal();
  renderEquipmentList();
  renderActiveLoans();
}

/**
 * Attach Cancel, Escape-cancel, close-cleanup, and form submission listeners
 * to the shared checkout modal.
 */
function setupCheckoutModal() {
  const dialog = document.getElementById("checkout-dialog");
  const form = document.getElementById("checkout-form");
  const cancelButton = document.getElementById("checkout-cancel");
  const submitButton = document.getElementById("checkout-submit");
  const errorBox = document.getElementById("checkout-error");

  if (!dialog || !form || !cancelButton || !submitButton || !errorBox) return;

  // Close the modal cleanly when the user clicks Cancel.
  cancelButton.addEventListener("click", () => {
    dialog.close();
  });

  // Intercept Escape (the dialog 'cancel' event) while a save is in progress,
  // so the user cannot dismiss the dialog mid-write via the keyboard.
  // dataService.js also validates and protects storage writes independently,
  // as a second layer that does not depend on this UI-level guard.
  dialog.addEventListener("cancel", (event) => {
    if (cancelButton.disabled) {
      event.preventDefault();
    }
  });

  // Runs uniformly on Cancel click, Escape key, or programmatic dialog.close().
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

    // Prevent duplicate submissions (e.g. pressing Enter repeatedly while saving).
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

    // Local YYYY-MM-DD string (not UTC) so same-day returns stay valid near midnight.
    const today = new Date().toLocaleDateString("en-CA");

    // Manual emptiness check closes the whitespace-only gap left by HTML 'required'.
    if (!borrowerName || !borrowerEmail || !dueDate) {
      errorBox.textContent =
        "Please complete all fields before confirming checkout.";
      errorBox.hidden = false;
      return;
    }

    // Manual date check backs up the input's min attribute if a user types a past date.
    if (dueDate < today) {
      errorBox.textContent = "Return date cannot be in the past.";
      errorBox.hidden = false;
      return;
    }

    // Lock both controls while saving so the user cannot double-submit or cancel mid-write.
    submitButton.disabled = true;
    submitButton.textContent = "Saving…";
    cancelButton.disabled = true;
    errorBox.hidden = true;
    errorBox.textContent = "";

    // Step 1: Persist the new loan and equipment update.
    try {
      await dataService.saveLoan({
        equipmentId: selectedEquipmentId,
        borrowerName,
        borrowerEmail,
        dueDate,
      });
    } catch (error) {
      console.error("Could not save loan:", error);
      errorBox.hidden = false;

      if (error.code === "CHECKOUT_INCOMPLETE") {
        // Keep submit disabled because loans and equipment records may now disagree.
        errorBox.textContent =
          "Check both records before lending this item again. " +
          "The loan and equipment statuses may disagree.";
        submitButton.textContent = "Checkout incomplete";
        submitButton.disabled = true;
        return;
      }

      if (error.code === "ITEM_UNAVAILABLE") {
        // Keep submit disabled because retrying cannot succeed on an unavailable item.
        errorBox.textContent =
          "This item is no longer available. Close the dialog and refresh the page.";
        submitButton.textContent = "Item unavailable";
        submitButton.disabled = true;
        return;
      }

      // Generic or rolled-back failure: let the user edit or retry.
      errorBox.textContent =
        "The checkout could not be saved. Please try again.";
      submitButton.disabled = false;
      submitButton.textContent = "Confirm Checkout";
      return;
    } finally {
      // Re-enable Cancel after saving completes or fails so the user can close the dialog.
      cancelButton.disabled = false;
    }

    // Step 2: Close the modal before refreshing so a render error cannot invite a second save.
    dialog.close();

    const feedback = document.getElementById("loan-feedback");
    if (feedback) feedback.textContent = "";

    try {
      await renderEquipmentList();
      await renderActiveLoans();
    } catch (error) {
      console.error("Could not refresh display after checkout:", error);
      if (feedback) {
        feedback.textContent =
          "The checkout was saved, but the display could not " +
          "be updated. Please refresh the page.";
      }
      return;
    }

    // Step 3: Move focus to Active Loans because the clicked Checkout button is now removed.
    try {
      const loansHeading = document.getElementById("active-loans-heading");

      if (!loansHeading) {
        throw new Error("Active loans heading was not found.");
      }

      loansHeading.focus();
    } catch (error) {
      console.error("Could not focus active loans heading:", error);
    }
  });
}

/**
 * Populate and open the shared checkout modal for a chosen equipment item.
 *
 * @param {import('./dataService.js').Equipment} item - The available equipment item.
 */
function openCheckoutModal(item) {
  const dialog = document.getElementById("checkout-dialog");
  const form = document.getElementById("checkout-form");
  const itemName = document.getElementById("checkout-item-name");
  const returnDateInput = document.getElementById("return-date");
  const errorBox = document.getElementById("checkout-error");

  if (!dialog || !form || !itemName || !errorBox) return;

  selectedEquipmentId = item.id;
  form.reset();
  errorBox.hidden = true;
  errorBox.textContent = "";
  itemName.textContent = `Item: ${item.name}`;

  if (returnDateInput) {
    // Local YYYY-MM-DD string so past dates are blocked in the native date picker.
    returnDateInput.min = new Date().toLocaleDateString("en-CA");
  }

  dialog.showModal();
}

/**
 * Render the equipment list into the page using safe DOM APIs
 * (createElement + textContent) to prevent DOM-based XSS.
 */
async function renderEquipmentList() {
  const container = document.getElementById("equipment-list");
  const items = await dataService.getEquipment();

  container.replaceChildren();

  items.forEach((item) => {
    const card = document.createElement("li");
    card.className = `equipment-card status-${item.status}`;

    const heading = document.createElement("h3");
    heading.textContent = item.name;

    const category = document.createElement("span");
    category.className = "badge";
    category.textContent = item.category;

    const status = document.createElement("p");
    const statusValue = document.createElement("strong");
    statusValue.textContent = item.status;
    status.append("Status: ", statusValue);

    card.append(heading, category, status);

    if (item.status === "available") {
      const checkoutButton = document.createElement("button");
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
 * Render the list of active loans into the page using safe DOM APIs
 * (createElement + textContent) to prevent DOM-based XSS.
 */
async function renderActiveLoans() {
  const container = document.getElementById("active-loans-list");

  const loans = await dataService.getLoans();
  const equipment = await dataService.getEquipment();

  const activeLoans = loans.filter((loan) => loan.status === "active");

  container.replaceChildren();

  if (activeLoans.length === 0) {
    const message = document.createElement("p");
    message.textContent = "No active loans.";
    container.append(message);
    return;
  }

  activeLoans.forEach((loan) => {
    const item = equipment.find(
      (equipmentItem) => equipmentItem.id === loan.equipmentId,
    );

    const card = document.createElement("div");
    card.className = "loan-card";
    card.dataset.loanId = loan.id;

    const heading = document.createElement("h4");
    heading.textContent = item ? item.name : "Unknown Equipment";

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
    dueDate.append(dueDateLabel, loan.dueDate);

    const returnButton = document.createElement("button");
    returnButton.type = "button";
    returnButton.textContent = "Mark Returned";
    returnButton.setAttribute(
      "aria-label",
      `Mark Returned: ${heading.textContent}`,
    );

    const returnError = document.createElement("p");
    returnError.setAttribute("role", "alert");
    returnError.hidden = true;

    returnButton.addEventListener("click", async () => {
      const feedback = document.getElementById("loan-feedback");

      returnButton.disabled = true;
      returnButton.textContent = "Returning…";
      returnError.hidden = true;
      feedback.textContent = "";

      try {
        await dataService.returnLoan(loan.id);
      } catch (error) {
        console.error("Could not return loan:", error);

        returnError.hidden = false;

        if (error.code === "RETURN_INCOMPLETE") {
          // Keep disabled so staff inspect both records before lending again.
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

      // Separate refresh try/catch so a display issue never claims the return failed.
      try {
        await renderEquipmentList();
        await renderActiveLoans();
      } catch (error) {
        console.error("Could not refresh loan display:", error);

        feedback.textContent =
          "The return was saved, but the display could not " +
          "be updated. Please refresh the page.";
        return;
      }

      // Move focus to Active Loans because the clicked Mark Returned button is removed.
      try {
        const loansHeading = document.getElementById("active-loans-heading");

        if (!loansHeading) {
          throw new Error("Active loans heading was not found.");
        }

        loansHeading.focus();
      } catch (error) {
        console.error("Could not focus active loans heading:", error);
      }
    });

    card.append(heading, borrower, dueDate, returnButton, returnError);
    container.append(card);
  });
}
