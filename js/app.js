/**
 * Application entry point for rendering equipment and loan data.
 * @module app
 */

import { dataService } from "./dataService.js";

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
 * Attach Cancel, close-cleanup, and form submission listeners to the shared checkout modal.
 */
function setupCheckoutModal() {
  const dialog = document.getElementById("checkout-dialog");
  const form = document.getElementById("checkout-form");
  const cancelButton = document.getElementById("checkout-cancel");
  const submitButton = document.getElementById("checkout-submit");
  const errorBox = document.getElementById("checkout-error");

  if (!dialog || !form || !cancelButton || !submitButton || !errorBox) return;

  cancelButton.addEventListener("click", () => {
    dialog.close();
  });

  // Runs uniformly on Cancel click, Escape key, or programmatic dialog.close()
  dialog.addEventListener("close", () => {
    selectedEquipmentId = null;
    form.reset();
    errorBox.hidden = true;
    errorBox.textContent = "";
    submitButton.disabled = false;
    submitButton.textContent = "Confirm Checkout";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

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
    const today = new Date().toLocaleDateString("en-CA");

    if (!borrowerName || !borrowerEmail || !dueDate) {
      errorBox.textContent =
        "Please complete all fields before confirming checkout.";
      errorBox.hidden = false;
      return;
    }

    if (dueDate < today) {
      errorBox.textContent = "Return date cannot be in the past.";
      errorBox.hidden = false;
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "Saving…";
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
      console.error("Could not save loan:", error);
      errorBox.textContent =
        "The checkout could not be saved. Please try again.";
      errorBox.hidden = false;
      submitButton.disabled = false;
      submitButton.textContent = "Confirm Checkout";
      return;
    }

    dialog.close();

    try {
      await renderEquipmentList();
      await renderActiveLoans();
    } catch (error) {
      console.error("Could not refresh display after checkout:", error);
      const feedback = document.getElementById("loan-feedback");
      if (feedback) {
        feedback.textContent =
          "The checkout was saved, but the display could not " +
          "be updated. Please refresh the page.";
      }
      return;
    }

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
    // Local YYYY-MM-DD string so past dates are blocked in the date picker
    returnDateInput.min = new Date().toLocaleDateString("en-CA");
  }

  dialog.showModal();
}

/**
 * Render the equipment list into the page.
 * This loads all equipment items from localStorage via dataService,
 * then creates HTML cards for each item.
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
 * Render the list of active loans into the page.
 * It also looks up the equipment name for each loan.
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
