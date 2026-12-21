import { describe, it, expect } from "vitest";
import { parseAmountToCents, computeInvoiceTotals, splitGross, vatFromNet, minorToDecimalString, maxAmountMinor } from "../lib/money";
import { currencyDigits, defaultCurrencyFor, isValidCurrency } from "../lib/currency";

describe("money in integer minor units", () => {
  it("parses German and English formats", () => {
    expect(parseAmountToCents("1.234,56")).toBe(123456);
    expect(parseAmountToCents("1,234.56")).toBe(123456);
    expect(parseAmountToCents("1234.5")).toBe(123450);
    expect(parseAmountToCents("12,3")).toBe(1230);
    expect(parseAmountToCents(19.99)).toBe(1999);
  });
  it("rejects more decimals than the currency allows, and garbage", () => {
    expect(parseAmountToCents("1.005")).toBe(null);
    expect(parseAmountToCents("abc")).toBe(null);
    expect(parseAmountToCents("")).toBe(null);
    expect(parseAmountToCents("1e15")).toBe(null);
    expect(parseAmountToCents(NaN)).toBe(null);
  });
  it("respects currency digits (JPY 0, KWD 3)", () => {
    expect(currencyDigits("JPY")).toBe(0);
    expect(currencyDigits("KWD")).toBe(3);
    expect(currencyDigits("EUR")).toBe(2);
    expect(parseAmountToCents("1500", 0)).toBe(1500);
    expect(parseAmountToCents("15.5", 0)).toBe(null);
    expect(parseAmountToCents("1.250", 3)).toBe(1250);
    expect(minorToDecimalString(1250, 3)).toBe("1.250");
    expect(minorToDecimalString(-5, 2)).toBe("-0.05");
    expect(maxAmountMinor(2)).toBe(1_000_000_000);
    expect(maxAmountMinor(0, true)).toBe(100_000_000_000);
  });
  it("maps countries to currencies worldwide", () => {
    expect(defaultCurrencyFor("DE")).toBe("EUR");
    expect(defaultCurrencyFor("SY")).toBe("SYP");
    expect(defaultCurrencyFor("SA")).toBe("SAR");
    expect(defaultCurrencyFor("JP")).toBe("JPY");
    expect(isValidCurrency("XYZ")).toBe(false);
  });
  it("100.00 net + 19 % = 119.00", () => {
    const t = computeInvoiceTotals([{ quantity: 1, unitPriceCents: 10000, vatRate: 19 }]);
    expect(t.netCents).toBe(10000);
    expect(t.vatCents).toBe(1900);
    expect(t.grossCents).toBe(11900);
  });
  it("mixed 19 % / 7 % lines sum correctly with rounding per rate", () => {
    const t = computeInvoiceTotals([
      { quantity: 3, unitPriceCents: 1000, vatRate: 19 },
      { quantity: 1, unitPriceCents: 33, vatRate: 19 },
      { quantity: 2, unitPriceCents: 999, vatRate: 7 },
    ]);
    expect(t.rates).toEqual([
      { rate: 19, netCents: 3033, vatCents: 576, grossCents: 3609 },
      { rate: 7, netCents: 1998, vatCents: 140, grossCents: 2138 },
    ]);
    expect(t.grossCents).toBe(5747);
  });
  it("Kleinunternehmer: no VAT at all", () => {
    const t = computeInvoiceTotals([{ quantity: 2, unitPriceCents: 5000, vatRate: 19 }], { kleinunternehmer: true });
    expect(t.vatCents).toBe(0);
    expect(t.grossCents).toBe(10000);
  });
  it("document discount is distributed over rates", () => {
    const t = computeInvoiceTotals([
      { quantity: 1, unitPriceCents: 10000, vatRate: 19 },
      { quantity: 1, unitPriceCents: 10000, vatRate: 7 },
    ], { documentDiscountCents: 2000 });
    expect(t.netCents).toBe(18000);
    expect(t.vatCents).toBe(1710 + 630);
  });
  it("splitGross keeps net + vat === gross", () => {
    expect(splitGross(11900, 19)).toEqual({ netCents: 10000, vatCents: 1900, grossCents: 11900 });
    const s = splitGross(999, 7);
    expect(s.netCents + s.vatCents).toBe(999);
    expect(vatFromNet(5, 19)).toBe(1);
  });
});
