import { describe, it, expect } from "vitest";
import { mandatoryChecklist, sellerSnapshot, formatInvoiceNumber, fiscalYearOf } from "../lib/invoices";
import { computeInvoiceTotals } from "../lib/money";
import { getRulePack } from "../lib/rules";

const companyBase = {
  country: "DE", legalForm: "einzelunternehmen", taxMode: "regel_soll", legalName: "Muster IT", ownerName: "Max Muster",
  street: "Hauptstr. 1", zip: "10115", city: "Berlin", taxNumber: "12/345/67890", vatId: "DE123456789",
  iban: "DE89370400440532013000", currency: "EUR",
};
const customer = { name: "Kunde GmbH", street: "Nebenweg 2", zip: "80331", city: "München", country: "DE", vatId: "DE987654321" };
const lines = [{ description: "Beratung", quantity: 10, unit: "Std.", unitPriceCents: 10000, vatRate: 19 }];
const invoice = { issueDate: "2026-03-01", serviceDateFrom: "2026-02-28", currency: "EUR", kind: "invoice" };

const check = (company, inv = invoice, l = lines, cust = customer) => {
  const totals = computeInvoiceTotals(l, { kleinunternehmer: company.taxMode === "kleinunternehmer" });
  return mandatoryChecklist({ invoice: inv, seller: sellerSnapshot(company), customer: cust, lines: l, totals, company, willAssignNumber: true });
};
const missing = (c) => c.filter((x) => !x.ok).map((x) => x.key);

describe("§ 14 UStG mandatory fields (German print checklist)", () => {
  it("complete invoice passes all checks", () => {
    const c = check(companyBase);
    expect(missing(c)).toEqual([]);
    expect(c.map((x) => x.key)).toEqual(expect.arrayContaining([
      "seller_name_address", "seller_tax_number_or_vat_id", "recipient_name_address", "issue_date",
      "invoice_number", "line_description_quantity", "service_date", "net_by_rate", "vat_rate_and_amount",
    ]));
  });
  it("detects missing service date, recipient address and tax number", () => {
    const c = check({ ...companyBase, taxNumber: "", vatId: "" }, { ...invoice, serviceDateFrom: null }, lines, { name: "X" });
    expect(missing(c)).toEqual(expect.arrayContaining(["service_date", "recipient_name_address", "seller_tax_number_or_vat_id"]));
  });
  it("Kleinunternehmer: no VAT shown and § 19 note required", () => {
    const ku = { ...companyBase, taxMode: "kleinunternehmer" };
    const c = check(ku);
    expect(missing(c)).toEqual([]);
    expect(c.find((x) => x.key === "kleinunternehmer_note").ok).toBe(true);
    expect(c.find((x) => x.key === "no_vat_shown").ok).toBe(true);
    expect(getRulePack("DE").kleinunternehmer.note.de).toBe("Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.");
  });
  it("0 % needs a valid reason; intra-EU supply needs both VAT IDs", () => {
    const zero = [{ ...lines[0], vatRate: 0 }];
    expect(missing(check(companyBase, invoice, zero))).toContain("vat_rate_and_amount");
    const ic = check(companyBase, { ...invoice, zeroRateReason: "ic_supply" }, zero, { ...customer, vatId: "" });
    expect(missing(ic)).toContain("customer_vat_id");
  });
  it("GmbH footer data: register court, number, seat, managing directors", () => {
    const g = { ...companyBase, legalForm: "gmbh", legalName: "Muster GmbH" };
    expect(missing(check(g))).toEqual(expect.arrayContaining(["register_court", "register_number", "registered_seat", "managing_directors"]));
    const full = { ...g, registerCourt: "Amtsgericht Berlin-Charlottenburg", registerNumber: "HRB 12345", registeredSeat: "Berlin", managingDirectors: ["Erika Muster"] };
    expect(missing(check(full))).toEqual([]);
  });
  it("small-amount invoice (≤ 250 €) needs no recipient / number", () => {
    const small = [{ description: "Kaffee", quantity: 1, unit: "Stk.", unitPriceCents: 10000, vatRate: 19 }];
    expect(missing(check(companyBase, { ...invoice, smallAmount: true, serviceDateFrom: null }, small, null))).toEqual([]);
    const big = [{ ...small[0], unitPriceCents: 30000 }];
    expect(missing(check(companyBase, { ...invoice, smallAmount: true }, big, null))).toContain("small_amount_limit");
  });
  it("number format and fiscal years", () => {
    expect(formatInvoiceNumber("{YYYY}-{NNNN}", 2026, 7)).toBe("2026-0007");
    expect(formatInvoiceNumber("RE{YY}/{NNN}", 2026, 12)).toBe("RE26/012");
    expect(fiscalYearOf("2026-03-01", 7)).toBe(2025);
    expect(fiscalYearOf("2026-08-01", 7)).toBe(2026);
  });
});
