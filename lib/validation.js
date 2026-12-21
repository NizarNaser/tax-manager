import { z } from "zod";
import { parseAmountToCents, maxAmountMinor } from "./money";
import { isValidCountry, isValidCurrency } from "./currency";

// Amount validators take either the number of decimals or a currencySpec().
const spec = (c) => (typeof c === "object" && c ? c : { digits: c ?? 2, highNominal: false });

export const DOC_LANGUAGES = ["de", "en", "fr", "ar", "uk", "ru"];

// Short single-line text: trimmed, no control characters, no markup.
export const plainText = (max, { min = 0 } = {}) =>
  z
    .string()
    .trim()
    .max(max)
    .min(min, min ? "required" : undefined)
    .refine((s) => !/[<>\u0000-\u001f\u007f]/.test(s), "no_markup_or_control_chars");

export const optionalText = (max) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), plainText(max).nullable()).optional();

export const longText = (max) =>
  z.preprocess(
    (v) => (v === "" || v === undefined ? null : v),
    z.string().trim().max(max).refine((s) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s), "no_control_chars").nullable()
  ).optional();

function isRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const isoDate = z
  .string()
  .refine(isRealDate, "invalid_date")
  .refine((s) => s >= "1990-01-01", "date_too_old")
  .refine((s) => s <= "2100-12-31", "date_too_far");

export const optionalDate = z.preprocess((v) => (v === "" || v === undefined ? null : v), isoDate.nullable()).optional();

/** Throws a validation error if a date lies more than one year in the future and was not confirmed. */
export function checkFutureDate(dateStr, confirmed, path = "date") {
  if (!dateStr) return;
  const limit = new Date();
  limit.setUTCFullYear(limit.getUTCFullYear() + 1);
  if (dateStr > limit.toISOString().slice(0, 10) && !confirmed) {
    throw new z.ZodError([{ code: "custom", path: [path], message: "future_date_requires_confirmation" }]);
  }
}

/** Positive money amount (string or number) -> integer minor units, for the given currency digits. */
export const positiveAmount = (cur = 2) => {
  const { digits, highNominal } = spec(cur);
  return z
    .union([z.string(), z.number()])
    .transform((v, ctx) => {
      const c = parseAmountToCents(v, digits);
      if (c === null) {
        ctx.addIssue({ code: "custom", message: digits ? `max_${digits}_decimals` : "no_decimals_allowed" });
        return z.NEVER;
      }
      return c;
    })
    .refine((c) => c > 0, "amount_must_be_positive")
    .refine((c) => c <= maxAmountMinor(digits, highNominal), "amount_too_large");
};

export const nonNegativeAmount = (cur = 2) => {
  const { digits, highNominal } = spec(cur);
  return z
    .union([z.string(), z.number()])
    .transform((v, ctx) => {
      const c = parseAmountToCents(v, digits);
      if (c === null) {
        ctx.addIssue({ code: "custom", message: "invalid_amount" });
        return z.NEVER;
      }
      return c;
    })
    .refine((c) => c >= 0, "amount_must_not_be_negative")
    .refine((c) => c <= maxAmountMinor(digits, highNominal), "amount_too_large");
};

export const percent = z.coerce.number().min(0).max(99.99);

// ---- Identifiers --------------------------------------------------------------
const VAT_ID_PATTERNS = {
  AT: /^ATU\d{8}$/, BE: /^BE[01]\d{9}$/, BG: /^BG\d{9,10}$/, CY: /^CY\d{8}[A-Z]$/, CZ: /^CZ\d{8,10}$/,
  DE: /^DE\d{9}$/, DK: /^DK\d{8}$/, EE: /^EE\d{9}$/, EL: /^EL\d{9}$/, ES: /^ES[A-Z0-9]\d{7}[A-Z0-9]$/,
  FI: /^FI\d{8}$/, FR: /^FR[A-HJ-NP-Z0-9]{2}\d{9}$/, HR: /^HR\d{11}$/, HU: /^HU\d{8}$/, IE: /^IE\d[A-Z0-9+*]\d{5}[A-Z]{1,2}$/,
  IT: /^IT\d{11}$/, LT: /^LT(\d{9}|\d{12})$/, LU: /^LU\d{8}$/, LV: /^LV\d{11}$/, MT: /^MT\d{8}$/,
  NL: /^NL\d{9}B\d{2}$/, PL: /^PL\d{10}$/, PT: /^PT\d{9}$/, RO: /^RO\d{2,10}$/, SE: /^SE\d{12}$/,
  SI: /^SI\d{8}$/, SK: /^SK\d{10}$/, XI: /^XI(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
};

export function normalizeVatId(v) {
  return String(v || "").replace(/[\s.-]/g, "").toUpperCase();
}

/** Format check for EU VAT IDs (USt-IdNr). Non-EU tax IDs are accepted with a generic pattern. */
export function isValidVatId(v) {
  const s = normalizeVatId(v);
  const prefix = s.slice(0, 2);
  if (VAT_ID_PATTERNS[prefix]) return VAT_ID_PATTERNS[prefix].test(s);
  return /^[A-Z0-9]{4,20}$/.test(s);
}

export function isValidIban(v) {
  const s = String(v || "").replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  const rearranged = s.slice(4) + s.slice(0, 4);
  const digits = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let rem = 0;
  for (const ch of digits) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

const vatIdField = z.preprocess(
  (v) => (v === "" || v == null ? null : normalizeVatId(v)),
  z.string().refine(isValidVatId, "invalid_vat_id").nullable()
).optional();

const countryField = z.string().trim().toUpperCase().refine(isValidCountry, "invalid_country");
const currencyField = z.string().trim().toUpperCase().refine(isValidCurrency, "invalid_currency");
const emailField = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().trim().email("invalid_email").max(320).nullable()).optional();
const nameList = z.array(plainText(200)).max(20).default([]);

// ---- Schemas -----------------------------------------------------------------
export const companySchema = z.object({
  legalName: plainText(200, { min: 1 }),
  legalForm: plainText(32, { min: 1 }),
  country: countryField,
  street: optionalText(200),
  zip: optionalText(16),
  city: optionalText(100),
  state: optionalText(100),
  ownerName: optionalText(200),
  phone: optionalText(64),
  email: emailField,
  website: optionalText(200),
  taxNumber: optionalText(64),
  vatId: vatIdField,
  registerCourt: optionalText(200),
  registerNumber: optionalText(64),
  registeredSeat: optionalText(200),
  managingDirectors: nameList,
  partners: nameList,
  fiscalYearStartMonth: z.coerce.number().int().min(1).max(12).default(1),
  currency: currencyField,
  taxMode: z.enum(["kleinunternehmer", "regel_soll", "regel_ist", "none"]),
  vatPeriod: z.enum(["monthly", "quarterly", "yearly"]).default("quarterly"),
  documentLanguage: z.enum(DOC_LANGUAGES).default("de"),
  iban: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/\s/g, "").toUpperCase()),
    z.string().refine(isValidIban, "invalid_iban").nullable()).optional(),
  bic: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/\s/g, "").toUpperCase()),
    z.string().regex(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/, "invalid_bic").nullable()).optional(),
  bankName: optionalText(200),
  paymentTermDays: z.coerce.number().int().min(0).max(365).default(14),
  invoiceFooterText: longText(1000),
  invoiceNumberFormat: plainText(64, { min: 1 })
    .refine((s) => /\{N+\}/.test(s), "format_needs_counter")
    .default("{YYYY}-{NNNN}"),
  foundingDate: optionalDate,
  priorYearRevenue: nonNegativeAmount(2).optional(),
  chartOfAccounts: z.enum(["SKR03", "SKR04"]).default("SKR03"),
  hebesatz: z.coerce.number().int().min(200).max(1200).default(400),
  gwgThreshold: nonNegativeAmount(2).optional(),
  customVatRates: z.array(z.coerce.number().gt(0).lt(100)).max(10).default([]),
  taxLabel: optionalText(32),
  isTest: z.boolean().optional(),
  // required when taxMode or legalForm change after the first issued invoice
  profileChangeFrom: optionalDate,
});

export const customerSchema = z.object({
  name: plainText(200, { min: 1 }),
  street: optionalText(200),
  zip: optionalText(16),
  city: optionalText(100),
  country: countryField.default("DE"),
  type: z.enum(["B2B", "B2C"]).default("B2B"),
  vatId: vatIdField,
  email: emailField,
});

export const SUPPLIER_TAX_TREATMENTS = ["domestic", "reverse_charge", "import"];

export const supplierSchema = z.object({
  name: plainText(200, { min: 1 }),
  street: optionalText(200),
  zip: optionalText(16),
  city: optionalText(100),
  country: countryField.default("DE"),
  vatId: vatIdField,
  taxNumber: optionalText(32),
  email: emailField,
  iban: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/\s/g, "").toUpperCase()),
    z.string().refine(isValidIban, "invalid_iban").nullable()).optional(),
  bic: z.preprocess((v) => (v === "" || v == null ? null : String(v).replace(/\s/g, "").toUpperCase()),
    z.string().regex(/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/, "invalid_bic").nullable()).optional(),
  customerNumber: optionalText(64),
  taxTreatment: z.enum(SUPPLIER_TAX_TREATMENTS).default("domestic"),
  defaultCategory: optionalText(32),
  defaultVatRate: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().min(0).max(99.99).nullable()).optional(),
  paymentTermDays: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int().min(0).max(365).nullable()).optional(),
  notes: longText(2000),
});

export const bookingSchema = (digits = 2) =>
  z.object({
    type: z.enum(["income", "expense"]),
    category: plainText(32, { min: 1 }),
    title: plainText(200, { min: 1 }),
    description: longText(2000),
    counterparty: optionalText(200),
    docDate: isoDate,
    paymentDate: optionalDate,
    amountMode: z.enum(["gross", "net"]).default("gross"),
    amount: positiveAmount(digits),
    vatRate: z.coerce.number().min(0).max(99.99).default(0),
    vatReason: optionalText(32),
    uploadId: z.coerce.number().int().positive().nullable().optional(),
    confirmFutureDate: z.boolean().optional(),
    confirmDuplicate: z.boolean().optional(),
  });

export const invoiceLineSchema = (digits = 2) =>
  z.object({
    description: plainText(1000, { min: 1 }),
    quantity: z.coerce.number().gt(0, "quantity_must_be_positive").max(1_000_000)
      .refine((q) => Math.abs(Math.round(q * 1000) - q * 1000) < 1e-6, "max_3_decimals"),
    unit: plainText(32).default("Stk."),
    unitPrice: nonNegativeAmount(digits),
    vatRate: z.coerce.number().min(0).max(99.99),
    discountPercent: z.coerce.number().min(0).max(100).default(0),
  });

export const invoiceDraftSchema = (digits = 2) =>
  z.object({
    customerId: z.coerce.number().int().positive().nullable().optional(),
    issueDate: optionalDate,
    serviceDateFrom: optionalDate,
    serviceDateTo: optionalDate,
    language: z.enum(DOC_LANGUAGES).default("de"),
    paymentTermDays: z.coerce.number().int().min(0).max(365).default(14),
    zeroRateReason: z.preprocess((v) => (v === "" ? null : v), z.string().max(32).nullable()).optional(),
    smallAmount: z.boolean().default(false),
    notes: longText(2000),
    discount: nonNegativeAmount(digits).optional(),
    lines: z.array(invoiceLineSchema(digits)).min(1, "at_least_one_line").max(100),
    confirmFutureDate: z.boolean().optional(),
  });

export const memberSchema = z.object({
  email: z.string().trim().toLowerCase().email("invalid_email").max(320),
  role: z.enum(["owner", "bookkeeper", "tax_advisor", "viewer"]),
});

export const periodSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((p) => p.from <= p.to, "from_after_to");
