/**
 * Data abstraction layer for GearTrack.
 * All localStorage reads and writes stay inside this module.
 * @module dataService
 */

/**
 * Storage keys used in localStorage for this application.
 * @readonly
 * @enum {string}
 */
const STORAGE_KEYS = {
  EQUIPMENT: "geartrack_equipment",
  LOANS: "geartrack_loans",
};

/**
 * @typedef {Object} Equipment
 * @property {string} id - Unique equipment identifier.
 * @property {string} name - Human-readable equipment name.
 * @property {string} category - The equipment category, such as Cameras or Laptops.
 * @property {'available'|'loaned'} status - Current availability of the equipment.
 */

/**
 * @typedef {Object} Loan
 * @property {string} id - Unique loan identifier.
 * @property {string} equipmentId - The ID of the equipment being loaned.
 * @property {string} borrowerName - Name of the person borrowing the equipment.
 * @property {string} borrowerEmail - Email address of the borrower.
 * @property {string} dueDate - Due date for returning the equipment.
 * @property {'active'|'returned'} status - Current status of the loan.
 */

/**
 * @typedef {Object} NewLoanData
 * @property {string} equipmentId - The ID of the equipment being loaned.
 * @property {string} borrowerName - Name of the person borrowing the equipment.
 * @property {string} borrowerEmail - Email address of the borrower.
 * @property {string} dueDate - Due date for returning the equipment.
 */

/**
 * The initial equipment list used when localStorage is empty.
 * @type {Equipment[]}
 */
const initialEquipment = [
  {
    id: "EQ-101",
    name: "Canon EOS R6",
    category: "Cameras",
    status: "available",
  },
  { id: "EQ-102", name: "Sony FX3", category: "Cameras", status: "loaned" },
  {
    id: "EQ-103",
    name: "Manfrotto Tripod",
    category: "Accessories",
    status: "available",
  },
  {
    id: "EQ-104",
    name: 'MacBook Pro 16"',
    category: "Laptops",
    status: "available",
  },
];

/**
 * The initial loan list used when localStorage is empty.
 * @type {Loan[]}
 */
const initialLoans = [
  {
    id: "LN-501",
    equipmentId: "EQ-102",
    borrowerName: "Alex Root",
    borrowerEmail: "alexroot@college.ac.uk",
    dueDate: "2026-08-15",
    status: "active",
  },
];

/**
 * Seed localStorage with default equipment and loans if none exist yet.
 * This ensures the app has initial data to display on first load.
 */
function seedInitialData() {
  if (!localStorage.getItem(STORAGE_KEYS.EQUIPMENT)) {
    localStorage.setItem(
      STORAGE_KEYS.EQUIPMENT,
      JSON.stringify(initialEquipment),
    );
  }
  if (!localStorage.getItem(STORAGE_KEYS.LOANS)) {
    localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(initialLoans));
  }
}

seedInitialData();

/**
 * Read the complete list so a filtered view never limits a checkout or return.
 * Keep this internal read synchronous for the availability check in saveLoan().
 *
 * @param {string} key - One of the GearTrack storage keys.
 * @returns {Array} The stored records, or an empty list if no records exist.
 */
function readRecords(key) {
  return JSON.parse(localStorage.getItem(key)) || [];
}

export const dataService = {
  /**
   * Load the full inventory, including items currently on loan.
   * @returns {Promise<Equipment[]>} Array of equipment items.
   */
  async getEquipment() {
    return readRecords(STORAGE_KEYS.EQUIPMENT);
  },

  /**
   * Load loan data from localStorage.
   * @returns {Promise<Loan[]>} Array of loan records.
   */
  async getLoans() {
    return readRecords(STORAGE_KEYS.LOANS);
  },

  /**
   * Save a new loan record and update the equipment status.
   * Uses a snapshot and conditional rollback to protect against a failed
   * second localStorage write, matching the recovery pattern in returnLoan().
   *
   * @param {NewLoanData} loanData - Information about the new loan.
   * @returns {Promise<Loan>} - The newly created loan record.
   */
  async saveLoan(loanData) {
    // Guard against null/undefined input and trim whitespace from every field.
    const { equipmentId, borrowerName, borrowerEmail, dueDate } =
      loanData ?? {};
    const id = typeof equipmentId === "string" ? equipmentId.trim() : "";
    const name = typeof borrowerName === "string" ? borrowerName.trim() : "";
    const email = typeof borrowerEmail === "string" ? borrowerEmail.trim() : "";
    const date = typeof dueDate === "string" ? dueDate.trim() : "";

    if (!id || !name || !email || !date) {
      throw new Error("All loan details are required.");
    }

    // Read both keys synchronously so no await gap sits between the check and write.
    const loans = readRecords(STORAGE_KEYS.LOANS);
    const equipment = readRecords(STORAGE_KEYS.EQUIPMENT);

    // Recheck availability at save time, not just when the checkout modal opened,
    // to catch stale reads (e.g. item already loaned in another tab).
    const item = equipment.find((record) => record.id === id);
    const onLoan = loans.some(
      (loan) => loan.equipmentId === id && loan.status === "active",
    );

    if (!item || item.status !== "available" || onLoan) {
      const error = new Error("This item is no longer available.");
      error.code = "ITEM_UNAVAILABLE";
      throw error;
    }

    // Keep a serialised copy of the loans before mutation so we can roll back
    // if saving the updated equipment list fails.
    const originalLoans = JSON.stringify(loans);

    // Assign fields explicitly instead of spreading loanData so callers cannot
    // override generated properties like id or status.
    // crypto.randomUUID() avoids collisions from 4-digit timestamp suffixes.
    const newLoan = {
      id: `LN-${crypto.randomUUID()}`,
      equipmentId: id,
      borrowerName: name,
      borrowerEmail: email,
      dueDate: date,
      status: "active",
    };

    loans.push(newLoan);
    item.status = "loaned";

    const updatedLoans = JSON.stringify(loans);

    // First write: if this throws, neither key has been changed by this request.
    localStorage.setItem(STORAGE_KEYS.LOANS, updatedLoans);

    try {
      // Second write: mark the matching equipment item as loaned.
      localStorage.setItem(STORAGE_KEYS.EQUIPMENT, JSON.stringify(equipment));
    } catch (saveError) {
      try {
        // Reduce the risk of overwriting a newer change made in another tab.
        // Note: localStorage cannot lock keys, so a small TOCTOU window remains.
        if (localStorage.getItem(STORAGE_KEYS.LOANS) !== updatedLoans) {
          throw new Error("The loan records have changed.");
        }

        localStorage.setItem(STORAGE_KEYS.LOANS, originalLoans);
      } catch (restoreError) {
        console.error("Loan recovery failed:", restoreError);

        const error = new Error("Checkout incomplete.", { cause: saveError });
        error.code = "CHECKOUT_INCOMPLETE";
        throw error;
      }

      // Recovery succeeded; rethrow the original save failure so the user can retry.
      throw saveError;
    }

    return newLoan;
  },

  /**
   * Mark a loan as returned and make its equipment available.
   * Kept unchanged from GT-104 (commit 2d46b74) to remain aligned with ADR-0002.
   *
   * @param {string} loanId - The ID of the loan to return.
   * @returns {Promise<Loan>} - The returned loan record.
   */
  async returnLoan(loanId) {
    if (typeof loanId !== "string" || loanId.trim() === "") {
      throw new Error("A loan ID is required.");
    }

    const loans = await this.getLoans();
    const loan = loans.find((record) => record.id === loanId);

    if (!loan) {
      throw new Error("Loan not found.");
    }

    if (loan.status === "returned") {
      return loan;
    }

    if (loan.status !== "active") {
      throw new Error("This loan has an unrecognised status.");
    }

    const equipment = await this.getEquipment();
    const item = equipment.find((record) => record.id === loan.equipmentId);

    if (!item) {
      throw new Error("The equipment for this loan could not be found.");
    }

    const originalLoans = JSON.stringify(loans);

    loan.status = "returned";
    item.status = "available";

    const updatedLoans = JSON.stringify(loans);

    localStorage.setItem(STORAGE_KEYS.LOANS, updatedLoans);

    try {
      localStorage.setItem(STORAGE_KEYS.EQUIPMENT, JSON.stringify(equipment));
    } catch (saveError) {
      try {
        // Avoid overwriting a newer change made in another tab.
        if (localStorage.getItem(STORAGE_KEYS.LOANS) !== updatedLoans) {
          throw new Error("The loan records have changed.");
        }

        localStorage.setItem(STORAGE_KEYS.LOANS, originalLoans);
      } catch (restoreError) {
        console.error("Loan recovery failed:", restoreError);

        const error = new Error("Return incomplete.", { cause: saveError });

        error.code = "RETURN_INCOMPLETE";
        throw error;
      }

      throw saveError;
    }

    return loan;
  },
};
