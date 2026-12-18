/**
 * Data abstraction layer for GearTrack.
 * All localStorage reads, writes, date rules, and integrity checks stay here.
 * Kept free of imports so standalone sandbox test harnesses (GT-104) can load
 * this module directly without a base URL.
 * @module dataService
 */

/**
 * Storage keys inherited from the starter architecture.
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
 * @property {string} category - Equipment category, e.g. Cameras or Laptops.
 * @property {'available'|'loaned'} status - Current availability status.
 */

/**
 * @typedef {Object} Loan
 * @property {string} id - Unique loan identifier.
 * @property {string} equipmentId - ID of the borrowed equipment item.
 * @property {string} borrowerName - Name of the borrower (cleared on return).
 * @property {string} borrowerEmail - Email of the borrower (cleared on return).
 * @property {string} dueDate - Scheduled return date (YYYY-MM-DD).
 * @property {'active'|'returned'} status - Loan lifecycle state.
 */

/**
 * @typedef {Object} NewLoanData
 * @property {string} equipmentId - ID of the item being checked out.
 * @property {string} borrowerName - Borrower display name.
 * @property {string} borrowerEmail - Borrower email address.
 * @property {string} dueDate - Return date in YYYY-MM-DD format.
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

const initialLoans = [
  {
    id: "LN-501",
    equipmentId: "EQ-102",
    borrowerName: "Alex Root",
    borrowerEmail: "alex@example.org",
    dueDate: "2026-08-15",
    status: "active",
  },
];

/**
 * Build a fixed-width local calendar key (YYYY-MM-DD) directly from local
 * Date components rather than UTC or locale formatting patterns.
 *
 * @param {Date} [now=new Date()] - Reference instant.
 * @returns {string} Local calendar key such as "2026-12-18".
 */
export function localDay(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return [
    String(now.getFullYear()).padStart(4, "0"),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
  ].join("-");
}

/**
 * Offset a Date by whole local calendar days (DST-safe via Date constructor).
 *
 * @param {number} offsetDays - Number of days to add (0 = today).
 * @param {Date} [base=new Date()] - Reference local date.
 * @returns {string} Offset local calendar key (YYYY-MM-DD).
 */
export function addLocalDays(offsetDays, base = new Date()) {
  const shifted = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + Number(offsetDays || 0),
  );
  return localDay(shifted);
}

/**
 * Reject non-strings, malformed patterns, and impossible calendar dates
 * (e.g. 2025-02-29 or 2026-02-30) via UTC round-trip verification.
 *
 * @param {unknown} value - Candidate date string.
 * @returns {boolean} True only for real YYYY-MM-DD dates.
 */
export function validDay(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  if (value.startsWith("0000")) return false;
  const day = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === value
  );
}

/**
 * Compute whole-day difference (dueDate - today) in UTC calendar days.
 * Negative values mean overdue, 0 means due today, positive means days left.
 *
 * @param {string} dueDate - Validated YYYY-MM-DD due date.
 * @param {string} [today=localDay()] - Validated reference local day.
 * @returns {number|null} Whole-day delta, or null if either date is invalid.
 */
export function daysBetween(dueDate, today = localDay()) {
  if (!validDay(dueDate) || !validDay(today)) return null;
  const msPerDay = 86_400_000;
  const dueMs = Date.parse(dueDate + "T00:00:00Z");
  const todayMs = Date.parse(today + "T00:00:00Z");
  return Math.round((dueMs - todayMs) / msPerDay);
}

/**
 * Only an active loan with a valid due date strictly earlier than today is overdue.
 * Loans due today remain within the agreed loan window.
 *
 * @param {Loan} loan - Loan record to evaluate.
 * @param {string} [today=localDay()] - Reference local calendar day.
 * @returns {boolean} True if active and strictly past due.
 */
export function isOverdue(loan, today = localDay()) {
  return (
    Boolean(loan) &&
    loan.status === "active" &&
    validDay(loan.dueDate) &&
    loan.dueDate < today
  );
}

/**
 * Inspect equipment and loan lists for cross-record integrity anomalies that can
 * arise from interrupted two-key writes, cross-tab races, or manual edits.
 * Pure function exported for independent unit testing.
 *
 * @param {Equipment[]} equipment - Equipment records.
 * @param {Loan[]} loans - Loan records.
 * @returns {string[]} Human-readable reconciliation warnings (empty when healthy).
 */
export function auditIntegrity(equipment, loans) {
  const safeItems = Array.isArray(equipment) ? equipment : [];
  const safeLoans = Array.isArray(loans) ? loans : [];
  const issues = [];

  const itemsById = new Map(
    safeItems
      .filter((item) => item && typeof item.id === "string")
      .map((item) => [item.id, item]),
  );

  /** @type {Map<string, Loan[]>} */
  const activeByEquipment = new Map();

  for (const loan of safeLoans) {
    if (!loan || loan.status !== "active") continue;

    const bucket = activeByEquipment.get(loan.equipmentId) ?? [];
    bucket.push(loan);
    activeByEquipment.set(loan.equipmentId, bucket);

    if (!validDay(loan.dueDate)) {
      issues.push(`Loan ${loan.id} has an invalid due date.`);
    }

    const linkedItem = itemsById.get(loan.equipmentId);
    if (!linkedItem) {
      issues.push(
        `Active loan ${loan.id} references missing equipment (${loan.equipmentId}).`,
      );
    } else if (linkedItem.status !== "loaned") {
      issues.push(
        `${linkedItem.name} (${linkedItem.id}) is marked ${linkedItem.status} despite active loan ${loan.id}.`,
      );
    }
  }

  for (const [equipmentId, activeList] of activeByEquipment.entries()) {
    if (activeList.length > 1) {
      const label = itemsById.get(equipmentId)?.name ?? equipmentId;
      issues.push(
        `${label} (${equipmentId}) has ${activeList.length} concurrent active loans (${activeList.map((l) => l.id).join(", ")}).`,
      );
    }
  }

  for (const item of safeItems) {
    if (item?.status === "loaned" && !activeByEquipment.has(item.id)) {
      issues.push(
        `${item.name} (${item.id}) is marked loaned with no matching active loan.`,
      );
    }
  }

  return issues;
}

/**
 * Read both storage keys together. Seeds starter records ONLY when both keys
 * are absent so a single missing/corrupt key is never silently overwritten.
 */
function readSnapshot() {
  const { EQUIPMENT, LOANS } = STORAGE_KEYS;
  let rawItems = localStorage.getItem(EQUIPMENT);
  let rawLoans = localStorage.getItem(LOANS);

  if (rawItems === null && rawLoans === null) {
    rawItems = JSON.stringify(initialEquipment);
    rawLoans = JSON.stringify(initialLoans);
    localStorage.setItem(EQUIPMENT, rawItems);
    try {
      localStorage.setItem(LOANS, rawLoans);
    } catch (error) {
      if (
        localStorage.getItem(EQUIPMENT) === rawItems &&
        localStorage.getItem(LOANS) === null
      ) {
        localStorage.removeItem(EQUIPMENT);
      }
      throw error;
    }
  }

  const equipment = JSON.parse(rawItems);
  const loans = JSON.parse(rawLoans);

  if (!Array.isArray(equipment) || !Array.isArray(loans)) {
    throw new Error("Incomplete inventory. Check both stored lists.");
  }

  return { equipment, loans, rawItems, rawLoans };
}

/**
 * Shared two-key commit with conditional snapshot rollback for checkout and return.
 * Guarded against overwriting a newer write from another tab (see ADR-0002).
 */
function saveSnapshot({ equipment, loans, rawItems, rawLoans }, action) {
  const { EQUIPMENT, LOANS } = STORAGE_KEYS;
  const nextLoans = JSON.stringify(loans);
  const nextItems = JSON.stringify(equipment);

  if (
    localStorage.getItem(LOANS) !== rawLoans ||
    localStorage.getItem(EQUIPMENT) !== rawItems
  ) {
    throw new Error("Records changed. Refresh the dashboard.");
  }

  localStorage.setItem(LOANS, nextLoans);
  try {
    if (localStorage.getItem(EQUIPMENT) !== rawItems) {
      throw new Error("Inventory changed.");
    }
    localStorage.setItem(EQUIPMENT, nextItems);
  } catch (cause) {
    try {
      // Restore only if our loan write is still the latest stored value.
      if (localStorage.getItem(LOANS) !== nextLoans) {
        throw new Error("Loans changed.");
      }
      localStorage.setItem(LOANS, rawLoans);
    } catch {
      const error = new Error("Loan recovery incomplete.", { cause });
      error.code = action + "_INCOMPLETE";
      throw error;
    }
    throw cause;
  }
}

/**
 * Build one consistent dashboard view: joins active loans to equipment by ID,
 * evaluates overdue flags once, and runs integrity auditing.
 */
function buildView({ equipment, loans }, today) {
  const byId = new Map(equipment.map((item) => [item.id, item]));
  const activeLoans = loans
    .filter((loan) => loan.status === "active")
    .map((loan) => {
      const dateValid = validDay(loan.dueDate);
      return {
        ...loan,
        equipmentName: byId.get(loan.equipmentId)?.name ?? "Unknown Equipment",
        overdue: isOverdue(loan, today),
        dateValid,
        daysDelta: dateValid ? daysBetween(loan.dueDate, today) : null,
      };
    });

  const integrityIssues = auditIntegrity(equipment, loans);
  return { equipment, activeLoans, today, integrityIssues };
}

export const dataService = {
  /** @returns {Promise<Equipment[]>} Full inventory, including loaned items. */
  async getEquipment() {
    return readSnapshot().equipment;
  },

  /** @returns {Promise<Loan[]>} Full loan history. */
  async getLoans() {
    return readSnapshot().loans;
  },

  /**
   * GT-107: Compute utilisation and overdue totals dynamically.
   * Counts distinct overdue equipment items (via Set) so duplicate active loan
   * anomalies cannot inflate the Overdue Items card, while also exposing
   * overdueLoans for reconciliation reporting.
   */
  async getStats(view = buildView(readSnapshot(), localDay())) {
    const totalItems = view.equipment.length;
    const loanedItems = view.equipment.filter(
      (item) => item.status === "loaned",
    ).length;

    const overdueActiveLoans = view.activeLoans.filter((loan) => loan.overdue);
    const distinctOverdueIds = new Set(
      overdueActiveLoans.map((loan) => loan.equipmentId || loan.id),
    );

    return {
      totalItems,
      loanedItems,
      loanedPercentage: totalItems
        ? Math.round((100 * loanedItems) / totalItems)
        : 0,
      overdueItems: distinctOverdueIds.size,
      overdueLoans: overdueActiveLoans.length,
    };
  },

  /** Read storage once and return equipment, active loans, stats, date, and integrity audit. */
  async getDashboard() {
    const view = buildView(readSnapshot(), localDay());
    return { ...view, stats: await this.getStats(view) };
  },

  /**
   * Persist a new loan after validating inputs and rechecking availability at write time.
   *
   * @param {NewLoanData} loanData
   * @returns {Promise<Loan>}
   */
  async saveLoan(loanData) {
    const clean = (value) => (typeof value === "string" ? value.trim() : "");
    const id = clean(loanData?.equipmentId);
    const name = clean(loanData?.borrowerName);
    const email = clean(loanData?.borrowerEmail);
    const date = clean(loanData?.dueDate);

    if (
      !id ||
      !name ||
      name.length > 100 ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+$/.test(email) ||
      !validDay(date) ||
      date < localDay()
    ) {
      const error = new Error("Check the name, email and return date.");
      error.code = "INVALID_LOAN";
      throw error;
    }

    const snapshot = readSnapshot();
    const item = snapshot.equipment.find((record) => record.id === id);
    const alreadyActive = snapshot.loans.some(
      (loan) => loan.equipmentId === id && loan.status === "active",
    );

    if (!item || item.status !== "available" || alreadyActive) {
      const error = new Error("This item is no longer available.");
      error.code = "ITEM_UNAVAILABLE";
      throw error;
    }

    const newLoan = {
      id: "LN-" + crypto.randomUUID(),
      equipmentId: id,
      borrowerName: name,
      borrowerEmail: email,
      dueDate: date,
      status: "active",
    };

    snapshot.loans.push(newLoan);
    item.status = "loaned";
    saveSnapshot(snapshot, "CHECKOUT");
    return newLoan;
  },

  /**
   * Mark an active loan as returned, clear its borrower PII fields, and free its equipment.
   * Refuses to mark equipment available if another active loan still claims the same ID.
   *
   * @param {string} loanId
   * @returns {Promise<Loan>}
   */
  async returnLoan(loanId) {
    if (typeof loanId !== "string" || !loanId.trim()) {
      throw new Error("A loan ID is required.");
    }

    const snapshot = readSnapshot();
    const loan = snapshot.loans.find((record) => record.id === loanId);

    if (!loan) throw new Error("Loan not found.");
    if (loan.status === "returned") return loan;
    if (loan.status !== "active") throw new Error("Unrecognised loan status.");

    const item = snapshot.equipment.find(
      (record) => record.id === loan.equipmentId,
    );
    const otherLoan = snapshot.loans.some(
      (other) =>
        other !== loan &&
        other.equipmentId === loan.equipmentId &&
        other.status === "active",
    );

    if (!item || otherLoan) {
      const error = new Error("Check the linked equipment and loan records.");
      error.code = "RETURN_INCOMPLETE";
      throw error;
    }

    loan.status = "returned";
    // Data minimisation: scrub borrower contact details once the item is back.
    loan.borrowerName = "";
    loan.borrowerEmail = "";
    item.status = "available";

    saveSnapshot(snapshot, "RETURN");
    return loan;
  },

  /**
   * Subscribe to cross-tab updates for GearTrack storage keys only.
   * Returns an unsubscribe callback for clean lifecycle management.
   *
   * @param {() => void} refresh - Handler invoked when storage changes in another tab.
   * @returns {() => void} Unsubscribe function.
   */
  onChange(refresh) {
    if (typeof window === "undefined") return () => {};
    const handler = (event) => {
      if (
        event.key === null ||
        Object.values(STORAGE_KEYS).includes(event.key)
      ) {
        refresh();
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  },
};
