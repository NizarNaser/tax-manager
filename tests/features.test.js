// Stage 1.1: feature entitlement matrix per legal form and tax mode, legal values per year.
import { describe, it, expect } from "vitest";
import { features, assertFeature, ruleValues, getRulePack, getProfile } from "../lib/rules/index.js";

const DE = (legalForm, taxMode = "regel_soll") => ({ country: "DE", currency: "EUR", legalForm, taxMode });
const MODES = ["kleinunternehmer", "regel_soll", "regel_ist"];
const EUER_FORMS = ["einzelunternehmen", "ek", "freiberufler", "gbr"];
const DOUBLE_ENTRY = ["ohg", "kg", "gmbh", "ug"];

describe("feature matrix", () => {
  for (const form of [...EUER_FORMS, ...DOUBLE_ENTRY]) {
    for (const mode of MODES) {
      it(`${form} / ${mode}`, () => {
        const f = features(DE(form, mode));
        const ku = mode === "kleinunternehmer";
        const double = DOUBLE_ENTRY.includes(form);
        // available for every supported profile
        for (const k of ["sales_documents", "supplier_invoices", "bank", "receipts", "assets", "cash_book", "advisor", "datev", "gobd_export"]) expect(f[k], k).toBe(true);
        // VAT: no UStVA and no input VAT for Kleinunternehmer, but § 13b warning and threshold tracker
        expect(f.ustva).toBe(!ku);
        expect(f.input_vat).toBe(!ku);
        expect(f.vat_13b_warning).toBe(ku);
        expect(f.kleinunternehmer_tracker).toBe(ku);
        // EÜR only for EÜR forms; double-entry ledger mandatory for OHG/KG/GmbH/UG (also as Kleinunternehmer)
        expect(f.euer).toBe(!double);
        expect(f.ledger).toBe(double ? "mandatory" : ku ? "none" : "optional");
        // owner accounts by form
        const owner = ["gmbh", "ug"].includes(form) ? "shareholder_loan" : ["ohg", "kg"].includes(form) ? "partner_capital" : "private";
        expect(f.owner_accounts).toBe(owner);
        // tax information by form
        expect(f.corporate_tax_info).toBe(["gmbh", "ug"].includes(form));
        expect(f.trade_tax_hint).toBe(!["gmbh", "ug", "freiberufler"].includes(form));
      });
    }
  }
  it("e.V. (export only): no documents, no tax modules", () => {
    const f = features(DE("ev"));
    expect(f).toMatchObject({ sales_documents: false, supplier_invoices: false, ustva: false, euer: false, assets: false, ledger: "none", owner_accounts: null, gobd_export: true, datev: true });
  });
  it("companies outside Germany: free bookkeeping only, no tax claims", () => {
    const f = features({ country: "SA", legalForm: "other", taxMode: "none", currency: "SAR" });
    expect(f).toMatchObject({ sales_documents: true, bank: true, ustva: false, euer: false, input_vat: false, assets: false, datev: false, ledger: "none", owner_accounts: null, corporate_tax_info: false, trade_tax_hint: false });
  });
  it("assertFeature throws 403 feature_not_available_for_profile", () => {
    expect(() => assertFeature(DE("gmbh"), "euer")).toThrow(expect.objectContaining({ status: 403, code: "feature_not_available_for_profile", details: { feature: "euer" } }));
    expect(() => assertFeature(DE("einzelunternehmen", "kleinunternehmer"), "ledger")).toThrow(expect.objectContaining({ status: 403 }));
    expect(() => assertFeature(DE("einzelunternehmen"), "euer")).not.toThrow();
  });
});

describe("legal values per year", () => {
  const de = getRulePack("DE");
  it("every year has the full set of values", () => {
    for (const year of Object.keys(de.years)) {
      const v = de.years[year];
      for (const k of ["kleinunternehmer", "bookkeepingThresholds", "smallInvoiceLimitCents", "gwgDefaultCents", "sammelpostenCents", "retention", "corporate", "tradeTaxAllowanceCents"]) expect(v[k], `${year} ${k}`).toBeDefined();
    }
  });
  it("uses the entry of the year, else the latest earlier year, and reports the version", () => {
    expect(ruleValues(de, 2025).rules).toMatchObject({ version: de.rulesVersion, validForYear: 2025, approximate: false });
    expect(ruleValues(de, 2026).kleinunternehmer.currentYearLimitCents).toBe(100_000_00);
    expect(ruleValues(de, 2031).rules).toMatchObject({ validForYear: 2026, requestedYear: 2031, approximate: false });
    expect(ruleValues(de, 2019).rules).toMatchObject({ validForYear: 2025, approximate: true });
  });
  it("getProfile picks the values of the date's year", () => {
    expect(getProfile(DE("gmbh"), "2025-03-01").values.rules.validForYear).toBe(2025);
    expect(getProfile(DE("gmbh"), "2026-12-31").values.corporate.kstRate).toBe(15);
    expect(getProfile({ country: "SA" }).values.retention.booksYears).toBe(10);
  });
});
