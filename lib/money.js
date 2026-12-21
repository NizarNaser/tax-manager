// All money values in the app are integers in the smallest unit of the
// currency ("minor units": cents for EUR, whole yen for JPY, fils for KWD).
// Fields are named *Cents for brevity, whatever the currency. Floats are only
// used at the edge (parsing input, formatting) and never stored or summed.

/**
 * Upper bound for a single amount: 10 million major units (EUR: 10,000,000.00).
 * Currencies with a very high nominal value (VND, IRR, SYP, ...) get 10^4 more.
 */
export function maxAmountMinor(digits = 2, highNominal = false) {
  return 10 ** (7 + digits + (highNominal ? 4 : 0));
}
export const MAX_AMOUNT_CENTS = maxAmountMinor(2);

/**
 * Parse a user-entered amount ("1.234,56", "1234.56", 12.5) into integer minor units.
 * `digits` = decimal places of the currency (2 for EUR, 0 for JPY, 3 for KWD).
 * Returns null if invalid or if it has more decimals than the currency allows.
 */
export function parseAmountToCents(input, digits = 2) {
  if (input === null || input === undefined) return null;
  const factor = 10 ** digits;
  if (typeof input === "number") {
    if (!Number.isFinite(input)) return null;
    const minor = Math.round(input * factor);
    if (Math.abs(minor - input * factor) > 1e-6) return null;
    return Number.isSafeInteger(minor) ? minor : null;
  }
  let s = String(input).trim().replace(/[\s\u00a0€$£]/g, "");
  if (!s) return null;
  // German/European grouping 1.234,56 -> 1234.56 ; English 1,234.56 -> 1234.56
  // A single group without decimals ("1.999", "1,234") is ambiguous and is
  // treated as a decimal number (and then rejected if it has too many decimals).
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s) || /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+\.\d+$/.test(s) || /^-?\d{1,3}(,\d{3}){2,}$/.test(s)) s = s.replace(/,/g, "");
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const negative = s.startsWith("-");
  const [intPart, frac = ""] = s.replace("-", "").split(".");
  if (frac.length > digits) return null;
  const minor = Number(intPart) * factor + (digits ? Number((frac + "0".repeat(digits)).slice(0, digits)) : 0);
  if (!Number.isSafeInteger(minor)) return null;
  return negative ? -minor : minor;
}

/** Minor units -> decimal string with the currency's digits, e.g. 12345 -> "123.45". */
export function minorToDecimalString(minor, digits = 2) {
  const neg = minor < 0;
  const abs = Math.abs(Math.trunc(minor));
  if (!digits) return (neg ? "-" : "") + String(abs);
  const s = String(abs).padStart(digits + 1, "0");
  return (neg ? "-" : "") + s.slice(0, -digits) + "." + s.slice(-digits);
}

/** Round half away from zero (kaufmännisches Runden) to an integer. */
export function roundHalfUp(value) {
  return value < 0 ? -Math.round(-value) : Math.round(value);
}

/** VAT on a net amount in cents, rate in percent (19, 7, 0). Commercial rounding. */
export function vatFromNet(netCents, ratePercent) {
  return roundHalfUp((netCents * ratePercent) / 100);
}

/** Split a gross amount into net + VAT. net is derived so that net + vat === gross exactly. */
export function splitGross(grossCents, ratePercent) {
  if (!ratePercent) return { netCents: grossCents, vatCents: 0, grossCents };
  const netCents = roundHalfUp((grossCents * 100) / (100 + ratePercent));
  return { netCents, vatCents: grossCents - netCents, grossCents };
}

/**
 * Compute invoice totals from line items.
 * Each line: { quantity (number, up to 3 decimals), unitPriceCents (int, net), vatRate, discountPercent? }
 * VAT is computed per rate on the summed net of that rate (per document), which is the
 * method expected for German invoices ("Steuerbetrag je Steuersatz").
 * Returns per-line nets and per-rate breakdown.
 */
export function computeInvoiceTotals(lines, { kleinunternehmer = false, documentDiscountCents = 0 } = {}) {
  const computedLines = lines.map((line) => {
    const qtyMilli = Math.round(Number(line.quantity) * 1000);
    let net = roundHalfUp((qtyMilli * line.unitPriceCents) / 1000);
    const disc = Number(line.discountPercent || 0);
    if (disc) net = net - roundHalfUp((net * disc) / 100);
    const rate = kleinunternehmer ? 0 : Number(line.vatRate);
    return { ...line, vatRate: rate, netCents: net };
  });

  const byRate = new Map();
  for (const l of computedLines) {
    byRate.set(l.vatRate, (byRate.get(l.vatRate) || 0) + l.netCents);
  }

  // A document-level discount is distributed proportionally over the rates.
  const totalBeforeDiscount = computedLines.reduce((s, l) => s + l.netCents, 0);
  if (documentDiscountCents && totalBeforeDiscount > 0) {
    let remaining = documentDiscountCents;
    const rates = [...byRate.keys()].sort((a, b) => b - a);
    rates.forEach((rate, i) => {
      const share = i === rates.length - 1
        ? remaining
        : roundHalfUp((documentDiscountCents * byRate.get(rate)) / totalBeforeDiscount);
      remaining -= share;
      byRate.set(rate, byRate.get(rate) - share);
    });
  }

  const rates = [...byRate.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, netCents]) => {
      const vatCents = vatFromNet(netCents, rate);
      return { rate, netCents, vatCents, grossCents: netCents + vatCents };
    });

  const netCents = rates.reduce((s, r) => s + r.netCents, 0);
  const vatCents = rates.reduce((s, r) => s + r.vatCents, 0);
  return {
    lines: computedLines,
    rates,
    subtotalCents: totalBeforeDiscount,
    discountCents: documentDiscountCents || 0,
    netCents,
    vatCents,
    grossCents: netCents + vatCents,
  };
}

export function sumCents(items, key) {
  return items.reduce((s, it) => s + (Number(it[key]) || 0), 0);
}
