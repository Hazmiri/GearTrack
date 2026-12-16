/**
 * Application entry point for rendering equipment and loan data.
 * @module app
 */

import { dataService } from "./dataService.js";

window.addEventListener("DOMContentLoaded", start);

/**
 * Render the equipment and loans.
 */

function start() {
  renderEquipmentList();
  renderActiveLoans();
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
    3;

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
      checkoutButton.textContent = "Checkout";

      checkoutButton.addEventListener("click", () => {
        console.log("Selected equipment:", item.id, item.name);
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
