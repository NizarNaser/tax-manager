// Round 2 acceptance tests (fixes after retest), against a real MySQL database.
// Uses its own database and upload folder, so it does not depend on api.integration.test.js.
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import mysql from "mysql2/promise";
import sharp from "sharp";
import fs from "fs";
import path from "path";

process.env.DB_NAME = `${process.env.DB_NAME}_r2`;
process.env.UPLOADS_DIR = `${process.env.UPLOADS_DIR}-r2`;

let session = null;
vi.mock("next-auth", () => ({ getServerSession: vi.fn(async () => session) }));
const as = (email) => { session = email ? { user: { email, name: email.split("@")[0] } } : null; };

const R = {};
async function call(handler, { method = "GET", url = "/x", body, form, company, params = {}, headers = {} } = {}) {
  const h = { origin: "http://localhost:3000", ...headers };
  if (company) h.cookie = `tm_company=${company}`;
  let b;
  if (body !== undefined) { h["content-type"] = "application/json"; b = JSON.stringify(body); }
  if (form) b = form;
  const res = await handler(new Request(`http://localhost:3000${url}`, { method, headers: h, body: b }), { params: Promise.resolve(params) });
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}

const today = new Date().toISOString().slice(0, 10);
const monthOf = (d) => {
  const [y, m] = d.split("-").map(Number);
  return `from=${y}-${String(m).padStart(2, "0")}-01&to=${new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10)}`;
};
const report = (company, from) => call(R.reports.GET, { url: `/api/reports?${monthOf(from)}`, company });

const gmbh = {
  legalName: "Alpha", legalForm: "gmbh", country: "DE", currency: "EUR", taxMode: "regel_soll",
  street: "Hauptstr. 1", zip: "10115", city: "Berlin", taxNumber: "27/123/45678", vatId: "DE123456789",
  email: "info@alpha.example", iban: "DE89370400440532013000",
  registerCourt: "Amtsgericht Berlin-Charlottenburg", registerNumber: "HRB 123456", registeredSeat: "Berlin", managingDirectors: ["Anna Alpha"],
};
const sole = {
  legalName: "Ida Ist", legalForm: "einzelunternehmen", country: "DE", currency: "EUR", taxMode: "regel_ist",
  street: "Weg 2", zip: "50667", city: "Köln", taxNumber: "21/815/08150", vatId: "DE811111111", ownerName: "Ida Ist",
};
const ku = { ...sole, legalName: "Klara Klein", taxMode: "kleinunternehmer", vatId: undefined, ownerName: "Klara Klein" };
const customer = { name: "Kunde AG", street: "Allee 5", zip: "80331", city: "München", country: "DE", type: "B2B", vatId: "DE987654321", email: "rechnung@kunde.example" };
const draft = (customerId, extra = {}) => ({
  customerId, issueDate: "2026-06-01", serviceDateFrom: "2026-05-31", language: "de", paymentTermDays: 14,
  lines: [{ description: "Beratung", quantity: "2", unit: "Std.", unitPrice: "100", vatRate: 19 }], ...extra,
});

const LEGACY_OK = "invoices/11111111-1111-4111-8111-111111111111.png";
const LEGACY_MISSING = "invoices/22222222-2222-4222-8222-222222222222.png";
const LEGACY_ORPHAN = "invoices/33333333-3333-4333-8333-333333333333.jpg";
const keyParams = (key) => ({ path: key.split("/") });

let companyA, companyI, customerA, customerI, oldCompany;

async function newInvoice(company, customerId, extra) {
  const d = await call(R.invoices.POST, { method: "POST", body: draft(customerId, extra), company });
  expect(d.status).toBe(201);
  const i = await call(R.issue.POST, { method: "POST", params: { id: d.data.id }, body: {}, company });
  expect(i.status, JSON.stringify(i.data)).toBe(200);
  return { id: d.data.id, number: i.data.number };
}
async function paidInvoice(company, customerId, paidAt) {
  const inv = await newInvoice(company, customerId);
  expect((await call(R.pay.POST, { method: "POST", params: { id: inv.id }, body: { paidAt }, company })).status).toBe(200);
  return inv;
}
const bookingsOf = async (company) => (await call(R.bookings.GET, { company })).data;

beforeAll(async () => {
  const cfg = { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD };
  const conn = await mysql.createConnection(cfg);
  await conn.query(`DROP DATABASE IF EXISTS \`${process.env.DB_NAME}\``);
  await conn.query(`CREATE DATABASE \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${process.env.DB_NAME}\``);
  for (const stmt of fs.readFileSync("database/legacy_schema_v1.sql", "utf8").replace(/--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) {
    await conn.query(stmt);
  }
  await conn.query("INSERT INTO Settings (userId, companyName, vatRate, corporateTaxRate, country, currency, createdAt, updatedAt) VALUES ('old@test.de', 'Altfirma', 19, 15, 'Deutschland', 'EUR', NOW(), NOW())");
  await conn.query(
    "INSERT INTO Invoices (userId, type, title, amount, date, imageUrl, createdAt, updatedAt) VALUES (?, 'income', 'Alt Einnahme', 119, '2026-03-10', ?, NOW(), NOW()), (?, 'expense', 'Alt Ausgabe', -50, '2026-03-11', ?, NOW(), NOW())",
    ["old@test.de", `/api/uploads/${LEGACY_OK}`, "old@test.de", `/api/uploads/${LEGACY_MISSING}`],
  );
  await conn.end();

  // v1 files: one referenced and readable, one referenced but missing, one orphan
  const root = process.env.UPLOADS_DIR;
  fs.rmSync(root, { recursive: true, force: true });
  fs.mkdirSync(path.join(root, "invoices"), { recursive: true });
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#f00" } }).png().toBuffer();
  fs.writeFileSync(path.join(root, LEGACY_OK), png);
  fs.writeFileSync(path.join(root, LEGACY_ORPHAN), png);

  Object.assign(R, {
    me: await import("../app/api/me/route.js"),
    companies: await import("../app/api/companies/route.js"),
    select: await import("../app/api/companies/select/route.js"),
    company: await import("../app/api/company/route.js"),
    archive: await import("../app/api/company/archive/route.js"),
    logo: await import("../app/api/company/logo/route.js"),
    members: await import("../app/api/company/members/route.js"),
    customers: await import("../app/api/customers/route.js"),
    customer: await import("../app/api/customers/[id]/route.js"),
    bookings: await import("../app/api/bookings/route.js"),
    booking: await import("../app/api/bookings/[id]/route.js"),
    reverse: await import("../app/api/bookings/[id]/reverse/route.js"),
    lock: await import("../app/api/bookings/lock/route.js"),
    review: await import("../app/api/bookings/review/route.js"),
    uploads: await import("../app/api/uploads/route.js"),
    file: await import("../app/api/uploads/[...path]/route.js"),
    invoices: await import("../app/api/invoices/route.js"),
    invoice: await import("../app/api/invoices/[id]/route.js"),
    issue: await import("../app/api/invoices/[id]/issue/route.js"),
    pay: await import("../app/api/invoices/[id]/pay/route.js"),
    cancel: await import("../app/api/invoices/[id]/cancel/route.js"),
    refund: await import("../app/api/invoices/[id]/refund/route.js"),
    xr: await import("../app/api/invoices/[id]/xrechnung/route.js"),
    reports: await import("../app/api/reports/route.js"),
    dashboard: await import("../app/api/dashboard/route.js"),
    gobd: await import("../app/api/export/gobd/route.js"),
    datev: await import("../app/api/export/datev/route.js"),
    categories: await import("../app/api/v1/categories/route.js"),
    owner: await import("../app/api/v1/owner-transactions/route.js"),
    suppliers: await import("../app/api/v1/suppliers/route.js"),
    supplier: await import("../app/api/v1/suppliers/[id]/route.js"),
    ownerReverse: await import("../app/api/v1/owner-transactions/[id]/reverse/route.js"),
    audit: await import("../app/api/audit/route.js"),
    models: await import("../models/index.js"),
    uploadsLib: await import("../lib/uploads.js"),
  });
});

afterAll(async () => {
  const { sequelize } = R.models || {};
  if (sequelize) await sequelize.close();
});

describe("1. legacy upload files are migrated and never public", () => {
  it("moves referenced files into the company store and deletes all v1 files", async () => {
    as("old@test.de");
    const me = await call(R.me.GET);
    expect(me.status).toBe(200);
    oldCompany = me.data.companies[0].id;
    const ups = await R.models.Upload.findAll({ where: { companyId: oldCompany } });
    expect(ups).toHaveLength(2);
    const moved = ups.find((u) => R.uploadsLib.isCurrentStorageKey(u.storageKey));
    expect(moved.storageKey).toMatch(new RegExp(`^${oldCompany}/receipt/[0-9a-f-]{36}\\.png$`));
    expect(moved.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(fs.existsSync(path.join(process.env.UPLOADS_DIR, moved.storageKey))).toBe(true);
    expect(ups.find((u) => u !== moved).storageKey).toMatch(/^unavailable\/\d+$/);
    expect(fs.existsSync(path.join(process.env.UPLOADS_DIR, "invoices"))).toBe(false);
    const audit = await R.models.AuditLog.count({ where: { companyId: oldCompany, action: "migrate_legacy_file" } });
    expect(audit).toBe(2);
    R.movedKey = moved.storageKey;
  });
  it("old paths answer 401 without login and 404 with login", async () => {
    for (const key of [LEGACY_OK, LEGACY_MISSING, LEGACY_ORPHAN, "invoices/../.env", "unavailable/1"]) {
      as(null);
      expect((await call(R.file.GET, { params: keyParams(key) })).status).toBe(401);
      as("old@test.de");
      expect((await call(R.file.GET, { params: keyParams(key) })).status).toBe(404);
    }
  });
  it("the migrated file is served to its company only", async () => {
    as("old@test.de");
    const own = await call(R.file.GET, { params: keyParams(R.movedKey) });
    expect(own.status).toBe(200);
    expect(own.headers.get("content-type")).toBe("image/png");
    as("stranger@test.de");
    await call(R.companies.POST, { method: "POST", body: { ...ku, legalName: "Fremd" } });
    expect((await call(R.file.GET, { params: keyParams(R.movedKey) })).status).toBe(404);
    // a key with a foreign company prefix is refused even if the record exists
    const forged = R.movedKey.replace(/^\d+\//, "999/");
    as("old@test.de");
    expect((await call(R.file.GET, { params: keyParams(forged) })).status).toBe(404);
  });
});

describe("3. bookings without VAT rate (needs_review)", () => {
  it("legacy bookings are flagged and never classified automatically", async () => {
    as("old@test.de");
    // complete onboarding as Einzelunternehmen with Ist taxation
    expect((await call(R.company.PUT, { method: "PUT", body: { ...sole, legalName: "Altfirma" }, company: oldCompany })).status).toBe(200);
    const list = await call(R.bookings.GET, { url: "/api/bookings?status=needs_review", company: oldCompany });
    expect(list.data).toHaveLength(2);
    expect(list.data.every((b) => b.needsReview && b.vatRate === null)).toBe(true);
    R.list = list.data;
    const dash = await call(R.dashboard.GET, { company: oldCompany });
    expect(dash.data.counts.needsReview).toBe(2);
  });
  it("UStVA excludes them (no Kz 45 guess), EÜR is marked incomplete with the count", async () => {
    as("old@test.de");
    const r = await report(oldCompany, "2026-03-01");
    expect(r.status).toBe(200);
    expect(r.data.euer.incomplete).toBe(true);
    expect(r.data.euer.needsReview).toEqual({ count: 2, grossCents: 11900 - 5000 });
    expect(r.data.euer.totalIncome).toBe(0);
    expect(r.data.euer.totalExpense).toBe(0);
    expect(r.data.ustva.incomplete).toBe(true);
    expect(r.data.ustva.needsReview.count).toBe(2);
    expect(r.data.ustva.kz[81] || 0).toBe(0);
    expect(r.data.ustva.kz[45] || 0).toBe(0);
    expect(r.data.ustva.kz[48] || 0).toBe(0);
  });
  it("exports are blocked until 'export with incomplete data' is confirmed, then carry a notice", async () => {
    as("old@test.de");
    const g = await call(R.gobd.GET, { url: "/api/export/gobd?table=bookings", company: oldCompany });
    expect(g.status).toBe(409);
    expect(g.data).toMatchObject({ error: "needs_review_open", details: { count: 2 } });
    const gOk = await call(R.gobd.GET, { url: "/api/export/gobd?table=bookings&confirmIncomplete=1", company: oldCompany });
    expect(gOk.status).toBe(200);
    expect(gOk.data).toContain("UNVOLLSTÄNDIG");
    expect(gOk.headers.get("content-disposition")).toContain("_UNVOLLSTAENDIG");
    // other tables are not affected
    expect((await call(R.gobd.GET, { url: "/api/export/gobd?table=customers", company: oldCompany })).status).toBe(200);
    const q = "from=2026-03-01&to=2026-03-31";
    expect((await call(R.datev.GET, { url: `/api/export/datev?${q}`, company: oldCompany })).status).toBe(409);
    const d = await call(R.datev.GET, { url: `/api/export/datev?${q}&confirmIncomplete=1`, company: oldCompany });
    expect(d.status).toBe(200);
    expect(d.data).toContain("UNVOLLSTAENDIG");
    expect(d.data).not.toContain("Alt Einnahme"); // unclassified rows are not exported as if they were classified
    // another period without such bookings is not blocked
    expect((await call(R.datev.GET, { url: "/api/export/datev?from=2026-04-01&to=2026-04-30", company: oldCompany })).status).toBe(200);
  });
  it("bulk review sets the user's choice; 0 % needs an explicit reason", async () => {
    as("old@test.de");
    const [income, expense] = ["income", "expense"].map((t) => R.list.find((b) => b.type === t));
    expect((await call(R.review.POST, { method: "POST", body: { ids: [income.id], vatRate: 0 }, company: oldCompany })).status).toBe(400);
    expect((await call(R.review.POST, { method: "POST", body: { ids: [income.id], vatRate: 16 }, company: oldCompany })).status).toBe(400);
    const r1 = await call(R.review.POST, { method: "POST", body: { ids: [income.id], vatRate: 19 }, company: oldCompany });
    expect(r1).toMatchObject({ status: 200, data: { updated: 1 } });
    const r2 = await call(R.review.POST, { method: "POST", body: { ids: [expense.id], vatRate: 0, vatReason: "not_taxable" }, company: oldCompany });
    expect(r2.status).toBe(200);
    // already reviewed bookings cannot be "reviewed" again through this endpoint
    expect((await call(R.review.POST, { method: "POST", body: { ids: [income.id], vatRate: 7 }, company: oldCompany })).status).toBe(404);
    const after = await bookingsOf(oldCompany);
    expect(after.find((b) => b.id === income.id)).toMatchObject({ needsReview: false, vatRate: 19, netCents: 10000, vatCents: 1900 });
    // v1 stored expenses with a minus sign
    expect(after.find((b) => b.id === expense.id)).toMatchObject({ needsReview: false, vatRate: 0, vatReason: "not_taxable", grossCents: 5000 });
    const r = await report(oldCompany, "2026-03-01");
    expect(r.data.euer.incomplete).toBe(false);
    expect(r.data.ustva.incomplete).toBe(false);
    expect(r.data.ustva.kz[81]).toBe(10000);
    expect(r.data.euer.totalExpense).toBe(5000);
    expect((await call(R.gobd.GET, { url: "/api/export/gobd?table=bookings", company: oldCompany })).status).toBe(200);
    expect(await R.models.AuditLog.count({ where: { companyId: oldCompany, action: "review_vat" } })).toBe(2);
  });
  it("new income at 0 % requires a reason; tax-exempt goes to Kz 48, not 45", async () => {
    as("old@test.de");
    const base = { type: "income", category: "revenue", title: "Miete Stellplatz", docDate: "2026-04-03", paymentDate: "2026-04-03", amount: "100", vatRate: 0 };
    const no = await call(R.bookings.POST, { method: "POST", body: base, company: oldCompany });
    expect(no.status).toBe(400);
    expect(JSON.stringify(no.data)).toContain("zero_rate_reason_required");
    expect((await call(R.bookings.POST, { method: "POST", body: { ...base, vatReason: "tax_exempt_4" }, company: oldCompany })).status).toBe(201);
    const r = await report(oldCompany, "2026-04-01");
    expect(r.data.ustva.kz[48]).toBe(10000);
    expect(r.data.ustva.kz[45] || 0).toBe(0);
  });
});

describe("2. cancelling a paid invoice asks whether the money was refunded", () => {
  it("setup: GmbH with Soll taxation and sole trader with Ist taxation", async () => {
    as("a@test.de");
    const a = await call(R.companies.POST, { method: "POST", body: gmbh });
    expect(a.status).toBe(201);
    companyA = a.data.id;
    customerA = (await call(R.customers.POST, { method: "POST", body: customer, company: companyA })).data.id;
    as("i@test.de");
    const i = await call(R.companies.POST, { method: "POST", body: sole });
    expect(i.status).toBe(201);
    companyI = i.data.id;
    customerI = (await call(R.customers.POST, { method: "POST", body: customer, company: companyI })).data.id;
  });
  it("a paid invoice cannot be cancelled without the refund decision", async () => {
    as("a@test.de");
    const inv = await paidInvoice(companyA, customerA, "2026-06-10");
    const r = await call(R.cancel.POST, { method: "POST", params: { id: inv.id }, body: { reason: "Reklamation" }, company: companyA });
    expect(r.status).toBe(422);
    expect(r.data.error).toBe("refund_decision_required");
    R.soll1 = inv;
  });
  it("refunded: reversal booking at the refund date, credit note in its issue period (Soll)", async () => {
    as("a@test.de");
    const bad = await call(R.cancel.POST, { method: "POST", params: { id: R.soll1.id }, body: { refunded: true, refundDate: "2026-06-01" }, company: companyA });
    expect(bad.status).toBe(400); // before the payment
    const r = await call(R.cancel.POST, { method: "POST", params: { id: R.soll1.id }, body: { reason: "Reklamation", refunded: true, refundDate: "2026-07-05" }, company: companyA });
    expect(r.status).toBe(201);
    expect(r.data.refundStatus).toBe("refunded");
    const credit = await call(R.invoice.GET, { params: { id: r.data.creditNoteId }, company: companyA });
    expect(credit.data).toMatchObject({ kind: "credit_note", status: "paid", refundStatus: "refunded", refundedAt: "2026-07-05", grossCents: -23800 });
    const list = await bookingsOf(companyA);
    const orig = list.find((b) => b.salesInvoiceId === R.soll1.id);
    const rev = list.find((b) => b.salesInvoiceId === r.data.creditNoteId);
    expect(orig.status).toBe("reversed");
    expect(rev).toMatchObject({ status: "reversal", grossCents: -23800, netCents: -20000, paymentDate: "2026-07-05", reversesBookingId: orig.id, invoiceNumber: r.data.number });
    // EÜR (cash principle): income in June stays, the refund reduces July
    expect((await report(companyA, "2026-06-01")).data.euer.income.taxable_net).toBe(20000);
    expect((await report(companyA, "2026-07-01")).data.euer.income.taxable_net).toBe(-20000);
    // UStVA Soll: service month May, correction in the month of the credit note
    expect((await report(companyA, "2026-05-01")).data.ustva.kz[81]).toBe(20000);
    expect((await report(companyA, "2026-07-01")).data.ustva.kz[81] || 0).toBe(0);
    expect((await report(companyA, today)).data.ustva.kz[81]).toBe(-20000);
  });
  it("not refunded: credit note is 'refund open', shown on the dashboard, refund recorded later", async () => {
    as("a@test.de");
    const inv = await paidInvoice(companyA, customerA, "2026-06-12");
    const r = await call(R.cancel.POST, { method: "POST", params: { id: inv.id }, body: { refunded: false }, company: companyA });
    expect(r.status).toBe(201);
    expect(r.data.refundStatus).toBe("open");
    const creditId = r.data.creditNoteId;
    let dash = await call(R.dashboard.GET, { company: companyA });
    expect(dash.data.openRefunds.map((x) => x.id)).toContain(creditId);
    // no reversal yet: the income is still booked
    const before = await bookingsOf(companyA);
    expect(before.find((b) => b.salesInvoiceId === inv.id).status).toBe("active");
    expect(before.find((b) => b.salesInvoiceId === creditId)).toBeUndefined();
    // a credit note is not "paid" through the normal payment action
    const pay = await call(R.pay.POST, { method: "POST", params: { id: creditId }, body: { paidAt: "2026-08-01" }, company: companyA });
    expect(pay).toMatchObject({ status: 409, data: { error: "use_record_refund" } });
    expect((await call(R.refund.POST, { method: "POST", params: { id: creditId }, body: { refundDate: "2099-01-01" }, company: companyA })).status).toBe(400);
    const ok = await call(R.refund.POST, { method: "POST", params: { id: creditId }, body: { refundDate: "2026-08-03" }, company: companyA });
    expect(ok.status).toBe(200);
    expect(ok.data).toMatchObject({ status: "paid", refundStatus: "refunded", refundedAt: "2026-08-03" });
    expect((await call(R.refund.POST, { method: "POST", params: { id: creditId }, body: { refundDate: "2026-08-03" }, company: companyA })).data.error).toBe("no_open_refund");
    dash = await call(R.dashboard.GET, { company: companyA });
    expect(dash.data.openRefunds.map((x) => x.id)).not.toContain(creditId);
    expect((await report(companyA, "2026-08-01")).data.euer.income.taxable_net).toBe(-20000);
    // the invoice itself (not the credit note) cannot get a refund
    expect((await call(R.refund.POST, { method: "POST", params: { id: inv.id }, body: { refundDate: "2026-08-03" }, company: companyA })).status).toBe(409);
  });
  it("an unpaid invoice is cancelled as before, without a refund question", async () => {
    as("a@test.de");
    const inv = await newInvoice(companyA, customerA);
    const r = await call(R.cancel.POST, { method: "POST", params: { id: inv.id }, body: {}, company: companyA });
    expect(r.status).toBe(201);
    expect(r.data.refundStatus).toBe(null);
  });
  it("Ist taxation: VAT follows the payment and the refund date", async () => {
    as("i@test.de");
    const inv = await paidInvoice(companyI, customerI, "2026-06-10");
    const r = await call(R.cancel.POST, { method: "POST", params: { id: inv.id }, body: { refunded: true, refundDate: "2026-07-05" }, company: companyI });
    expect(r.status).toBe(201);
    expect((await report(companyI, "2026-06-01")).data.ustva.kz[81]).toBe(20000);
    expect((await report(companyI, "2026-07-01")).data.ustva.kz[81]).toBe(-20000);
    expect((await report(companyI, today)).data.ustva.kz[81] || 0).toBe(0);
    expect((await report(companyI, "2026-06-01")).data.euer.income.taxable_net).toBe(20000);
    expect((await report(companyI, "2026-07-01")).data.euer.income.taxable_net).toBe(-20000);
  });
});

describe("5. double counting of invoice payments", () => {
  const income = { type: "income", category: "revenue", title: "Zahlung Kunde", docDate: "2026-06-20", paymentDate: "2026-06-20", amount: "238,00", vatRate: 19 };
  it("warns when a manual income matches an issued invoice and offers to link it", async () => {
    as("a@test.de");
    const inv = await newInvoice(companyA, customerA);
    R.dupInv = inv;
    const r = await call(R.bookings.POST, { method: "POST", body: income, company: companyA });
    expect(r.status).toBe(409);
    expect(r.data.error).toBe("possible_invoice_duplicate");
    expect(r.data.details.invoices.map((x) => x.id)).toContain(inv.id);
    // same counterparty name matches even outside ±30 days
    const far = await call(R.bookings.POST, { method: "POST", body: { ...income, docDate: "2026-10-01", paymentDate: "2026-10-01", counterparty: "kunde ag" }, company: companyA });
    expect(far.data.error).toBe("possible_invoice_duplicate");
    // amount differing by more than 0.01 is no match
    const other = await call(R.bookings.POST, { method: "POST", body: { ...income, amount: "238,02" }, company: companyA });
    expect(other.status).toBe(201);
    // link: record the payment on the invoice instead of a manual booking
    expect((await call(R.pay.POST, { method: "POST", params: { id: inv.id }, body: { paidAt: "2026-06-20" }, company: companyA })).status).toBe(200);
  });
  it("detects duplicate bookings by amount, document date and title", async () => {
    as("a@test.de");
    const exp = { type: "expense", category: "office", title: "Toner", docDate: "2026-06-21", paymentDate: "2026-06-21", amount: "59,50", vatRate: 19 };
    expect((await call(R.bookings.POST, { method: "POST", body: exp, company: companyA })).status).toBe(201);
    const dup = await call(R.bookings.POST, { method: "POST", body: { ...exp, title: " toner " }, company: companyA });
    expect(dup).toMatchObject({ status: 409, data: { error: "possible_duplicate_booking" } });
    expect((await call(R.bookings.POST, { method: "POST", body: { ...exp, confirmDuplicate: true }, company: companyA })).status).toBe(201);
    expect((await call(R.bookings.POST, { method: "POST", body: { ...exp, docDate: "2026-06-22" }, company: companyA })).status).toBe(201);
  });
  it("linked bookings show the invoice number and are edited through the invoice only", async () => {
    as("a@test.de");
    const linked = (await bookingsOf(companyA)).find((b) => b.salesInvoiceId === R.dupInv.id);
    expect(linked.invoiceNumber).toBe(R.dupInv.number);
    const put = await call(R.booking.PUT, { method: "PUT", params: { id: linked.id }, body: { ...income, paymentDate: "2026-06-25" }, company: companyA });
    expect(put).toMatchObject({ status: 409, data: { error: "booking_linked_to_invoice" } });
    const ch = await call(R.pay.PUT, { method: "PUT", params: { id: R.dupInv.id }, body: { paidAt: "2026-06-25" }, company: companyA });
    expect(ch.status).toBe(200);
    expect((await bookingsOf(companyA)).find((b) => b.id === linked.id).paymentDate).toBe("2026-06-25");
    expect((await call(R.invoice.GET, { params: { id: R.dupInv.id }, company: companyA })).data.paidAt).toBe("2026-06-25");
  });
});

describe("6. smaller fixes", () => {
  it("tax mode / legal form cannot change after the first issued invoice without a start date", async () => {
    as("a@test.de");
    // other fields can still be changed
    expect((await call(R.company.PUT, { method: "PUT", body: { ...gmbh, city: "Potsdam" }, company: companyA })).status).toBe(200);
    const mayBefore = (await report(companyA, "2026-05-01")).data.ustva.kz[81];
    const r = await call(R.company.PUT, { method: "PUT", body: { ...gmbh, taxMode: "regel_ist" }, company: companyA });
    expect(r.status).toBe(409);
    expect(r.data).toMatchObject({ error: "profile_change_requires_date", details: { lastIssueDate: today } });
    expect((await call(R.company.PUT, { method: "PUT", body: { ...gmbh, legalForm: "ug" }, company: companyA })).status).toBe(409);
    expect((await call(R.company.PUT, { method: "PUT", body: { ...gmbh, taxMode: "regel_ist", profileChangeFrom: "2026-01-01" }, company: companyA })).status).toBe(422);
    const ok = await call(R.company.PUT, { method: "PUT", body: { ...gmbh, taxMode: "regel_ist", profileChangeFrom: today }, company: companyA });
    expect(ok.status).toBe(200);
    expect((await call(R.company.GET, { company: companyA })).data.taxMode).toBe("regel_ist");
    // earlier periods are still evaluated with the profile that applied then (Soll)
    expect((await report(companyA, "2026-05-01")).data.ustva.kz[81]).toBe(mayBefore);
  });
  it("test company: banner flag, TEST- numbering, cannot become real once it has invoices", async () => {
    as("t@test.de");
    const c = await call(R.companies.POST, { method: "POST", body: { ...ku, legalName: "Spielwiese", isTest: true } });
    expect(c.status).toBe(201);
    const me = await call(R.me.GET);
    expect(me.data.companies.find((x) => x.id === c.data.id).isTest).toBe(true);
    const cust = (await call(R.customers.POST, { method: "POST", body: customer, company: c.data.id })).data.id;
    const inv = await newInvoice(c.data.id, cust, { lines: [{ description: "Probe", quantity: 1, unit: "Stk.", unitPrice: "10", vatRate: 0 }] });
    expect(inv.number).toBe("TEST-2026-0001");
    const r = await call(R.company.PUT, { method: "PUT", body: { ...ku, legalName: "Spielwiese", isTest: false }, company: c.data.id });
    expect(r).toMatchObject({ status: 409, data: { error: "test_company_has_invoices" } });
    // regular companies keep plain numbers
    expect(R.dupInv.number).toMatch(/^2026-\d{4}$/);
    R.testCompany = c.data.id;
  });
  it("only companies without issued invoices can be archived; archived companies are read-only", async () => {
    as("t@test.de");
    expect((await call(R.archive.POST, { method: "POST", body: { archive: true }, company: R.testCompany })).data.error).toBe("company_has_issued_invoices");
    const c = await call(R.companies.POST, { method: "POST", body: { ...ku, legalName: "Leer" } });
    const id = c.data.id;
    await call(R.members.POST, { method: "POST", body: { email: "viewer@test.de", role: "viewer" }, company: id });
    as("viewer@test.de");
    expect((await call(R.archive.POST, { method: "POST", body: { archive: true }, company: id })).status).toBe(403);
    as("t@test.de");
    expect((await call(R.archive.POST, { method: "POST", body: { archive: true }, company: id })).data).toMatchObject({ archived: true });
    const exp = { type: "expense", category: "office", title: "Stift", docDate: "2026-06-01", paymentDate: "2026-06-01", amount: "2", vatRate: 0 };
    expect((await call(R.bookings.POST, { method: "POST", body: exp, company: id })).data.error).toBe("company_archived");
    expect((await call(R.company.PUT, { method: "PUT", body: { ...ku, legalName: "Leer" }, company: id })).data.error).toBe("company_archived");
    expect((await call(R.bookings.GET, { company: id })).status).toBe(200);
    expect((await call(R.me.GET)).data.companies.find((x) => x.id === id).archived).toBe(true);
    expect((await call(R.archive.POST, { method: "POST", body: { archive: false }, company: id })).data).toMatchObject({ archived: false });
    expect((await call(R.bookings.POST, { method: "POST", body: exp, company: id })).status).toBe(201);
  });
  it("Kleinunternehmer print labels contain no 'net'", async () => {
    const { docT } = await import("../lib/docI18n.js");
    for (const lang of ["de", "en", "fr", "ar", "uk", "ru"]) {
      const t = docT(lang);
      for (const k of ["unit_price_ku", "line_total_ku"]) expect(t(k)).not.toMatch(/net|HT|صافي|нетто/i);
      expect(t("unit_price")).not.toBe(t("unit_price_ku"));
    }
    const page = fs.readFileSync("app/print/invoice/[id]/page.jsx", "utf8");
    expect(page).toContain('t(ku ? "unit_price_ku" : "unit_price")');
    expect(page).toContain('{!ku && <Line label={t("net_total")}');
  });
});

describe("stage 1.1: feature matrix in the API", () => {
  it("reports carry the rules version and the matrix; unavailable modules answer 403", async () => {
    as("a@test.de");
    const r = await report(companyA, "2026-06-01");
    expect(r.data.rules).toMatchObject({ version: "DE-2026.1", validForYear: 2026 });
    expect(r.data.features).toMatchObject({ ledger: "mandatory", euer: false, owner_accounts: "shareholder_loan" });
    expect((await call(R.company.GET, { company: companyA })).data.profile.features.corporate_tax_info).toBe(true);
    as("sa@test.de");
    const c = await call(R.companies.POST, { method: "POST", body: { legalName: "Gamma", legalForm: "other", country: "SA", currency: "SAR", taxMode: "none" } });
    const d = await call(R.datev.GET, { url: "/api/export/datev?from=2026-01-01&to=2026-01-31", company: c.data.id });
    expect(d).toMatchObject({ status: 403, data: { error: "feature_not_available_for_profile", details: { feature: "datev" } } });
  });
});

describe("stage 1.2: categories", () => {
  it("owners add own categories that inherit the mapping and can be archived", async () => {
    as("i@test.de");
    const list = await call(R.categories.GET, { company: companyI });
    expect(list.status).toBe(200);
    expect(list.data.categories.find((c) => c.key === "shipping")).toMatchObject({ type: "expense", euerKz: "183", skr03: "4730", skr04: "6740" });
    expect((await call(R.categories.POST, { method: "POST", body: { type: "expense", label: "Etsy Gebühren", base: "nope" }, company: companyI })).status).toBe(400);
    expect((await call(R.categories.POST, { method: "POST", body: { type: "expense", label: "Etsy", base: "marketplace_fees", skr03: "12" }, company: companyI })).status).toBe(400);
    const c = await call(R.categories.POST, { method: "POST", body: { type: "expense", label: "Etsy Gebühren", base: "marketplace_fees", skr03: "4761" }, company: companyI });
    expect(c.status).toBe(201);
    expect(c.data.key).toBe("c_1");
    expect((await call(R.categories.POST, { method: "POST", body: { type: "expense", label: "etsy gebühren", base: "other" }, company: companyI })).data.error).toBe("category_exists");
    const comp = await call(R.company.GET, { company: companyI });
    expect(comp.data.profile.categories.expense).toContain("c_1");
    expect(comp.data.profile.customCategories.c_1).toBe("Etsy Gebühren");

    const exp = { type: "expense", category: "c_1", title: "Etsy Abrechnung März", docDate: "2026-03-31", paymentDate: "2026-03-31", amount: "11,90", vatRate: 19 };
    const b = await call(R.bookings.POST, { method: "POST", body: exp, company: companyI });
    expect(b.status).toBe(201);
    const r = await report(companyI, "2026-03-01");
    expect(r.data.euer.expense.categories.c_1).toBe(1000);
    expect(r.data.euer.euerLines[183]).toBeGreaterThanOrEqual(1000);
    const d = await call(R.datev.GET, { url: "/api/export/datev?from=2026-03-01&to=2026-03-31", company: companyI });
    expect(d.data).toContain(";4761;");

    // archived: no new bookings, existing ones stay editable
    expect((await call(R.categories.PUT, { method: "PUT", body: { key: "c_1", archived: true }, company: companyI })).data.archived).toBe(true);
    expect((await call(R.bookings.POST, { method: "POST", body: { ...exp, title: "neu", docDate: "2026-04-01", paymentDate: "2026-04-01" }, company: companyI })).status).toBe(400);
    expect((await call(R.booking.PUT, { method: "PUT", params: { id: b.data.id }, body: { ...exp, title: "Etsy Abrechnung März (korr.)" }, company: companyI })).status).toBe(200);
    expect((await call(R.company.GET, { company: companyI })).data.profile.categories.expense).not.toContain("c_1");
    expect((await call(R.categories.PUT, { method: "PUT", body: { key: "c_9", archived: true }, company: companyI })).status).toBe(404);
  });
  it("only owners manage categories", async () => {
    as("i@test.de");
    await call(R.members.POST, { method: "POST", body: { email: "bk-i@test.de", role: "bookkeeper" }, company: companyI });
    as("bk-i@test.de");
    expect((await call(R.categories.GET, { company: companyI })).status).toBe(200);
    expect((await call(R.categories.POST, { method: "POST", body: { type: "expense", label: "X", base: "other" }, company: companyI })).status).toBe(403);
  });
});

describe("stage 1.3: owner accounts", () => {
  it("sole trader: private withdrawals/deposits are not part of the profit and can only be reversed", async () => {
    as("i@test.de");
    const before = (await report(companyI, "2026-03-01")).data.euer.profit;
    const w = await call(R.owner.POST, { method: "POST", body: { kind: "withdrawal", date: "2026-03-10", amount: "1.200,00", description: "Miete privat" }, company: companyI });
    expect(w.status).toBe(201);
    expect(w.data).toMatchObject({ mode: "private", kind: "withdrawal", amountCents: 120000, partner: null });
    expect((await call(R.owner.POST, { method: "POST", body: { kind: "deposit", date: "2026-03-12", amount: "500" }, company: companyI })).status).toBe(201);
    for (const bad of [{ kind: "loan_received", date: "2026-03-10", amount: "1" }, { kind: "deposit", date: "2026-03-10", amount: "-5" }, { kind: "deposit", date: "2026-03-10", amount: "0" }, { kind: "deposit", date: "2031-01-01", amount: "5" }]) {
      expect((await call(R.owner.POST, { method: "POST", body: bad, company: companyI })).status, JSON.stringify(bad)).toBe(400);
    }
    const r = await report(companyI, "2026-03-01");
    expect(r.data.euer.profit).toBe(before);
    expect(r.data.ownerAccounts).toMatchObject({ mode: "private", totals: { withdrawal: 120000, deposit: 50000 }, euerLines: { 122: 120000, 123: 50000 } });
    const list = await call(R.owner.GET, { url: "/api/v1/owner-transactions?from=2026-03-01&to=2026-03-31", company: companyI });
    expect(list.data.summary.partners[0].balanceCents).toBe(50000 - 120000);
    expect(list.data.transactions).toHaveLength(2);
    // reversal instead of edit/delete; the model refuses changes
    const rev = await call(R.ownerReverse.POST, { method: "POST", params: { id: w.data.id }, body: {}, company: companyI });
    expect(rev).toMatchObject({ status: 201, data: { status: "reversal", amountCents: -120000, reversesId: w.data.id } });
    expect((await call(R.ownerReverse.POST, { method: "POST", params: { id: w.data.id }, body: {}, company: companyI })).data.error).toBe("already_reversed");
    expect((await report(companyI, "2026-03-01")).data.ownerAccounts.totals.withdrawal).toBe(0);
    const row = await R.models.OwnerTransaction.findByPk(w.data.id);
    await expect(row.update({ amountCents: 1 })).rejects.toThrow(/immutable/);
    await expect(row.destroy()).rejects.toThrow();
    const gobd = await call(R.gobd.GET, { url: "/api/export/gobd?table=owner_transactions", company: companyI });
    expect(gobd.status).toBe(200);
    expect(gobd.data).toContain("Miete privat");
  });
  it("GmbH: shareholder loans with a name, no private withdrawals; viewer cannot write", async () => {
    as("a@test.de");
    expect((await call(R.owner.POST, { method: "POST", body: { kind: "withdrawal", date: "2026-03-10", amount: "100" }, company: companyA })).status).toBe(400);
    expect((await call(R.owner.POST, { method: "POST", body: { kind: "loan_received", date: "2026-03-10", amount: "100" }, company: companyA })).status).toBe(400);
    const l = await call(R.owner.POST, { method: "POST", body: { kind: "loan_received", partner: "Anna Alpha", date: "2026-03-10", amount: "20000" }, company: companyA });
    expect(l.data).toMatchObject({ mode: "shareholder_loan", partner: "Anna Alpha" });
    const r = await report(companyA, "2026-03-01");
    expect(r.data.ownerAccounts.partners).toEqual([{ partner: "Anna Alpha", inflowCents: 2000000, outflowCents: 0, balanceCents: 2000000 }]);
    expect(r.data.ownerAccounts.euerLines).toEqual({});
    await call(R.members.POST, { method: "POST", body: { email: "view-a@test.de", role: "viewer" }, company: companyA });
    as("view-a@test.de");
    expect((await call(R.owner.GET, { company: companyA })).status).toBe(200);
    expect((await call(R.owner.POST, { method: "POST", body: { kind: "loan_repaid", partner: "Anna Alpha", date: "2026-03-11", amount: "1" }, company: companyA })).status).toBe(403);
  });
  it("not available outside Germany (403)", async () => {
    as("sa@test.de");
    const me = await call(R.me.GET);
    const id = me.data.companies[0].id;
    expect((await call(R.owner.GET, { company: id })).data.error).toBe("feature_not_available_for_profile");
  });
});

describe("stage 1.4: suppliers", () => {
  const sup = { name: "Meta Platforms Ireland", street: "4 Grand Canal Sq", zip: "D02", city: "Dublin", country: "IE", vatId: "IE9692928F", taxTreatment: "reverse_charge", defaultCategory: "advertising", defaultVatRate: 0, iban: "DE89 3704 0044 0532 0130 00", bic: "COBADEFFXXX" };
  it("create, validate, edit and archive (never delete)", async () => {
    as("i@test.de");
    for (const bad of [{ ...sup, name: "" }, { ...sup, iban: "DE00123" }, { ...sup, bic: "XX" }, { ...sup, taxTreatment: "magic" }, { ...sup, defaultCategory: "revenue" }, { ...sup, defaultVatRate: 16 }, { ...sup, country: "ZZ" }]) {
      expect((await call(R.suppliers.POST, { method: "POST", body: bad, company: companyI })).status, JSON.stringify(bad).slice(0, 80)).toBe(400);
    }
    const s = await call(R.suppliers.POST, { method: "POST", body: sup, company: companyI });
    expect(s.status).toBe(201);
    expect(s.data).toMatchObject({ iban: "DE89370400440532013000", taxTreatment: "reverse_charge", defaultCategory: "advertising" });
    const u = await call(R.supplier.PUT, { method: "PUT", params: { id: s.data.id }, body: { ...sup, archived: true }, company: companyI });
    expect(u.data.archived).toBe(true);
    expect((await call(R.suppliers.GET, { company: companyI })).data.map((x) => x.id)).toContain(s.data.id);
    expect(R.supplier.DELETE).toBeUndefined();
    const g = await call(R.gobd.GET, { url: "/api/export/gobd?table=suppliers", company: companyI });
    expect(g.data).toContain("Meta Platforms Ireland");
    R.supplierI = s.data.id;
  });
  it("not available for e.V. (403); company-scoped", async () => {
    as("ev@test.de");
    const c = await call(R.companies.POST, { method: "POST", body: { ...ku, legalName: "Verein", legalForm: "ev", taxMode: "regel_soll" } });
    expect(c.status).toBe(201);
    expect((await call(R.suppliers.GET, { company: c.data.id })).data.error).toBe("feature_not_available_for_profile");
    as("a@test.de");
    expect((await call(R.supplier.GET, { params: { id: R.supplierI }, company: companyA })).status).toBe(404);
  });
});

describe("7. non-members get 403/404 on every company-scoped endpoint", () => {
  it("nothing of company A is readable or changeable by an outsider", async () => {
    as("a@test.de");
    const inv = R.dupInv.id;
    const bookingId = (await bookingsOf(companyA))[0].id;
    const upFd = async () => {
      const fd = new FormData();
      fd.append("file", new Blob([await sharp({ create: { width: 4, height: 4, channels: 3, background: "#0f0" } }).png().toBuffer()], { type: "image/png" }), "x.png");
      return fd;
    };
    const upKey = (await call(R.uploads.POST, { method: "POST", form: await upFd(), company: companyA })).data.url.replace("/api/uploads/", "");
    const counts = async () => Promise.all([R.models.Booking.count({ where: { companyId: companyA } }), R.models.SalesInvoice.count({ where: { companyId: companyA } }), R.models.Customer.count({ where: { companyId: companyA } }), R.models.Membership.count({ where: { companyId: companyA } }), R.models.OwnerTransaction.count({ where: { companyId: companyA } }), R.models.Supplier.count({ where: { companyId: companyA } })]);
    const before = await counts();

    const q = "from=2026-01-01&to=2026-12-31";
    const cases = [
      ["GET company", R.company.GET, {}],
      ["PUT company", R.company.PUT, { method: "PUT", body: gmbh }],
      ["POST archive", R.archive.POST, { method: "POST", body: { archive: true } }],
      ["POST logo", R.logo.POST, { method: "POST", form: await upFd() }],
      ["GET members", R.members.GET, {}],
      ["POST members", R.members.POST, { method: "POST", body: { email: "x@test.de", role: "owner" } }],
      ["DELETE members", R.members.DELETE, { method: "DELETE", body: { userId: 1 } }],
      ["GET customers", R.customers.GET, {}],
      ["POST customers", R.customers.POST, { method: "POST", body: customer }],
      ["GET customer", R.customer.GET, { params: { id: customerA } }],
      ["PUT customer", R.customer.PUT, { method: "PUT", params: { id: customerA }, body: customer }],
      ["GET bookings", R.bookings.GET, {}],
      ["POST bookings", R.bookings.POST, { method: "POST", body: { type: "expense", category: "office", title: "X", docDate: "2026-06-01", amount: "1", vatRate: 19 } }],
      ["GET booking", R.booking.GET, { params: { id: bookingId } }],
      ["PUT booking", R.booking.PUT, { method: "PUT", params: { id: bookingId }, body: { type: "expense", category: "office", title: "X", docDate: "2026-06-01", amount: "1", vatRate: 19 } }],
      ["POST reverse", R.reverse.POST, { method: "POST", params: { id: bookingId }, body: {} }],
      ["POST lock", R.lock.POST, { method: "POST", body: { to: "2026-01-31" } }],
      ["POST review", R.review.POST, { method: "POST", body: { ids: [bookingId], vatRate: 19 } }],
      ["POST uploads", R.uploads.POST, { method: "POST", form: await upFd() }],
      ["GET upload file", R.file.GET, { params: keyParams(upKey) }],
      ["GET invoices", R.invoices.GET, {}],
      ["POST invoices", R.invoices.POST, { method: "POST", body: draft(customerA) }],
      ["GET invoice", R.invoice.GET, { params: { id: inv } }],
      ["PUT invoice", R.invoice.PUT, { method: "PUT", params: { id: inv }, body: draft(customerA) }],
      ["DELETE invoice", R.invoice.DELETE, { method: "DELETE", params: { id: inv } }],
      ["POST issue", R.issue.POST, { method: "POST", params: { id: inv }, body: {} }],
      ["POST pay", R.pay.POST, { method: "POST", params: { id: inv }, body: { paidAt: "2026-06-30" } }],
      ["PUT pay", R.pay.PUT, { method: "PUT", params: { id: inv }, body: { paidAt: "2026-06-30" } }],
      ["POST cancel", R.cancel.POST, { method: "POST", params: { id: inv }, body: { refunded: true, refundDate: "2026-07-01" } }],
      ["POST refund", R.refund.POST, { method: "POST", params: { id: inv }, body: { refundDate: "2026-07-01" } }],
      ["GET xrechnung", R.xr.GET, { params: { id: inv } }],
      ["GET reports", R.reports.GET, { url: `/api/reports?${q}` }],
      ["GET dashboard", R.dashboard.GET, {}],
      ["GET audit", R.audit.GET, {}],
      ["GET gobd", R.gobd.GET, { url: "/api/export/gobd?table=bookings&confirmIncomplete=1" }],
      ["GET datev", R.datev.GET, { url: `/api/export/datev?${q}&confirmIncomplete=1` }],
      ["GET categories", R.categories.GET, {}],
      ["POST categories", R.categories.POST, { method: "POST", body: { type: "expense", label: "X", base: "other" } }],
      ["PUT categories", R.categories.PUT, { method: "PUT", body: { key: "c_1", archived: true } }],
      ["GET owner", R.owner.GET, {}],
      ["POST owner", R.owner.POST, { method: "POST", body: { kind: "loan_received", partner: "X", date: "2026-03-10", amount: "1" } }],
      ["POST owner reverse", R.ownerReverse.POST, { method: "POST", params: { id: 1 }, body: {} }],
      ["GET suppliers", R.suppliers.GET, {}],
      ["POST suppliers", R.suppliers.POST, { method: "POST", body: { name: "X" } }],
      ["GET supplier", R.supplier.GET, { params: { id: 1 } }],
      ["PUT supplier", R.supplier.PUT, { method: "PUT", params: { id: 1 }, body: { name: "X" } }],
      ["POST select", R.select.POST, { method: "POST", body: { companyId: companyA } }],
    ];
    // outsider with an own company (explicitly selecting A) and outsider without any company
    for (const who of ["stranger@test.de", "nobody@test.de"]) {
      as(who);
      for (const [name, handler, opts] of cases) {
        // without a cookie the outsider's own company is used: only IDs of company A matter there
        for (const company of opts.params ? [companyA, undefined] : [companyA]) {
          const r = await call(handler, { ...opts, company });
          expect([403, 404, 409], `${who} ${name} (cookie ${company ?? "none"}): ${r.status} ${JSON.stringify(r.data).slice(0, 200)}`).toContain(r.status);
          if (r.status === 409) expect(r.data.error, `${who} ${name}`).toBe("onboarding_required");
          if (r.status === 200 || r.status === 201) throw new Error(`${name} leaked`);
          // explicit selection of company A by a stranger must be 403/404
          if (company && who === "stranger@test.de") expect([403, 404], `${name}`).toContain(r.status);
        }
      }
    }
    expect(await counts()).toEqual(before);
    as("a@test.de");
    expect((await call(R.audit.GET, { company: companyA })).data.verification).toMatchObject({ ok: true });
  });
});
