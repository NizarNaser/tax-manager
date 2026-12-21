import { DataTypes } from "sequelize";
import sequelize from "../lib/sequelize";

// BIGINT / DECIMAL come back from mysql2 as strings: convert to numbers.
const cents = (name, opts = {}) => ({
  type: DataTypes.BIGINT,
  allowNull: false,
  defaultValue: 0,
  ...opts,
  get() {
    const v = this.getDataValue(name);
    return v === null || v === undefined ? v : Number(v);
  },
});
const decimal = (name, precision, scale, opts = {}) => ({
  type: DataTypes.DECIMAL(precision, scale),
  ...opts,
  get() {
    const v = this.getDataValue(name);
    return v === null || v === undefined ? v : Number(v);
  },
});
const json = (name, fallback) => ({
  type: DataTypes.JSON,
  allowNull: true,
  get() {
    let v = this.getDataValue(name);
    if (typeof v === "string") {
      try { v = JSON.parse(v); } catch { /* keep string */ }
    }
    return v ?? fallback;
  },
});

export const User = sequelize.define("User", {
  email: { type: DataTypes.STRING(320), allowNull: false, unique: true },
  name: DataTypes.STRING,
  lastCompanyId: DataTypes.INTEGER,
  anonymizedAt: DataTypes.DATE,
});

export const Company = sequelize.define("Company", {
  legalName: { type: DataTypes.STRING, allowNull: false, defaultValue: "" },
  legalForm: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "einzelunternehmen" },
  country: { type: DataTypes.STRING(8), allowNull: false, defaultValue: "DE" },
  street: DataTypes.STRING,
  zip: DataTypes.STRING(16),
  city: DataTypes.STRING,
  state: DataTypes.STRING,
  ownerName: DataTypes.STRING,
  phone: DataTypes.STRING(64),
  email: DataTypes.STRING(320),
  website: DataTypes.STRING,
  taxNumber: DataTypes.STRING(64),
  vatId: DataTypes.STRING(32),
  registerCourt: DataTypes.STRING,
  registerNumber: DataTypes.STRING(64),
  registeredSeat: DataTypes.STRING,
  managingDirectors: json("managingDirectors", []),
  partners: json("partners", []),
  fiscalYearStartMonth: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: "EUR" },
  taxMode: { type: DataTypes.STRING(24), allowNull: false, defaultValue: "regel_soll" },
  vatPeriod: { type: DataTypes.STRING(16), allowNull: false, defaultValue: "quarterly" },
  documentLanguage: { type: DataTypes.STRING(5), allowNull: false, defaultValue: "de" },
  iban: DataTypes.STRING(42),
  bic: DataTypes.STRING(16),
  bankName: DataTypes.STRING,
  logoUploadId: DataTypes.INTEGER,
  paymentTermDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 14 },
  invoiceFooterText: DataTypes.TEXT,
  invoiceNumberFormat: { type: DataTypes.STRING(64), allowNull: false, defaultValue: "{YYYY}-{NNNN}" },
  foundingDate: DataTypes.DATEONLY,
  priorYearRevenueCents: cents("priorYearRevenueCents"),
  customVatRates: json("customVatRates", []), // free mode (non-DE): user-defined tax rates
  taxLabel: DataTypes.STRING(32), // free mode: name of the local sales tax, e.g. "VAT", "GST"
  chartOfAccounts: { type: DataTypes.STRING(8), allowNull: false, defaultValue: "SKR03" },
  hebesatz: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 400 },
  gwgThresholdCents: cents("gwgThresholdCents", { defaultValue: 800_00 }),
  onboardingCompleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  needsReview: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  // test companies: banner + "TEST-" number prefix so test data never mixes with real data
  isTest: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  archivedAt: DataTypes.DATE,
  // changes of taxMode / legalForm after the first issued invoice: [{ from, taxMode, legalForm }]
  profileHistory: json("profileHistory", []),
  // own booking categories: [{ key: "c_xxx", type, label, base, skr03?, skr04?, archived? }]
  customCategories: json("customCategories", []),
});

export const ROLES = ["owner", "bookkeeper", "tax_advisor", "viewer"];

export const Membership = sequelize.define(
  "Membership",
  {
    userId: { type: DataTypes.INTEGER, allowNull: false },
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    role: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: "viewer" },
  },
  { indexes: [{ unique: true, fields: ["userId", "companyId"] }] }
);

export const Customer = sequelize.define(
  "Customer",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    street: DataTypes.STRING,
    zip: DataTypes.STRING(16),
    city: DataTypes.STRING,
    country: { type: DataTypes.STRING(8), allowNull: false, defaultValue: "DE" },
    type: { type: DataTypes.ENUM("B2B", "B2C"), allowNull: false, defaultValue: "B2B" },
    vatId: DataTypes.STRING(32),
    email: DataTypes.STRING(320),
    archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { indexes: [{ fields: ["companyId"] }] }
);

export const INVOICE_STATUSES = ["draft", "issued", "paid", "cancelled"];

// Suppliers (Lieferanten). Never deleted (supplier invoices refer to them), only archived.
export const Supplier = sequelize.define(
  "Supplier",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING, allowNull: false },
    street: DataTypes.STRING,
    zip: DataTypes.STRING(16),
    city: DataTypes.STRING,
    country: { type: DataTypes.STRING(8), allowNull: false, defaultValue: "DE" },
    vatId: DataTypes.STRING(32),
    taxNumber: DataTypes.STRING(32),
    email: DataTypes.STRING(320),
    iban: DataTypes.STRING(34),
    bic: DataTypes.STRING(11),
    customerNumber: DataTypes.STRING(64), // our customer number at the supplier
    // default tax treatment of purchases: domestic | reverse_charge (§ 13b) | import (outside EU)
    taxTreatment: { type: DataTypes.STRING(16), allowNull: false, defaultValue: "domestic" },
    defaultCategory: DataTypes.STRING(32),
    defaultVatRate: decimal("defaultVatRate", 5, 2, { allowNull: true }),
    paymentTermDays: DataTypes.INTEGER,
    notes: DataTypes.TEXT,
    archived: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    createdBy: DataTypes.INTEGER,
  },
  { indexes: [{ fields: ["companyId"] }] }
);

export const SalesInvoice = sequelize.define(
  "SalesInvoice",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    kind: { type: DataTypes.ENUM("invoice", "credit_note"), allowNull: false, defaultValue: "invoice" },
    status: { type: DataTypes.ENUM(...INVOICE_STATUSES), allowNull: false, defaultValue: "draft" },
    number: DataTypes.STRING(64),
    fiscalYear: DataTypes.INTEGER,
    seq: DataTypes.INTEGER,
    cancelsInvoiceId: DataTypes.INTEGER,
    cancelledByInvoiceId: DataTypes.INTEGER,
    customerId: DataTypes.INTEGER,
    customerSnapshot: json("customerSnapshot", null),
    sellerSnapshot: json("sellerSnapshot", null),
    issueDate: DataTypes.DATEONLY,
    serviceDateFrom: DataTypes.DATEONLY,
    serviceDateTo: DataTypes.DATEONLY,
    currency: { type: DataTypes.STRING(3), allowNull: false, defaultValue: "EUR" },
    language: { type: DataTypes.STRING(5), allowNull: false, defaultValue: "de" },
    paymentTermDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 14 },
    dueDate: DataTypes.DATEONLY,
    paidAt: DataTypes.DATEONLY,
    taxMode: DataTypes.STRING(24),
    zeroRateReason: DataTypes.STRING(32),
    smallAmount: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    subtotalCents: cents("subtotalCents"),
    discountCents: cents("discountCents"),
    netCents: cents("netCents"),
    vatCents: cents("vatCents"),
    grossCents: cents("grossCents"),
    rates: json("rates", []),
    notes: DataTypes.TEXT,
    contentHash: DataTypes.STRING(64),
    issuedAt: DataTypes.DATE,
    createdBy: DataTypes.INTEGER,
    issuedBy: DataTypes.INTEGER,
    // credit notes for paid invoices: "open" until the money was paid back, then "refunded"
    refundStatus: DataTypes.STRING(16),
    refundedAt: DataTypes.DATEONLY,
  },
  {
    indexes: [
      { fields: ["companyId", "status"] },
      { unique: true, fields: ["companyId", "number"] },
    ],
  }
);

// Fields that may still change after an invoice has been issued (payment / cancellation).
const MUTABLE_AFTER_ISSUE = new Set(["status", "paidAt", "cancelledByInvoiceId", "refundStatus", "refundedAt", "updatedAt"]);
SalesInvoice.addHook("beforeUpdate", (inv) => {
  if (inv.previous("status") && inv.previous("status") !== "draft") {
    const changed = (inv.changed() || []).filter((f) => !MUTABLE_AFTER_ISSUE.has(f));
    if (changed.length) throw new Error(`Issued invoices are immutable (GoBD): ${changed.join(", ")}`);
  }
});
SalesInvoice.addHook("beforeDestroy", (inv) => {
  if (inv.status !== "draft") throw new Error("Issued invoices cannot be deleted (GoBD)");
});

export const SalesInvoiceLine = sequelize.define(
  "SalesInvoiceLine",
  {
    invoiceId: { type: DataTypes.INTEGER, allowNull: false },
    position: { type: DataTypes.INTEGER, allowNull: false },
    description: { type: DataTypes.STRING(1000), allowNull: false },
    quantity: decimal("quantity", 14, 3, { allowNull: false, defaultValue: 1 }),
    unit: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "Stk." },
    unitPriceCents: cents("unitPriceCents"),
    vatRate: decimal("vatRate", 5, 2, { allowNull: false, defaultValue: 19 }),
    discountPercent: decimal("discountPercent", 5, 2, { allowNull: false, defaultValue: 0 }),
    netCents: cents("netCents"),
  },
  { indexes: [{ fields: ["invoiceId"] }] }
);

export const Booking = sequelize.define(
  "Booking",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    type: { type: DataTypes.ENUM("income", "expense"), allowNull: false },
    category: { type: DataTypes.STRING(32), allowNull: false, defaultValue: "other" },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: DataTypes.TEXT,
    counterparty: DataTypes.STRING(200),
    docDate: { type: DataTypes.DATEONLY, allowNull: false },
    paymentDate: DataTypes.DATEONLY,
    grossCents: cents("grossCents"),
    netCents: cents("netCents"),
    vatCents: cents("vatCents"),
    vatRate: decimal("vatRate", 5, 2, { allowNull: true }),
    uploadId: DataTypes.INTEGER,
    salesInvoiceId: DataTypes.INTEGER,
    status: { type: DataTypes.ENUM("active", "reversed", "reversal"), allowNull: false, defaultValue: "active" },
    reversesBookingId: DataTypes.INTEGER,
    reversedByBookingId: DataTypes.INTEGER,
    lockedAt: DataTypes.DATE,
    legacy: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // VAT classification unknown (e.g. migrated from v1): excluded from UStVA and EÜR until reviewed
    needsReview: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // reason for a 0 % rate (zeroRateReasons key, "supply_abroad" or "not_taxable")
    vatReason: DataTypes.STRING(32),
    createdBy: DataTypes.INTEGER,
  },
  { indexes: [{ fields: ["companyId", "docDate"] }, { fields: ["companyId", "paymentDate"] }] }
);
Booking.addHook("beforeDestroy", () => {
  throw new Error("Bookings cannot be deleted (GoBD). Use a reversal (Storno).");
});
Booking.addHook("beforeUpdate", (b) => {
  if (b.previous("lockedAt")) {
    const changed = (b.changed() || []).filter((f) => !["status", "reversedByBookingId", "updatedAt"].includes(f));
    if (changed.length) throw new Error("Locked bookings are immutable (GoBD)");
  }
});

// Private withdrawals/deposits, partner capital movements and shareholder loans. Never part of
// the profit. Like bookings: no edits, no deletion; corrections by reversal (negated amount).
export const OwnerTransaction = sequelize.define(
  "OwnerTransaction",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    mode: { type: DataTypes.STRING(24), allowNull: false }, // private | partner_capital | shareholder_loan
    kind: { type: DataTypes.STRING(24), allowNull: false }, // see ownerAccountKinds
    partner: DataTypes.STRING(200),
    date: { type: DataTypes.DATEONLY, allowNull: false },
    amountCents: cents("amountCents"), // positive; negative only for reversals
    description: DataTypes.STRING(500),
    status: { type: DataTypes.ENUM("active", "reversed", "reversal"), allowNull: false, defaultValue: "active" },
    reversesId: DataTypes.INTEGER,
    reversedById: DataTypes.INTEGER,
    lockedAt: DataTypes.DATE,
    createdBy: DataTypes.INTEGER,
  },
  { indexes: [{ fields: ["companyId", "date"] }] }
);
OwnerTransaction.addHook("beforeDestroy", () => {
  throw new Error("Owner transactions cannot be deleted (GoBD). Use a reversal.");
});
OwnerTransaction.addHook("beforeUpdate", (o) => {
  const changed = (o.changed() || []).filter((f) => !["status", "reversedById", "lockedAt", "updatedAt"].includes(f));
  if (changed.length) throw new Error("Owner transactions are immutable (GoBD). Use a reversal.");
});

export const Upload = sequelize.define(
  "Upload",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    storageKey: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    kind: { type: DataTypes.STRING(16), allowNull: false, defaultValue: "receipt" },
    mime: { type: DataTypes.STRING(64), allowNull: false },
    size: { type: DataTypes.INTEGER, allowNull: false },
    sha256: { type: DataTypes.STRING(64), allowNull: false },
    originalName: DataTypes.STRING(255),
    createdBy: DataTypes.INTEGER,
  },
  { indexes: [{ fields: ["companyId"] }] }
);
Upload.addHook("beforeDestroy", (u) => {
  if (u.kind !== "logo") throw new Error("Receipts cannot be deleted during the retention period (GoBD)");
});

export const AuditLog = sequelize.define(
  "AuditLog",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: true },
    userId: DataTypes.INTEGER,
    userEmail: DataTypes.STRING(320),
    entity: { type: DataTypes.STRING(32), allowNull: false },
    entityId: DataTypes.STRING(64),
    action: { type: DataTypes.STRING(32), allowNull: false },
    changes: json("changes", null),
    prevHash: DataTypes.STRING(64),
    hash: { type: DataTypes.STRING(64), allowNull: false },
  },
  { updatedAt: false, indexes: [{ fields: ["companyId", "id"] }] }
);
AuditLog.addHook("beforeUpdate", () => { throw new Error("Audit log is append-only"); });
AuditLog.addHook("beforeDestroy", () => { throw new Error("Audit log is append-only"); });
AuditLog.addHook("beforeBulkUpdate", () => { throw new Error("Audit log is append-only"); });
AuditLog.addHook("beforeBulkDestroy", () => { throw new Error("Audit log is append-only"); });

export const NumberSequence = sequelize.define(
  "NumberSequence",
  {
    companyId: { type: DataTypes.INTEGER, allowNull: false },
    kind: { type: DataTypes.STRING(16), allowNull: false },
    year: { type: DataTypes.INTEGER, allowNull: false },
    last: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { indexes: [{ unique: true, fields: ["companyId", "kind", "year"] }] }
);

export const AppMeta = sequelize.define(
  "AppMeta",
  {
    key: { type: DataTypes.STRING(64), primaryKey: true },
    value: DataTypes.TEXT,
  },
  { tableName: "AppMeta" }
);

// Messages from the public contact form. No IP address is stored (data minimisation).
export const ContactMessage = sequelize.define(
  "ContactMessage",
  {
    name: { type: DataTypes.STRING(100), allowNull: false },
    email: { type: DataTypes.STRING(200), allowNull: false },
    subject: DataTypes.STRING(150),
    message: { type: DataTypes.TEXT, allowNull: false },
    language: DataTypes.STRING(5),
    emailed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: "ContactMessages" }
);

// Associations
Membership.belongsTo(User, { foreignKey: "userId" });
Membership.belongsTo(Company, { foreignKey: "companyId" });
Company.hasMany(Membership, { foreignKey: "companyId" });
User.hasMany(Membership, { foreignKey: "userId" });
SalesInvoice.hasMany(SalesInvoiceLine, { foreignKey: "invoiceId", as: "lines" });
SalesInvoiceLine.belongsTo(SalesInvoice, { foreignKey: "invoiceId" });
SalesInvoice.belongsTo(Customer, { foreignKey: "customerId" });
Booking.belongsTo(Upload, { foreignKey: "uploadId" });
Booking.belongsTo(SalesInvoice, { foreignKey: "salesInvoiceId", constraints: false });

export { sequelize };
