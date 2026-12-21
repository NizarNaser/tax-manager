// Stage 1.2: categories with Anlage EÜR Kennzahl and SKR accounts, own categories per company.
import { describe, it, expect } from "vitest";
import { getRulePack } from "../lib/rules/index.js";
import { companyCategories, categoryOf, baseCategoryKey } from "../lib/rules/categories.js";
import { computeEuer, computeUstva } from "../lib/reports.js";
import { I18N } from "../utils/i18n/index.js";

const pack = getRulePack("DE");
const company = {
  country: "DE", currency: "EUR", legalForm: "einzelunternehmen", taxMode: "regel_ist",
  customCategories: [
    { key: "c_1", type: "expense", label: "Amazon Wareneinkauf", base: "goods", skr03: "3401" },
    { key: "c_2", type: "income", label: "Steuererstattung FA", base: "vat_refund" },
    { key: "c_3", type: "expense", label: "Alt", base: "other", archived: true },
    { key: "bad key", type: "expense", label: "x", base: "goods" },
    { key: "c_4", type: "expense", label: "unknown base", base: "nope" },
  ],
};
const period = { from: "2026-01-01", to: "2026-12-31" };
const bk = (type, category, gross, rate) => {
  const net = rate ? Math.round((gross * 100) / (100 + rate)) : gross;
  return { type, category, paymentDate: "2026-03-01", docDate: "2026-03-01", grossCents: gross, netCents: net, vatCents: gross - net, vatRate: rate, status: "active" };
};

describe("pack categories", () => {
  it("every category has an Anlage EÜR Kennzahl, SKR03/SKR04 accounts and translations", () => {
    for (const type of ["income", "expense"]) {
      for (const [key, c] of Object.entries(pack.categories[type])) {
        expect(c.euerKz, key).toMatch(/^\d{3}$/);
        expect(c.skr03, key).toMatch(/^\d{4}$/);
        expect(c.skr04, key).toMatch(/^\d{4}$/);
        expect(I18N[`cat_${key}`]?.every(Boolean), `cat_${key}`).toBe(true);
        expect(I18N[`grp_${c.group}`]?.every(Boolean) || ["betriebseinnahmen", "sonstige_einnahmen", "ust_erstattung", "einfuhrumsatzsteuer", "ust_zahlung"].includes(c.group), `grp_${c.group}`).toBe(true);
      }
    }
  });
  it("includes e-commerce defaults", () => {
    for (const k of ["goods", "shipping", "packaging", "marketplace_fees", "payment_fees", "advertising", "software", "hosting", "phone_internet", "travel", "fees", "insurance", "depreciation"]) {
      expect(pack.categories.expense[k], k).toBeDefined();
    }
  });
});

describe("own categories", () => {
  it("inherit the mapping of their base; accounts can be overridden; invalid entries are ignored", () => {
    const cats = companyCategories(company);
    expect(cats.expense.c_1).toMatchObject({ group: "wareneinkauf", euerKz: "100", skr03: "3401", skr04: "5400", custom: true, label: "Amazon Wareneinkauf" });
    expect(cats.expense.c_3.archived).toBe(true);
    expect(cats.expense["bad key"]).toBeUndefined();
    expect(cats.expense.c_4).toBeUndefined();
    expect(categoryOf(company, "income", "c_1")).toBeUndefined(); // type must match
    expect(baseCategoryKey(company, "income", "c_2")).toBe("vat_refund");
    expect(baseCategoryKey(company, "expense", "office")).toBe("office");
  });
});

describe("EÜR by Anlage EÜR Kennzahl", () => {
  const bookings = [
    bk("income", "revenue", 119_00, 19),
    bk("income", "revenue", 107_00, 7),
    bk("income", "c_2", 50_00, 0), // own category based on vat_refund
    bk("expense", "c_1", 238_00, 19), // own category based on goods
    bk("expense", "office", 11_90, 19),
    bk("expense", "entertainment", 119_00, 19),
    bk("expense", "vat_payment", 30_00, 0),
  ];
  const e = computeEuer({ bookings, company, period });

  it("own categories behave like their base", () => {
    expect(e.income.vat_refund).toBe(50_00);
    expect(e.expense.groups.wareneinkauf).toBe(200_00);
    expect(e.expense.categories.c_1).toBe(200_00);
  });
  it("only 70 % of business entertainment reduces the profit; input VAT stays deductible", () => {
    expect(e.expense.categories.entertainment).toBe(70_00);
    expect(e.expense.nonDeductible).toBe(30_00);
    expect(e.expense.input_vat).toBe(38_00 + 1_90 + 19_00);
  });
  it("lines per Kennzahl add up to the totals", () => {
    const incomeKz = new Set(Object.values(pack.categories.income).map((c) => c.euerKz).concat(pack.euerVatKz.vatCollected));
    const sum = (pred) => Object.entries(e.euerLines).filter(([kz]) => pred(kz)).reduce((s, [, v]) => s + v, 0);
    expect(sum((kz) => incomeKz.has(kz))).toBe(e.totalIncome);
    expect(sum((kz) => !incomeKz.has(kz))).toBe(e.totalExpense);
    expect(e.euerLines).toMatchObject({ 112: 200_00, 140: 19_00 + 7_00, 141: 50_00, 100: 200_00, 183: 10_00, 175: 70_00, 185: 38_00 + 1_90 + 19_00, 186: 30_00 });
  });
  it("Kleinunternehmer: gross amounts, Kz 111, no VAT lines", () => {
    const ku = computeEuer({ bookings: [bk("income", "revenue", 500_00, 0), bk("expense", "c_1", 100_00, 0)], company: { ...company, taxMode: "kleinunternehmer" }, period });
    expect(ku.euerLines).toEqual({ 111: 500_00, 100: 100_00 });
  });
  it("UStVA treats own categories like their base (VAT refund is not output VAT)", () => {
    const u = computeUstva({ invoices: [], bookings, company, period: { from: "2026-03-01", to: "2026-03-31" } });
    expect(u.kz[81]).toBe(100_00);
    expect(u.kz[86]).toBe(100_00);
    expect(u.kz[66]).toBe(38_00 + 1_90 + 19_00);
  });
});
