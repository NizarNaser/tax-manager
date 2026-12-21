import { describe, it, expect } from "vitest";
import { getProfile, missingRequiredFields, displayCompanyName, obligationChecklist } from "../lib/rules";
import { corporateEstimate } from "../lib/reports";

const base = {
  country: "DE", taxMode: "regel_soll", legalName: "Muster", street: "Weg 1", zip: "10115", city: "Berlin",
  taxNumber: "12/345/67890", ownerName: "Max Muster",
};

describe("legal-form profiles (Germany)", () => {
  it("Einzelunternehmen: EÜR, no corporate tax, ownerName required", () => {
    const c = { ...base, legalForm: "einzelunternehmen" };
    const p = getProfile(c);
    expect(p.euerAllowed).toBe(true);
    expect(p.corporation).toBe(false);
    expect(p.reports).toContain("euer");
    expect(p.reports).not.toContain("corporate_estimate");
    expect(corporateEstimate({ company: c, profitCents: 10_000_000 })).toBe(null);
    expect(missingRequiredFields(c)).toEqual([]);
    expect(missingRequiredFields({ ...c, ownerName: "" })).toEqual(["ownerName"]);
  });
  it("Freiberufler: no trade tax", () => {
    const p = getProfile({ ...base, legalForm: "freiberufler" });
    expect(p.form.tradeTax).toBe(false);
    expect(obligationChecklist({ ...base, legalForm: "freiberufler" })).not.toContain("obl_gewst");
  });
  it("GbR: partners required (at least 2), named on invoices", () => {
    const c = { ...base, legalForm: "gbr", partners: ["A"] };
    expect(missingRequiredFields(c)).toContain("partners");
    expect(missingRequiredFields({ ...c, partners: ["A", "B"] })).toEqual([]);
    expect(getProfile(c).form.invoiceFooter).toContain("partners");
    expect(getProfile(c).form.incomeTax).toBe("feststellung");
  });
  it("OHG/KG: double entry, no EÜR, register data required", () => {
    for (const lf of ["ohg", "kg"]) {
      const c = { ...base, legalForm: lf, partners: ["A", "B"] };
      const p = getProfile(c);
      expect(p.euerAllowed).toBe(false);
      expect(p.reports).not.toContain("euer");
      expect(p.reports).toContain("pre_accounting");
      expect(missingRequiredFields(c)).toEqual(expect.arrayContaining(["registerCourt", "registerNumber", "registeredSeat"]));
    }
  });
  it("GmbH/UG: corporate estimate available, EÜR forbidden, footer data required", () => {
    for (const lf of ["gmbh", "ug"]) {
      const c = { ...base, legalForm: lf };
      const p = getProfile(c);
      expect(p.corporation).toBe(true);
      expect(p.euerAllowed).toBe(false);
      expect(p.reports).toContain("corporate_estimate");
      expect(missingRequiredFields(c)).toEqual(expect.arrayContaining(["registeredSeat", "registerCourt", "registerNumber", "managingDirectors"]));
      expect(p.form.invoiceFooter).toEqual(expect.arrayContaining(["registerCourt", "registerNumber", "managingDirectors", "registeredSeat"]));
    }
    expect(displayCompanyName({ ...base, legalForm: "ug", legalName: "Muster" })).toBe("Muster UG (haftungsbeschränkt)");
    expect(displayCompanyName({ ...base, legalForm: "gmbh", legalName: "Muster GmbH" })).toBe("Muster GmbH");
  });
  it("GmbH can be Kleinunternehmer but still needs double entry; UStVA hidden", () => {
    const p = getProfile({ ...base, legalForm: "gmbh", taxMode: "kleinunternehmer" });
    expect(p.kleinunternehmer).toBe(true);
    expect(p.euerAllowed).toBe(false);
    expect(p.reports).not.toContain("ustva");
  });
  it("e.V. is export-only and computes no taxes", () => {
    const p = getProfile({ ...base, legalForm: "ev" });
    expect(p.exportOnly).toBe(true);
    expect(p.vatEnabled).toBe(false);
  });
  it("countries without a rule pack run in free mode with optional own rates", () => {
    const p = getProfile({ country: "SY", legalForm: "other", taxMode: "none" });
    expect(p.freeMode).toBe(true);
    expect(p.vatEnabled).toBe(false);
    expect(p.reports).toEqual(["journal"]);
    const p2 = getProfile({ country: "SA", legalForm: "other", customVatRates: [15] });
    expect(p2.vatEnabled).toBe(true);
    expect(p2.vatRates).toEqual([15, 0]);
  });
  it("corporate estimate: 100,000 EUR profit, Hebesatz 400", () => {
    const e = corporateEstimate({ company: { ...base, legalForm: "gmbh", hebesatz: 400 }, profitCents: 10_000_000 });
    expect(e).toEqual({ base: 10_000_000, kst: 1_500_000, soli: 82_500, gewst: 1_400_000, total: 2_982_500, hebesatz: 400 });
  });
});
