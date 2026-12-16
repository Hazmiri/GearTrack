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

export const dataService = {
  /**
   * Load equipment data from localStorage.
   * @returns {Promise<Equipment[]>} Array of equipment items.
   */
  async getEquipment() {
    const data = localStorage.getItem(STORAGE_KEYS.EQUIPMENT);
    return JSON.parse(data) || [];
  },

  /**
   * Load loan data from localStorage.
   * @returns {Promise<Loan[]>} Array of loan records.
   */
  async getLoans() {
    const data = localStorage.getItem(STORAGE_KEYS.LOANS);
    return JSON.parse(data) || [];
  },

  /**
   * Save a new loan record and update the equipment status.
   * @param {NewLoanData} loanData - Information about the new loan.
   * @returns {Promise<Loan>} - The newly created loan record.
   */
  async saveLoan(loanData) {
    const loans = await this.getLoans();
    const newLoan = {
      id: `LN-${Date.now().toString().slice(-4)}`,
      status: "active",
      ...loanData,
    };
    loans.push(newLoan);
    localStorage.setItem(STORAGE_KEYS.LOANS, JSON.stringify(loans));

    const equipment = await this.getEquipment();
    const item = equipment.find((e) => e.id === loanData.equipmentId);
    if (item) {
      item.status = "loaned";
      localStorage.setItem(STORAGE_KEYS.EQUIPMENT, JSON.stringify(equipment));
    }

    return newLoan;
  },

  /**
   * Mark a loan as returned and make its equipment available.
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
