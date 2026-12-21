// Stage 1.3: private withdrawals/deposits, partner capital accounts, shareholder loans.
import { describe, it, expect } from "vitest";
import { ownerAccountSetup, checkOwnerTransaction, ownerSummary } from "../lib/ownerAccounts.js";

const DE = (legalForm, extra = {}) => ({ country: "DE", currency: "EUR", legalForm, taxMode: "regel_soll", ...extra });
const tx = (kind, amountCents, date, partner = null, mode = "private") => ({ mode, kind, amountCents, date, partner });

describe("setup per legal form", () => {
  it("sole proprietor: private withdrawal/deposit without partner", () => {
    expect(ownerAccountSetup(DE("einzelunternehmen"))).toMatchObject({ mode: "private", partnerMode: "none" });
    expect(Object.keys(ownerAccountSetup(DE("freiberufler")).kinds)).toEqual(["withdrawal", "deposit"]);
  });
  it("GbR: private accounts per partner; OHG/KG: partner capital accounts", () => {
    expect(ownerAccountSetup(DE("gbr", { partners: ["Anna", "Ben"] }))).toMatchObject({ mode: "private", partnerMode: "partners", partners: ["Anna", "Ben"] });
    expect(ownerAccountSetup(DE("kg"))).toMatchObject({ mode: "partner_capital", partnerMode: "partners" });
  });
  it("GmbH/UG: shareholder loans and capital, never private", () => {
    const s = ownerAccountSetup(DE("ug"));
    expect(s.mode).toBe("shareholder_loan");
    expect(Object.keys(s.kinds)).toEqual(["loan_received", "loan_repaid", "capital_contribution"]);
    expect(s.kinds.withdrawal).toBeUndefined();
  });
  it("not available for e.V. and companies outside Germany", () => {
    expect(ownerAccountSetup(DE("ev"))).toBe(null);
    expect(ownerAccountSetup({ country: "SA", legalForm: "other" })).toBe(null);
  });
});

describe("validation", () => {
  it("rejects kinds of another form, unknown partners and missing shareholder names", () => {
    expect(() => checkOwnerTransaction(DE("gmbh"), { kind: "withdrawal", partner: "X" })).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => checkOwnerTransaction(DE("gmbh"), { kind: "loan_received", partner: " " })).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => checkOwnerTransaction(DE("gbr", { partners: ["Anna", "Ben"] }), { kind: "withdrawal", partner: "Carl" })).toThrow(expect.objectContaining({ status: 400 }));
    expect(checkOwnerTransaction(DE("gbr", { partners: ["Anna", "Ben"] }), { kind: "withdrawal", partner: "Ben" }).partner).toBe("Ben");
    expect(checkOwnerTransaction(DE("einzelunternehmen"), { kind: "deposit", partner: "ignored" }).partner).toBe(null);
    expect(() => checkOwnerTransaction(DE("ev"), { kind: "deposit" })).toThrow(expect.objectContaining({ status: 403 }));
  });
});

describe("summary", () => {
  const period = { from: "2026-03-01", to: "2026-03-31" };
  it("totals in the period, balance up to its end, Anlage EÜR lines for EÜR forms", () => {
    const rows = [
      tx("deposit", 5000_00, "2026-01-10"),
      tx("withdrawal", 1200_00, "2026-03-05"),
      tx("withdrawal", 300_00, "2026-03-20"),
      tx("withdrawal", -300_00, "2026-03-20"), // reversal of the line above
      tx("deposit", 100_00, "2026-04-01"), // after the period: ignored
    ];
    const s = ownerSummary(DE("einzelunternehmen"), rows, period);
    expect(s.totals).toEqual({ withdrawal: 1200_00, deposit: 0 });
    expect(s.partners).toEqual([{ partner: null, inflowCents: 0, outflowCents: 1200_00, balanceCents: 5000_00 - 1200_00 }]);
    expect(s.euerLines).toEqual({ 122: 1200_00 });
  });
  it("per partner balances; no Anlage EÜR lines for double-entry forms", () => {
    const rows = [
      tx("deposit", 10000_00, "2026-03-01", "Anna", "partner_capital"),
      tx("withdrawal", 2500_00, "2026-03-15", "Ben", "partner_capital"),
      tx("withdrawal", 99_00, "2026-03-15", null, "private"), // other mode (e.g. before a change of legal form): ignored
    ];
    const s = ownerSummary(DE("ohg"), rows, period);
    expect(s.partners).toEqual([
      { partner: "Anna", inflowCents: 10000_00, outflowCents: 0, balanceCents: 10000_00 },
      { partner: "Ben", inflowCents: 0, outflowCents: 2500_00, balanceCents: -2500_00 },
    ]);
    expect(s.euerLines).toEqual({});
  });
  it("shareholder loan balance = received − repaid", () => {
    const rows = [tx("loan_received", 20000_00, "2026-03-01", "Gesa", "shareholder_loan"), tx("loan_repaid", 5000_00, "2026-03-30", "Gesa", "shareholder_loan")];
    expect(ownerSummary(DE("gmbh"), rows, period).partners[0].balanceCents).toBe(15000_00);
  });
});
