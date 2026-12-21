// Round 2, item 4: tax hints and obligations come from the rules registry per legal form.
import { describe, it, expect } from "vitest";
import { obligationChecklist } from "../lib/rules/index.js";
import { bookkeepingWarnings, corporateEstimate } from "../lib/reports.js";
import { I18N } from "../utils/i18n/index.js";

const DE = (legalForm, taxMode = "regel_soll") => ({ country: "DE", currency: "EUR", legalForm, taxMode });
const common = ["obl_retention", "obl_erechnung_receive"];

// Snapshot per legal form (Regelbesteuerung). Changing an obligation must change this test.
const SNAPSHOT = {
  einzelunternehmen: ["obl_euer", "obl_ustva", "obl_est", "obl_gewst_natural", ...common],
  ek: ["obl_euer_141", "obl_ustva", "obl_est", "obl_gewst_natural", ...common],
  freiberufler: ["obl_euer", "obl_ustva", "obl_est", "obl_no_gewst_freiberufler", ...common],
  gbr: ["obl_euer", "obl_ustva", "obl_feststellung", "obl_gewst_partnership", ...common],
  ohg: ["obl_double_entry", "obl_ustva", "obl_feststellung", "obl_gewst_partnership", ...common],
  kg: ["obl_double_entry", "obl_ustva", "obl_feststellung", "obl_gewst_partnership", ...common],
  gmbh: ["obl_double_entry", "obl_ustva", "obl_kst_soli", "obl_gewst_corporation", "obl_annual_accounts", ...common],
  ug: ["obl_double_entry", "obl_ustva", "obl_kst_soli", "obl_gewst_corporation", "obl_annual_accounts", "obl_ug_reserve", ...common],
  ev: ["obl_export_only", "obl_retention"],
};
const ALLOWANCE = /24[.,\s ]?500/;
const texts = (keys) => keys.flatMap((k) => I18N[k]);

describe("obligations per legal form", () => {
  for (const [form, expected] of Object.entries(SNAPSHOT)) {
    it(`${form}: snapshot`, () => {
      expect(obligationChecklist(DE(form))).toEqual(expected);
      for (const k of expected) expect(I18N[k]?.every(Boolean), k).toBe(true); // translated in all 6 languages
    });
  }
  it("Kleinunternehmer replaces the UStVA obligation", () => {
    const list = obligationChecklist(DE("einzelunternehmen", "kleinunternehmer"));
    expect(list).toContain("obl_kleinunternehmer");
    expect(list).not.toContain("obl_ustva");
  });
  it("companies outside Germany get the free-mode notice only", () => {
    expect(obligationChecklist({ country: "SA", legalForm: "other", taxMode: "none", currency: "SAR" })).toEqual(["obl_free_mode"]);
  });
});

describe("trade tax hints", () => {
  for (const form of ["gmbh", "ug"]) {
    it(`${form}: never shows the 24,500 € allowance, shows GewSt + KSt + Soli`, () => {
      const list = obligationChecklist(DE(form));
      for (const t of texts(list)) expect(t).not.toMatch(ALLOWANCE);
      expect(list).toEqual(expect.arrayContaining(["obl_kst_soli", "obl_gewst_corporation"]));
      expect(bookkeepingWarnings({ company: DE(form), revenueCents: 10_000_000, profitCents: 5_000_000 })).not.toContain("hint_trade_tax_allowance");
    });
  }
  it("corporate estimate applies no allowance (40,000 € profit → trade tax on the full amount)", () => {
    const e = corporateEstimate({ company: { ...DE("gmbh"), hebesatz: 400 }, profitCents: 4_000_000 });
    expect(e.gewst).toBe(560_000); // 40,000 × 3.5 % × 400 %
    expect(e.kst).toBe(600_000);
    expect(e.soli).toBe(33_000);
  });
  it("Freiberufler: no trade tax obligation or hint", () => {
    const list = obligationChecklist(DE("freiberufler"));
    expect(list.filter((k) => k.startsWith("obl_gewst"))).toEqual([]);
    expect(list).toContain("obl_no_gewst_freiberufler");
    expect(bookkeepingWarnings({ company: DE("freiberufler"), revenueCents: 1, profitCents: 1 })).not.toContain("hint_trade_tax_allowance");
    expect(corporateEstimate({ company: DE("freiberufler"), profitCents: 4_000_000 })).toBe(null);
  });
  it("natural persons and partnerships keep the allowance hint", () => {
    for (const form of ["einzelunternehmen", "gbr", "ohg", "kg"]) {
      expect(bookkeepingWarnings({ company: DE(form), revenueCents: 1, profitCents: 1 })).toContain("hint_trade_tax_allowance");
    }
    expect(I18N.obl_gewst_natural[0]).toMatch(ALLOWANCE);
  });
});
