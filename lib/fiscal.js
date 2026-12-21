// Pure helpers for fiscal years and invoice number formatting.

/** Fiscal year (labelled by its starting calendar year) of an ISO date. */
export function fiscalYearOf(isoDate, startMonth = 1) {
  const [y, m] = isoDate.split("-").map(Number);
  return startMonth === 1 || m >= startMonth ? y : y - 1;
}

/** Start and end date (inclusive) of a fiscal year. */
export function fiscalYearRange(year, startMonth = 1) {
  const from = `${year}-${String(startMonth).padStart(2, "0")}-01`;
  const end = new Date(Date.UTC(year + 1, startMonth - 1, 0));
  return { from, to: end.toISOString().slice(0, 10) };
}

/** "{YYYY}-{NNNN}" + (2026, 7) => "2026-0007". */
export function formatInvoiceNumber(format, year, seq) {
  return format
    .replace(/\{YYYY\}/g, String(year))
    .replace(/\{YY\}/g, String(year).slice(-2))
    .replace(/\{(N+)\}/g, (_, n) => String(seq).padStart(n.length, "0"));
}

