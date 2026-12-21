import { describe, it, expect } from "vitest";
import { computeEuer, computeUstva, periodRange, bookkeepingWarnings } from "../lib/reports";

const company = { country: "DE", legalForm: "einzelunternehmen", taxMode: "regel_soll", gwgThresholdCents: 80000 };
const Q1 = periodRange({ kind: "quarter", year: 2026, value: 1 });

const bookings = [
  { id: 1, type: "income", category: "revenue", docDate: "2026-02-01", paymentDate: "2026-02-10", grossCents: 119000, netCents: 100000, vatCents: 19000, vatRate: 19 },
  { id: 2, type: "income", category: "revenue_7", docDate: "2026-02-20", paymentDate: "2026-03-01", grossCents: 10700, netCents: 10000, vatCents: 700, vatRate: 7 },
  { id: 3, type: "income", category: "revenue", docDate: "2026-03-05", paymentDate: null, grossCents: 50000, netCents: 42017, vatCents: 7983, vatRate: 19 },
  { id: 4, type: "expense", category: "software", docDate: "2026-01-15", paymentDate: "2026-01-15", grossCents: 11900, netCents: 10000, vatCents: 1900, vatRate: 19 },
  { id: 5, type: "expense", category: "postage", docDate: "2026-02-01", paymentDate: "2026-02-01", grossCents: 1000, netCents: 1000, vatCents: 0, vatRate: 0 },
  { id: 6, type: "expense", category: "vat_payment", docDate: "2026-03-10", paymentDate: "2026-03-10", grossCents: 5000, netCents: 5000, vatCents: 0, vatRate: 0 },
  { id: 7, type: "expense", category: "advertising", docDate: "2026-04-02", paymentDate: "2026-04-02", grossCents: 23800, netCents: 20000, vatCents: 3800, vatRate: 19 },
];

describe("period selector", () => {
  it("builds explicit ranges", () => {
    expect(Q1).toEqual({ from: "2026-01-01", to: "2026-03-31" });
    expect(periodRange({ kind: "month", year: 2028, value: 2 })).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(periodRange({ kind: "year", year: 2026, fiscalYearStartMonth: 7 })).toEqual({ from: "2026-07-01", to: "2027-06-30" });
  });
});

describe("EÜR (hand-calculated fixture)", () => {
  it("Regelbesteuerung: net income + VAT collected, net expenses + input VAT", () => {
    const e = computeEuer({ bookings, company, period: Q1 });
    expect(e.income.taxable_net).toBe(110000);
    expect(e.income.vat_collected).toBe(19700);
    expect(e.totalIncome).toBe(129700);
    expect(e.expense.groups.betriebsausgaben).toBe(11000);
    expect(e.expense.input_vat).toBe(1900);
    expect(e.expense.vat_paid).toBe(5000);
    expect(e.totalExpense).toBe(17900);
    expect(e.profit).toBe(111800);
    expect(e.unpaidCount).toBe(1);
    expect(e.mode).toBe("euer");
  });
  it("Kleinunternehmer: gross amounts, no input VAT", () => {
    const ku = { ...company, taxMode: "kleinunternehmer" };
    const e = computeEuer({ bookings, company: ku, period: Q1 });
    expect(e.income.kleinunternehmer).toBe(129700);
    expect(e.expense.input_vat).toBe(0);
    expect(e.expense.groups.betriebsausgaben).toBe(12900);
    expect(e.profit).toBe(129700 - 12900 - 5000);
  });
  it("GmbH gets pre-accounting mode, not EÜR", () => {
    expect(computeEuer({ bookings, company: { ...company, legalForm: "gmbh" }, period: Q1 }).mode).toBe("pre_accounting");
  });
  it("reversal bookings neutralize the original", () => {
    const rev = { ...bookings[3], id: 8, status: "reversal", grossCents: -11900, netCents: -10000, vatCents: -1900 };
    const e = computeEuer({ bookings: [bookings[3], rev], company, period: Q1 });
    expect(e.totalExpense).toBe(0);
  });
});

describe("UStVA preview (hand-calculated fixture)", () => {
  const invoices = [
    { id: 1, kind: "invoice", status: "issued", issueDate: "2026-01-20", serviceDateFrom: "2026-01-15", rates: [{ rate: 19, netCents: 100000, vatCents: 19000 }] },
    { id: 2, kind: "invoice", status: "paid", issueDate: "2026-04-02", serviceDateFrom: "2026-03-30", rates: [{ rate: 7, netCents: 10000, vatCents: 700 }] },
    { id: 3, kind: "invoice", status: "issued", issueDate: "2026-02-03", serviceDateFrom: "2026-02-01", zeroRateReason: "ic_supply", rates: [{ rate: 0, netCents: 50000, vatCents: 0 }] },
    { id: 4, kind: "credit_note", status: "issued", issueDate: "2026-04-05", serviceDateFrom: "2026-01-15", rates: [{ rate: 19, netCents: -100000, vatCents: -19000 }] },
    { id: 5, kind: "invoice", status: "draft", issueDate: "2026-02-01", rates: [{ rate: 19, netCents: 999999, vatCents: 1 }] },
  ];
  const purchases = [
    { type: "expense", category: "software", docDate: "2026-02-05", grossCents: 11900, netCents: 10000, vatCents: 1900 },
    { type: "expense", category: "import_vat", docDate: "2026-03-01", grossCents: 3000, netCents: 3000, vatCents: 0 },
    { type: "expense", category: "office", docDate: "2026-04-01", grossCents: 3100, netCents: 2600, vatCents: 500 },
  ];
  it("Soll-Versteuerung by date of supply", () => {
    const u = computeUstva({ invoices, bookings: purchases, company, period: Q1 });
    expect(u.kz[81]).toBe(100000);
    expect(u.tax[81]).toBe(19000);
    expect(u.kz[86]).toBe(10000);
    expect(u.tax[86]).toBe(700);
    expect(u.kz[41]).toBe(50000);
    expect(u.kz[66]).toBe(1900);
    expect(u.kz[62]).toBe(3000);
    expect(u.kz83).toBe(19700 - 4900);
  });
  it("credit note reported in the period of the correction", () => {
    const u = computeUstva({ invoices, bookings: [], company, period: periodRange({ kind: "quarter", year: 2026, value: 2 }) });
    expect(u.kz[81]).toBe(-100000);
  });
  it("Ist-Versteuerung uses payment date of income bookings", () => {
    const u = computeUstva({ invoices: [], bookings, company: { ...company, taxMode: "regel_ist" }, period: Q1 });
    expect(u.kz[81]).toBe(100000);
    expect(u.kz[86]).toBe(10000);
    expect(u.method).toBe("ist");
  });
  it("is not available for Kleinunternehmer or free mode", () => {
    expect(computeUstva({ invoices, bookings, company: { ...company, taxMode: "kleinunternehmer" }, period: Q1 }).available).toBe(false);
    expect(computeUstva({ invoices, bookings, company: { country: "US", legalForm: "other" }, period: Q1 }).available).toBe(false);
  });
});

describe("§ 141 AO warning", () => {
  it("warns when thresholds are exceeded", () => {
    expect(bookkeepingWarnings({ company, revenueCents: 90_000_000, profitCents: 0 })).toContain("warn_141_ao_exceeded");
    expect(bookkeepingWarnings({ company, revenueCents: 1_000_00, profitCents: 1_000_00 })).not.toContain("warn_141_ao_exceeded");
    expect(bookkeepingWarnings({ company: { ...company, legalForm: "gmbh" }, revenueCents: 90_000_000, profitCents: 0 })).not.toContain("warn_141_ao_exceeded");
  });
});
