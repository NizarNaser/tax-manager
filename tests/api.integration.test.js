// Integration tests against a real MySQL database (see vitest.config.mjs).
// Route handlers are called directly; next-auth's session is mocked.
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import mysql from "mysql2/promise";
import sharp from "sharp";
import fs from "fs";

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

const gmbh = {
  legalName: "Alpha", legalForm: "gmbh", country: "DE", currency: "EUR", taxMode: "regel_soll",
  street: "Hauptstr. 1", zip: "10115", city: "Berlin", taxNumber: "27/123/45678", vatId: "DE123456789",
  email: "info@alpha.example", iban: "DE89370400440532013000",
};
const ku = {
  legalName: "Beta Design", legalForm: "einzelunternehmen", country: "DE", currency: "EUR", taxMode: "kleinunternehmer",
  street: "Weg 2", zip: "50667", city: "Köln", taxNumber: "21/815/08150", ownerName: "Bea Beta",
};
const booking = { type: "expense", category: "office", title: "Druckerpapier", docDate: "2026-03-02", paymentDate: "2026-03-02", amount: "11,90", vatRate: 19 };
const draft = (customerId, extra = {}) => ({
  customerId, issueDate: "2026-06-01", serviceDateFrom: "2026-05-31", language: "de", paymentTermDays: 14,
  lines: [{ description: "Beratung", quantity: "2", unit: "Std.", unitPrice: "100", vatRate: 19 }], ...extra,
});

let companyA, companyB, customerA, customerB, bookingA, uploadKeyA;

beforeAll(async () => {
  const cfg = { host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER, password: process.env.DB_PASSWORD };
  const conn = await mysql.createConnection(cfg);
  await conn.query(`DROP DATABASE IF EXISTS \`${process.env.DB_NAME}\``);
  await conn.query(`CREATE DATABASE \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${process.env.DB_NAME}\``);
  // Legacy schema of the previous single-user version, with data to migrate
  for (const stmt of fs.readFileSync("database/legacy_schema_v1.sql", "utf8").replace(/--.*$/gm, "").split(";").map((x) => x.trim()).filter(Boolean)) {
    await conn.query(stmt);
  }
  await conn.query("INSERT INTO Settings (userId, companyName, vatRate, corporateTaxRate, country, currency, createdAt, updatedAt) VALUES ('old@test.de', 'Altfirma', 19, 15, 'Deutschland', 'EUR', NOW(), NOW())");
  await conn.query("INSERT INTO Invoices (userId, type, title, amount, date, createdAt, updatedAt) VALUES ('old@test.de', 'income', 'Alt 1', 119.5, '2025-05-01', NOW(), NOW()), ('old@test.de', 'expense', 'Alt 2', -50, '2025-05-02', NOW(), NOW()), ('old@test.de', 'income', 'Kaputt', 1e15, '2025-05-03', NOW(), NOW())");
  await conn.end();
  fs.rmSync(process.env.UPLOADS_DIR, { recursive: true, force: true });

  Object.assign(R, {
    me: await import("../app/api/me/route.js"),
    companies: await import("../app/api/companies/route.js"),
    company: await import("../app/api/company/route.js"),
    members: await import("../app/api/company/members/route.js"),
    customers: await import("../app/api/customers/route.js"),
    bookings: await import("../app/api/bookings/route.js"),
    booking: await import("../app/api/bookings/[id]/route.js"),
    reverse: await import("../app/api/bookings/[id]/reverse/route.js"),
    uploads: await import("../app/api/uploads/route.js"),
    file: await import("../app/api/uploads/[...path]/route.js"),
    invoices: await import("../app/api/invoices/route.js"),
    invoice: await import("../app/api/invoices/[id]/route.js"),
    issue: await import("../app/api/invoices/[id]/issue/route.js"),
    pay: await import("../app/api/invoices/[id]/pay/route.js"),
    cancel: await import("../app/api/invoices/[id]/cancel/route.js"),
    xr: await import("../app/api/invoices/[id]/xrechnung/route.js"),
    reports: await import("../app/api/reports/route.js"),
    gobd: await import("../app/api/export/gobd/route.js"),
    audit: await import("../app/api/audit/route.js"),
    account: await import("../app/api/account/route.js"),
    contact: await import("../app/api/contact/route.js"),
    models: await import("../models/index.js"),
  });
});

afterAll(async () => {
  const { sequelize } = R.models || {};
  if (sequelize) await sequelize.close();
});

describe("migration of legacy single-user data", () => {
  it("creates one company per legacy user and converts amounts to cents", async () => {
    as("old@test.de");
    const me = await call(R.me.GET);
    expect(me.status).toBe(200);
    expect(me.data.companies).toHaveLength(1);
    const c = await call(R.company.GET);
    expect(c.data.legalName).toBe("Altfirma");
    expect(c.data.needsReview).toBe(true);
    expect(c.data.country).toBe("DE");
    const b = await call(R.bookings.GET);
    expect(b.data.map((x) => x.grossCents).sort((x, y) => x - y)).toEqual([-5000, 11950]);
    expect(b.data.every((x) => x.legacy)).toBe(true);
  });
});

describe("onboarding and companies", () => {
  it("user without company must onboard", async () => {
    as("a@test.de");
    expect((await call(R.company.GET)).status).toBe(409);
  });
  it("creates companies (A: GmbH incomplete, B: Kleinunternehmer)", async () => {
    as("a@test.de");
    const a = await call(R.companies.POST, { method: "POST", body: gmbh });
    expect(a.status).toBe(201);
    expect(a.data.missingFields).toEqual(expect.arrayContaining(["registerCourt", "registerNumber", "registeredSeat", "managingDirectors"]));
    expect(a.data.profile.corporation).toBe(true);
    companyA = a.data.id;
    as("b@test.de");
    const b = await call(R.companies.POST, { method: "POST", body: ku });
    expect(b.status).toBe(201);
    expect(b.data.profile.kleinunternehmer).toBe(true);
    expect(b.data.profile.reports).not.toContain("corporate_estimate");
    companyB = b.data.id;
  });
  it("rejects a legal form that does not exist for the country", async () => {
    as("a@test.de");
    const r = await call(R.companies.POST, { method: "POST", body: { ...gmbh, country: "SY", legalForm: "gmbh", currency: "SYP" } });
    expect(r.status).toBe(400);
  });
  it("company outside Germany runs in free mode with its own currency", async () => {
    as("c@test.de");
    const r = await call(R.companies.POST, { method: "POST", body: { legalName: "Gamma", legalForm: "other", country: "SA", currency: "SAR", taxMode: "none", customVatRates: [15] } });
    expect(r.status).toBe(201);
    expect(r.data.profile.freeMode).toBe(true);
    expect(r.data.profile.vatRates).toEqual([15, 0]);
  });
});

describe("P0: server-side validation of bookings", () => {
  const bad = [
    ["negative amount", { amount: -50 }],
    ["zero amount", { amount: "0" }],
    ["empty title", { title: "" }],
    ["HTML in title", { title: "<img src=x onerror=alert(1)>" }],
    ["huge amount", { amount: 1e15 }],
    ["malformed date", { docDate: "2026-13-45" }],
    ["wrong type", { type: "donation" }],
    ["date more than one year ahead", { docDate: "2031-01-01", paymentDate: null }],
  ];
  for (const [name, patch] of bad) {
    it(`rejects ${name}`, async () => {
      as("a@test.de");
      const r = await call(R.bookings.POST, { method: "POST", body: { ...booking, ...patch }, company: companyA });
      expect(r.status).toBe(400);
    });
  }
  it("accepts a valid booking and stores integer cents", async () => {
    as("a@test.de");
    const r = await call(R.bookings.POST, { method: "POST", body: booking, company: companyA });
    expect(r.status).toBe(201);
    expect(r.data).toMatchObject({ grossCents: 1190, netCents: 1000, vatCents: 190 });
    bookingA = r.data.id;
  });
  it("future date is accepted only with explicit confirmation", async () => {
    as("a@test.de");
    const r = await call(R.bookings.POST, { method: "POST", body: { ...booking, docDate: "2031-01-01", paymentDate: null, confirmFutureDate: true }, company: companyA });
    expect(r.status).toBe(201);
  });
  it("rejects mutating requests without same-origin header (CSRF)", async () => {
    as("a@test.de");
    const r = await call(R.bookings.POST, { method: "POST", body: booking, company: companyA, headers: { origin: "https://evil.example" } });
    expect(r.status).toBe(403);
  });
  it("hard delete is not possible", async () => {
    as("a@test.de");
    expect((await call(R.booking.DELETE, { method: "DELETE", params: { id: bookingA }, company: companyA })).status).toBe(405);
  });
});

describe("P0: uploads", () => {
  it("accepts a real image, rejects fake and oversize files", async () => {
    as("a@test.de");
    const png = await sharp({ create: { width: 10, height: 10, channels: 3, background: "#00f" } }).png().toBuffer();
    const fd = new FormData();
    fd.append("file", new Blob([png], { type: "image/png" }), "beleg.png");
    const ok = await call(R.uploads.POST, { method: "POST", form: fd, company: companyA });
    expect(ok.status).toBe(201);
    uploadKeyA = ok.data.url.replace("/api/uploads/", "");

    const fake = new FormData();
    fake.append("file", new Blob(["just text"], { type: "image/png" }), "fake.png");
    expect((await call(R.uploads.POST, { method: "POST", form: fake, company: companyA })).status).toBe(415);

    const big = new FormData();
    big.append("file", new Blob([Buffer.alloc(5 * 1024 * 1024 + 10, 1)], { type: "image/png" }), "big.png");
    expect((await call(R.uploads.POST, { method: "POST", form: big, company: companyA })).status).toBe(413);
  });
  it("files are only served to members of the owning company", async () => {
    as("a@test.de");
    const own = await call(R.file.GET, { params: { path: uploadKeyA.split("/") } });
    expect(own.status).toBe(200);
    expect(own.headers.get("x-content-type-options")).toBe("nosniff");
    as("b@test.de");
    expect((await call(R.file.GET, { params: { path: uploadKeyA.split("/") } })).status).toBe(404);
    as(null);
    expect((await call(R.file.GET, { params: { path: uploadKeyA.split("/") } })).status).toBe(401);
  });
});

describe("P0: tenant isolation and roles", () => {
  it("user B cannot read or change company A's data", async () => {
    as("b@test.de");
    expect((await call(R.booking.GET, { params: { id: bookingA } })).status).toBe(404);
    expect((await call(R.booking.PUT, { method: "PUT", params: { id: bookingA }, body: booking })).status).toBe(404);
    expect((await call(R.reverse.POST, { method: "POST", params: { id: bookingA }, body: {} })).status).toBe(404);
    // explicitly selecting a foreign company is refused
    expect((await call(R.bookings.GET, { company: companyA })).status).toBe(404);
    expect((await call(R.company.GET, { company: companyA })).status).toBe(404);
    expect((await call(R.company.PUT, { method: "PUT", body: gmbh, company: companyA })).status).toBe(404);
    const own = await call(R.bookings.GET);
    expect(own.data.find((x) => x.id === bookingA)).toBeUndefined();
  });
  it("viewer can read but not write; tax advisor can export; only owner manages", async () => {
    as("a@test.de");
    expect((await call(R.members.POST, { method: "POST", body: { email: "v@test.de", role: "viewer" }, company: companyA })).status).toBe(201);
    expect((await call(R.members.POST, { method: "POST", body: { email: "t@test.de", role: "tax_advisor" }, company: companyA })).status).toBe(201);
    as("v@test.de");
    expect((await call(R.bookings.GET, { company: companyA })).status).toBe(200);
    expect((await call(R.bookings.POST, { method: "POST", body: booking, company: companyA })).status).toBe(403);
    expect((await call(R.gobd.GET, { url: "/api/export/gobd?table=bookings", company: companyA })).status).toBe(403);
    expect((await call(R.company.PUT, { method: "PUT", body: gmbh, company: companyA })).status).toBe(403);
    as("t@test.de");
    const exp = await call(R.gobd.GET, { url: "/api/export/gobd?table=bookings", company: companyA });
    expect(exp.status).toBe(200);
    expect(exp.data).toContain("Druckerpapier");
    expect((await call(R.bookings.POST, { method: "POST", body: booking, company: companyA })).status).toBe(403);
  });
  it("the last owner cannot be removed", async () => {
    as("a@test.de");
    const me = await call(R.me.GET);
    expect((await call(R.members.DELETE, { method: "DELETE", body: { userId: me.data.user.id }, company: companyA })).status).toBe(409);
  });
  it("a user in two companies only sees the selected one", async () => {
    as("a@test.de");
    // B invites A as bookkeeper
    as("b@test.de");
    await call(R.members.POST, { method: "POST", body: { email: "a@test.de", role: "bookkeeper" }, company: companyB });
    as("a@test.de");
    const inB = await call(R.bookings.GET, { company: companyB });
    expect(inB.data.find((x) => x.id === bookingA)).toBeUndefined();
    const inA = await call(R.bookings.GET, { company: companyA });
    expect(inA.data.find((x) => x.id === bookingA)).toBeDefined();
  });
});

describe("P1/P2: invoices", () => {
  it("customers are company-scoped", async () => {
    as("a@test.de");
    const c = await call(R.customers.POST, { method: "POST", body: { name: "Kunde AG", street: "Allee 5", zip: "80331", city: "München", country: "DE", type: "B2B", vatId: "DE987654321", email: "rechnung@kunde.example" }, company: companyA });
    expect(c.status).toBe(201);
    customerA = c.data.id;
    as("b@test.de");
    const cb = await call(R.customers.POST, { method: "POST", body: { name: "Privatkunde", street: "Ring 1", zip: "50667", city: "Köln", type: "B2C" }, company: companyB });
    customerB = cb.data.id;
    // B cannot use A's customer
    expect((await call(R.invoices.POST, { method: "POST", body: draft(customerA), company: companyB })).status).toBe(400);
  });
  it("issuing is blocked while legal-form data is incomplete (GmbH register data)", async () => {
    as("a@test.de");
    const d = await call(R.invoices.POST, { method: "POST", body: draft(customerA), company: companyA });
    expect(d.status).toBe(201);
    const r = await call(R.issue.POST, { method: "POST", params: { id: d.data.id }, body: {}, company: companyA });
    expect(r.status).toBe(422);
    expect(r.data.error).toBe("company_profile_incomplete");
    await call(R.company.PUT, { method: "PUT", body: { ...gmbh, registerCourt: "Amtsgericht Berlin-Charlottenburg", registerNumber: "HRB 123456", registeredSeat: "Berlin", managingDirectors: ["Anna Alpha"] }, company: companyA });
    await call(R.invoice.DELETE, { method: "DELETE", params: { id: d.data.id }, company: companyA });
  });
  it("invoice numbers are gapless per company, also under concurrent requests", async () => {
    as("a@test.de");
    const ids = [];
    for (let i = 0; i < 12; i++) ids.push((await call(R.invoices.POST, { method: "POST", body: draft(customerA), company: companyA })).data.id);
    const results = await Promise.all(ids.map((id) => call(R.issue.POST, { method: "POST", params: { id }, body: {}, company: companyA })));
    expect(results.filter((r) => r.status !== 200).map((r) => [r.status, r.data])).toEqual([]);
    const numbers = results.map((r) => r.data.number).sort();
    expect(numbers).toEqual(Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(4, "0")}`));
    // company B has its own sequence
    as("b@test.de");
    const db = await call(R.invoices.POST, { method: "POST", body: draft(customerB), company: companyB });
    const ib = await call(R.issue.POST, { method: "POST", params: { id: db.data.id }, body: {}, company: companyB });
    expect(ib.data.number).toBe("2026-0001");
    R.firstA = ids[0];
  });
  it("Regelbesteuerung: 2 × 100.00 net + 19 % = 238.00", async () => {
    as("a@test.de");
    const inv = await call(R.invoice.GET, { params: { id: R.firstA }, company: companyA });
    expect(inv.data).toMatchObject({ netCents: 20000, vatCents: 3800, grossCents: 23800, status: "issued" });
    expect(inv.data.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(inv.data.sellerSnapshot.name).toBe("Alpha GmbH");
  });
  it("issued invoices cannot be edited or deleted, not even directly in the model", async () => {
    as("a@test.de");
    expect((await call(R.invoice.PUT, { method: "PUT", params: { id: R.firstA }, body: draft(customerA), company: companyA })).status).toBe(409);
    expect((await call(R.invoice.DELETE, { method: "DELETE", params: { id: R.firstA }, company: companyA })).status).toBe(409);
    const model = await R.models.SalesInvoice.findByPk(R.firstA);
    await expect(model.update({ grossCents: 1 })).rejects.toThrow(/immutable/);
    await expect(model.destroy()).rejects.toThrow();
  });
  it("cancellation creates a linked credit note with the next number", async () => {
    as("a@test.de");
    const r = await call(R.cancel.POST, { method: "POST", params: { id: R.firstA }, body: { reason: "Falscher Betrag" }, company: companyA });
    expect(r.status).toBe(201);
    expect(r.data.number).toBe("2026-0013");
    const orig = await call(R.invoice.GET, { params: { id: R.firstA }, company: companyA });
    expect(orig.data.status).toBe("cancelled");
    expect(orig.data.cancelledByInvoiceId).toBe(r.data.creditNoteId);
    const credit = await call(R.invoice.GET, { params: { id: r.data.creditNoteId }, company: companyA });
    expect(credit.data).toMatchObject({ kind: "credit_note", cancelsInvoiceId: R.firstA, grossCents: -23800 });
    expect((await call(R.cancel.POST, { method: "POST", params: { id: R.firstA }, body: {}, company: companyA })).status).toBe(409);
  });
  it("mark as paid books income by payment date; EÜR/UStVA reflect it", async () => {
    as("a@test.de");
    const list = await call(R.invoices.GET, { url: "/api/invoices?status=issued", company: companyA });
    const target = list.data.find((i) => i.kind === "invoice");
    expect((await call(R.pay.POST, { method: "POST", params: { id: target.id }, body: { paidAt: "2026-06-10" }, company: companyA })).status).toBe(200);
    const rep = await call(R.reports.GET, { url: "/api/reports?from=2026-06-01&to=2026-06-30", company: companyA });
    expect(rep.status).toBe(200);
    expect(rep.data.euer.mode).toBe("pre_accounting");
    expect(rep.data.euer.income.taxable_net).toBe(20000);
    // Soll taxation: VAT arises in the month of the service (31.05.), §13 UStG;
    // the cancellation is corrected in the month of the credit note (= today), §17 UStG.
    expect(rep.data.ustva.kz[81]).toBe(0);
    const may = await call(R.reports.GET, { url: "/api/reports?from=2026-05-01&to=2026-05-31", company: companyA });
    expect(may.data.ustva.kz[81]).toBe(12 * 20000);
    const now = new Date();
    const m0 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
    const m1 = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    const cur = await call(R.reports.GET, { url: `/api/reports?from=${m0}&to=${m1}`, company: companyA });
    expect(cur.data.ustva.kz[81]).toBe(-20000);
    expect(rep.data.corporate).not.toBe(null);
    const noPeriod = await call(R.reports.GET, { url: "/api/reports", company: companyA });
    expect(noPeriod.status).toBe(400);
  });
  it("XRechnung export contains EN 16931 identifiers", async () => {
    as("a@test.de");
    const list = await call(R.invoices.GET, { url: "/api/invoices?status=paid", company: companyA });
    const x = await call(R.xr.GET, { params: { id: list.data[0].id }, company: companyA });
    expect(x.status).toBe(200);
    expect(x.data).toContain("urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0");
    expect(x.data).toContain("<cbc:PayableAmount currencyID=\"EUR\">238.00</cbc:PayableAmount>");
  });
  it("Kleinunternehmer invoice shows no VAT; crossing 100,000 € is blocked", async () => {
    as("b@test.de");
    const d = await call(R.invoices.POST, { method: "POST", body: draft(customerB), company: companyB });
    expect(d.data.vatCents).toBe(0);
    expect(d.data.lines.every((l) => l.vatRate === 0)).toBe(true);
    const big = await call(R.invoices.POST, { method: "POST", body: draft(customerB, { lines: [{ description: "Großauftrag", quantity: 1, unit: "Stk.", unitPrice: "100001", vatRate: 0 }] }), company: companyB });
    const r = await call(R.issue.POST, { method: "POST", params: { id: big.data.id }, body: {}, company: companyB });
    expect(r.status).toBe(422);
    expect(r.data.error).toBe("kleinunternehmer_limit_exceeded");
  });
});

describe("P2: audit log", () => {
  it("is append-only and its hash chain verifies", async () => {
    as("a@test.de");
    const a = await call(R.audit.GET, { company: companyA });
    expect(a.status).toBe(200);
    expect(a.data.verification).toMatchObject({ ok: true });
    expect(a.data.entries.length).toBeGreaterThan(10);
    const row = await R.models.AuditLog.findOne({ where: { companyId: companyA } });
    await expect(row.update({ action: "tampered" })).rejects.toThrow(/append-only/);
  });
});

describe("P4: account deletion", () => {
  it("anonymizes the user and deletes companies without records", async () => {
    as("d@test.de");
    const c = await call(R.companies.POST, { method: "POST", body: ku });
    expect(c.status).toBe(201);
    expect((await call(R.account.DELETE, { method: "DELETE", body: { confirmEmail: "wrong@test.de" } })).status).toBe(400);
    const r = await call(R.account.DELETE, { method: "DELETE", body: { confirmEmail: "d@test.de" } });
    expect(r.status).toBe(200);
    expect(r.data.deletedCompanies).toBe(1);
    expect(await R.models.Company.findByPk(c.data.id)).toBe(null);
    expect(await R.models.User.findOne({ where: { email: "d@test.de" } })).toBe(null);
  });
});

describe("public contact form", () => {
  const msg = { name: "Erika Muster", email: "erika@example.com", subject: "Frage", message: "Wie exportiere ich DATEV?", consent: true };
  const ip = (n) => ({ "x-real-ip": `10.0.0.${n}` });
  it("stores a valid message without login and without IP address", async () => {
    as(null);
    const r = await call(R.contact.POST, { method: "POST", body: msg, headers: ip(1) });
    expect(r.status).toBe(201);
    const row = await R.models.ContactMessage.findOne({ where: { email: "erika@example.com" } });
    expect(row.message).toBe(msg.message);
    expect(row.emailed).toBe(false); // no SMTP configured in tests
    expect(Object.keys(row.toJSON())).not.toContain("ip");
  });
  it("rejects missing consent, short messages, markup in the name and foreign origins", async () => {
    as(null);
    expect((await call(R.contact.POST, { method: "POST", body: { ...msg, consent: false }, headers: ip(2) })).status).toBe(400);
    expect((await call(R.contact.POST, { method: "POST", body: { ...msg, message: "kurz" }, headers: ip(2) })).status).toBe(400);
    expect((await call(R.contact.POST, { method: "POST", body: { ...msg, name: "<b>x</b>" }, headers: ip(2) })).status).toBe(400);
    expect((await call(R.contact.POST, { method: "POST", body: { ...msg, email: "nope" }, headers: ip(2) })).status).toBe(400);
    expect((await call(R.contact.POST, { method: "POST", body: msg, headers: { ...ip(3), origin: "https://evil.example" } })).status).toBe(403);
  });
  it("silently drops honeypot submissions and rate-limits per IP", async () => {
    as(null);
    const before = await R.models.ContactMessage.count();
    expect((await call(R.contact.POST, { method: "POST", body: { ...msg, website: "http://spam" }, headers: ip(4) })).status).toBe(200);
    expect(await R.models.ContactMessage.count()).toBe(before);
    const codes = [];
    for (let i = 0; i < 6; i++) codes.push((await call(R.contact.POST, { method: "POST", body: msg, headers: ip(5) })).status);
    expect(codes).toEqual([201, 201, 201, 201, 201, 429]);
  });
});
