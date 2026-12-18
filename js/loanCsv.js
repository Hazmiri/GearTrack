/**
 * Client-side active-loan CSV serialiser and downloader (GT-108).
 * Pure CSV generation is separated from DOM Blob download handling for testing.
 * @module loanCsv
 */

const HEADERS = [
  "Loan ID",
  "Equipment Name",
  "Borrower Name",
  "Borrower Email",
  "Due Date",
];

/**
 * Apply OWASP CWE-1236 spreadsheet formula neutralisation and RFC 4180 quoting.
 *
 * @param {unknown} value - Raw cell value.
 * @returns {string} Quoted, formula-guarded CSV field.
 */
export function quoteField(value) {
  const text = String(value ?? "");
  // Prefix an apostrophe when a cell begins with ASCII or full-width formula
  // triggers (even after leading spaces/control chars) or tab/newline characters.
  const guarded = /^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(text)
    ? "'" + text
    : text;
  return '"' + guarded.replaceAll('"', '""') + '"';
}

/**
 * Build a CRLF-delimited RFC 4180 CSV string for active loans only.
 * Leaves the output BOM-free so strict RFC 4180 parsers match exact headers.
 *
 * @param {Array} loans - Active (or mixed) loan records joined with equipmentName.
 * @returns {string} RFC 4180 CSV text ending with CRLF.
 */
export function activeLoansCsv(loans) {
  const safeLoans = Array.isArray(loans) ? loans : [];
  const rows = safeLoans
    .filter((loan) => loan && loan.status === "active")
    .map((loan) =>
      [
        loan.id,
        loan.equipmentName ?? "Unknown Equipment",
        loan.borrowerName,
        loan.borrowerEmail,
        loan.dueDate,
      ]
        .map(quoteField)
        .join(","),
    );

  return [HEADERS.join(","), ...rows, ""].join("\r\n");
}

/**
 * Trigger a single local Blob download and schedule object URL revocation.
 *
 * @param {Array} loans - Active loan records to export.
 * @param {string} day - Local calendar day string (YYYY-MM-DD).
 */
export function downloadLoans(loans, day) {
  const file = new Blob([activeLoansCsv(loans)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");

  try {
    link.href = url;
    link.download = `geartrack-loans-${day}.csv`;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    // Allow sufficient time for slower browsers to hand off the download before revoking.
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}
