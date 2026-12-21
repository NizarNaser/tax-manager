// Report computations. Pure functions over plain objects so they can be tested
// against hand-calculated fixtures. Amounts are integer minor units.

import { getProfile, zeroReasonKz } from "./rules";
import { companyCategories, baseCategoryKey } from "./rules/categories";
import { roundHalfUp } from "./money";
import { fiscalYearRange } from "./fiscal";

const inRange = (d, p) => !!d && d >= p.from && d <= p.to;

/** Explicit period selector -> { from, to } (inclusive ISO dates). */
export function periodRange({ kind, year, value, from, to, fiscalYearStartMonth = 1 }) {
  const pad = (n) => String(n).padStart(2, "0");
  const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
  year = Number(year);
  if (kind === "month") {
    const m = Number(value);
    return { from: `${year}-${pad(m)}-01`, to: `${year}-${pad(m)}-${pad(lastDay(year, m))}` };
  }
  if (kind === "quarter") {
    const q = Number(value);
    const m1 = (q - 1) * 3 + 1;
    return { from: `${year}-${pad(m1)}-01`, to: `${year}-${pad(m1 + 2)}-${pad(lastDay(year, m1 + 2))}` };
  }
  if (kind === "year") return fiscalYearRange(year, fiscalYearStartMonth);
  return { from, to };
}

// ---- EÜR (Anlage EÜR grouping) -----------------------------------------------------

/**
 * EÜR by payment date (Zufluss-/Abflussprinzip, § 11 EStG).
 * bookings: [{ type, category, paymentDate, grossCents, netCents, vatCents, vatRate }]
 */
export function computeEuer({ bookings, company, period }) {
  const profile = getProfile(company, period?.from);
  const ku = profile.kleinunternehmer;
  const vat = profile.vatEnabled && !profile.freeMode;
  const cats = companyCategories(company);
  const kind = (b) => baseCategoryKey(company, b.type, b.category); // own categories act like their base
  const kzPack = profile.pack.euerVatKz || {};
  const lines = {}; // Anlage EÜR Kennzahl -> amount
  const line = (kz, amount) => { if (kz && amount) lines[kz] = (lines[kz] || 0) + amount; };
  // bookings without VAT classification are not guessed: excluded and reported as "incomplete"
  const review = bookings.filter((b) => b.needsReview && (inRange(b.paymentDate, period) || (!b.paymentDate && inRange(b.docDate, period))));
  const paid = bookings.filter((b) => !b.needsReview && inRange(b.paymentDate, period));
  const unpaid = bookings.filter((b) => !b.needsReview && !b.paymentDate && inRange(b.docDate, period));

  const income = {
    taxable_net: 0, kleinunternehmer: 0, exempt: 0, vat_collected: 0, vat_refund: 0, other: 0,
  };
  const expense = { groups: {}, categories: {}, input_vat: 0, vat_paid: 0, import_vat: 0, nonDeductible: 0 };

  for (const b of paid) {
    if (b.type === "income") {
      const k = kind(b);
      if (k === "vat_refund") { income.vat_refund += b.grossCents; line(cats.income.vat_refund?.euerKz, b.grossCents); continue; }
      if (vat) { income.vat_collected += b.vatCents; line(kzPack.vatCollected, b.vatCents); }
      if (k === "other_income") {
        income.other += vat ? b.netCents : b.grossCents;
        line(cats.income[b.category]?.euerKz, vat ? b.netCents : b.grossCents);
        continue;
      }
      if (ku || !vat) { income.kleinunternehmer += b.grossCents; line(cats.income.revenue_kleinunternehmer?.euerKz, b.grossCents); }
      else if (Number(b.vatRate) === 0) { income.exempt += b.netCents; line(cats.income.revenue_exempt?.euerKz, b.netCents); }
      else { income.taxable_net += b.netCents; line(cats.income.revenue?.euerKz, b.netCents); }
    } else {
      const k = kind(b);
      if (k === "vat_payment") { expense.vat_paid += b.grossCents; line(cats.expense.vat_payment?.euerKz, b.grossCents); continue; }
      if (k === "import_vat") { expense.import_vat += b.grossCents; line(cats.expense.import_vat?.euerKz, b.grossCents); continue; }
      let amount = vat ? b.netCents : b.grossCents; // Kleinunternehmer: no input VAT deduction
      if (k === "entertainment") {
        // only the deductible share of business entertainment reduces the profit
        const deductible = roundHalfUp((amount * (profile.values.entertainmentDeductiblePercent ?? 100)) / 100);
        expense.nonDeductible += amount - deductible;
        amount = deductible;
      }
      const cat = cats.expense[b.category];
      const group = cat?.group || "betriebsausgaben";
      expense.groups[group] = (expense.groups[group] || 0) + amount;
      expense.categories[b.category] = (expense.categories[b.category] || 0) + amount;
      line(cat?.euerKz || cats.expense.other?.euerKz, amount);
      if (vat) { expense.input_vat += b.vatCents; line(kzPack.inputVat, b.vatCents); }
    }
  }

  const totalIncome = income.taxable_net + income.kleinunternehmer + income.exempt + income.vat_collected + income.vat_refund + income.other;
  const totalExpense = Object.values(expense.groups).reduce((s, v) => s + v, 0) + expense.input_vat + expense.vat_paid + expense.import_vat;

  // GWG / depreciation warning: single purchases above the threshold booked as running expense
  const gwg = Number(company.gwgThresholdCents ?? profile.values.gwgDefaultCents ?? 0);
  const assetCandidates = paid.filter(
    (b) => b.type === "expense" && gwg > 0 && ["office", "software", "other", "vehicle"].includes(kind(b)) && (vat ? b.netCents : b.grossCents) > gwg
  );

  return {
    mode: profile.euerAllowed ? "euer" : profile.freeMode ? "free" : "pre_accounting",
    vat,
    kleinunternehmer: ku,
    income,
    expense,
    euerLines: lines, // amounts per Anlage EÜR Kennzahl (preparation only)
    totalIncome,
    totalExpense,
    profit: totalIncome - totalExpense,
    unpaidCount: unpaid.length,
    incomplete: review.length > 0,
    needsReview: { count: review.length, grossCents: review.reduce((s, b) => s + b.grossCents, 0) },
    assetCandidates: assetCandidates.map((b) => b.id ?? b.title),
    count: paid.length,
  };
}

// ---- UStVA preview -----------------------------------------------------------------

/**
 * UStVA (Umsatzsteuer-Voranmeldung) preview with ELSTER Kennzahlen.
 * Soll-Versteuerung: output VAT when the service is performed (invoices by service date).
 * Ist-Versteuerung: output VAT when paid (income bookings by payment date).
 * Input VAT (Kz 66) by document date of the purchase invoice.
 */
export function computeUstva({ invoices, bookings, company, period }) {
  const profile = getProfile(company);
  if (!profile.vatEnabled || profile.freeMode) return { available: false };
  const kind = (b) => baseCategoryKey(company, b.type, b.category);
  const kz = { 81: 0, 86: 0, 35: 0, 36: 0, 41: 0, 21: 0, 43: 0, 45: 0, 48: 0, 60: 0, 66: 0, 62: 0 };
  const tax = { 81: 0, 86: 0, 36: 0 };
  const unclassified = { count: 0, netCents: 0 }; // 0 % without a reason: never guessed into a Kennzahl
  const review = { count: 0, grossCents: 0 };

  const addOutput = (rate, net, vatCents, reason) => {
    rate = Number(rate);
    if (rate === 19) { kz[81] += net; tax[81] += vatCents; }
    else if (rate === 7) { kz[86] += net; tax[86] += vatCents; }
    else if (rate > 0) { kz[35] += net; tax[36] += vatCents; }
    else {
      const k = zeroReasonKz(profile.pack, reason);
      if (k === null) return; // not taxable: not part of the UStVA
      if (k === undefined) { unclassified.count += 1; unclassified.netCents += net; return; }
      kz[k] = (kz[k] || 0) + net;
    }
  };
  const skipReview = (b) => {
    if (!b.needsReview) return false;
    review.count += 1;
    review.grossCents += b.grossCents;
    return true;
  };

  const invoiceById = new Map(invoices.map((i) => [i.id, i]));

  if (company.taxMode === "regel_ist") {
    for (const b of bookings) {
      if (b.type !== "income" || kind(b) === "vat_refund" || !inRange(b.paymentDate, period)) continue;
      if (skipReview(b)) continue;
      const inv = b.salesInvoiceId ? invoiceById.get(b.salesInvoiceId) : null;
      addOutput(b.vatRate, b.netCents, b.vatCents, b.vatReason || inv?.zeroRateReason);
    }
  } else {
    for (const inv of invoices) {
      if (!["issued", "paid", "cancelled"].includes(inv.status)) continue;
      const date = inv.serviceDateTo || inv.serviceDateFrom || inv.issueDate;
      // credit notes are reported in the period of the correction (§ 17 UStG)
      const reportDate = inv.kind === "credit_note" ? inv.issueDate : date;
      if (!inRange(reportDate, period)) continue;
      for (const r of inv.rates || []) addOutput(r.rate, r.netCents, r.vatCents, inv.zeroRateReason);
    }
    for (const b of bookings) {
      if (b.type !== "income" || b.salesInvoiceId || kind(b) === "vat_refund" || !inRange(b.docDate, period)) continue;
      if (skipReview(b)) continue;
      addOutput(b.vatRate, b.netCents, b.vatCents, b.vatReason);
    }
  }

  for (const b of bookings) {
    if (b.type !== "expense" || !inRange(b.docDate, period)) continue;
    if (skipReview(b)) continue;
    if (kind(b) === "vat_payment") continue;
    if (kind(b) === "import_vat") kz[62] += b.grossCents;
    else kz[66] += b.vatCents;
  }

  const outputVat = tax[81] + tax[86] + tax[36];
  const inputVat = kz[66] + kz[62];
  return {
    available: true,
    method: company.taxMode === "regel_ist" ? "ist" : "soll",
    kz,
    tax,
    outputVat,
    inputVat,
    kz83: outputVat - inputVat, // positive = payable, negative = refund
    incomplete: review.count > 0 || unclassified.count > 0,
    needsReview: review,
    unclassified,
  };
}

// ---- Corporate tax estimate (GmbH / UG only) -----------------------------------------

export function corporateEstimate({ company, profitCents, onDate }) {
  const profile = getProfile(company, onDate);
  if (!profile.corporation) return null; // never shown for sole proprietors / partnerships
  const c = profile.values.corporate;
  const base = Math.max(0, profitCents);
  const kst = roundHalfUp((base * c.kstRate) / 100);
  const soli = roundHalfUp((kst * c.soliRate) / 100);
  const tradeBase = Math.floor(base / 10000) * 10000; // Gewerbeertrag rounded down to full 100 EUR
  const messbetrag = roundHalfUp((tradeBase * c.tradeTaxBaseRate) / 100);
  const gewst = roundHalfUp((messbetrag * Number(company.hebesatz || c.defaultHebesatz)) / 100);
  return { base, kst, soli, gewst, total: kst + soli + gewst, hebesatz: Number(company.hebesatz || c.defaultHebesatz) };
}

// ---- Warnings ---------------------------------------------------------------------------

export function bookkeepingWarnings({ company, revenueCents, profitCents, onDate }) {
  const profile = getProfile(company, onDate);
  const out = [];
  if (profile.freeMode) return out;
  const t = profile.values.bookkeepingThresholds;
  if (profile.euerAllowed && profile.form.warnings.includes("warn_141_ao")) {
    if (revenueCents > t.revenueCents || profitCents > t.profitCents) out.push("warn_141_ao_exceeded");
    else if (revenueCents > t.revenueCents * 0.8 || profitCents > t.profitCents * 0.8) out.push("warn_141_ao_near");
  }
  // only legal forms whose profile lists the hint (natural persons and partnerships)
  if (profile.form.warnings.includes("hint_trade_tax_allowance")) out.push("hint_trade_tax_allowance");
  return out;
}
