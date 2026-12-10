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

  if (loans.length === 0) {
    container.innerHTML = "<p>No active loans.</p>";
    return;
  }

  container.innerHTML = loans
    .map((loan) => {
      const item = equipment.find((e) => e.id === loan.equipmentId);
      return `
    <div class="loan-card" data-loan-id="${loan.id}">
        <h4>${item ? item.name : "Unknown Equipment"}</h4>
        <p><strong>Borrower:</strong> ${loan.borrowerName} (${loan.borrowerEmail})</p>
        <p><strong>Due Date:</strong> ${loan.dueDate}</p>
    </div>
    `;
    })
    .join("");
}
