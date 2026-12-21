import { describe, it, expect } from "vitest";
import { bookingSchema, companySchema, isValidVatId, isValidIban, checkFutureDate, invoiceDraftSchema } from "../lib/validation";

const valid = { type: "expense", category: "office", title: "Papier", docDate: "2026-03-01", amount: "11,90", vatRate: 19 };
const fails = (patch) => !bookingSchema(2).safeParse({ ...valid, ...patch }).success;

describe("server-side input validation", () => {
  it("accepts a valid booking", () => {
    const r = bookingSchema(2).parse(valid);
    expect(r.amount).toBe(1190);
  });
  it("rejects negative, zero, too large and too precise amounts", () => {
    expect(fails({ amount: -50 })).toBe(true);
    expect(fails({ amount: "0" })).toBe(true);
    expect(fails({ amount: 1e15 })).toBe(true);
    expect(fails({ amount: "1.999" })).toBe(true);
  });
  it("rejects empty title, HTML in title and wrong type", () => {
    expect(fails({ title: "   " })).toBe(true);
    expect(fails({ title: "<script>alert(1)</script>" })).toBe(true);
    expect(fails({ type: "gift" })).toBe(true);
  });
  it("rejects malformed and impossible dates", () => {
    expect(fails({ docDate: "2026-02-30" })).toBe(true);
    expect(fails({ docDate: "01.03.2026" })).toBe(true);
    expect(fails({ docDate: "1900-01-01" })).toBe(true);
  });
  it("requires confirmation for dates more than one year in the future", () => {
    expect(() => checkFutureDate("2031-01-01", false)).toThrow();
    expect(() => checkFutureDate("2031-01-01", true)).not.toThrow();
    expect(() => checkFutureDate(new Date().toISOString().slice(0, 10), false)).not.toThrow();
  });
  it("validates VAT IDs and IBANs", () => {
    expect(isValidVatId("DE123456789")).toBe(true);
    expect(isValidVatId("DE12345")).toBe(false);
    expect(isValidVatId("ATU12345678")).toBe(true);
    expect(isValidIban("DE89 3704 0044 0532 0130 00")).toBe(true);
    expect(isValidIban("DE89370400440532013001")).toBe(false);
  });
  it("rejects invoice drafts without lines or with bad quantities", () => {
    expect(invoiceDraftSchema(2).safeParse({ lines: [] }).success).toBe(false);
    expect(invoiceDraftSchema(2).safeParse({ lines: [{ description: "x", quantity: 0, unitPrice: "1", vatRate: 19 }] }).success).toBe(false);
  });
  it("company: invalid country / currency / number format are rejected", () => {
    const base = { legalName: "A", legalForm: "gmbh", country: "DE", currency: "EUR", taxMode: "regel_soll" };
    expect(companySchema.safeParse(base).success).toBe(true);
    expect(companySchema.safeParse({ ...base, country: "XX" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, currency: "EURO" }).success).toBe(false);
    expect(companySchema.safeParse({ ...base, invoiceNumberFormat: "{YYYY}" }).success).toBe(false);
  });
});
