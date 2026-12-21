import { Op } from "sequelize";
import { route, json, requireCompany, readJson } from "../../../lib/api/context";
import { SalesInvoice, SalesInvoiceLine, Customer, sequelize } from "../../../models";
import { parseDraft, saveDraft, invoiceView } from "../../../lib/invoiceService";
import { appendAudit } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const url = new URL(req.url);
  const where = { companyId: company.id };
  const status = url.searchParams.get("status");
  if (["draft", "issued", "paid", "cancelled"].includes(status)) where.status = status;
  const customerId = Number(url.searchParams.get("customerId"));
  if (customerId) where.customerId = customerId;
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (/^\d{4}-\d{2}-\d{2}$/.test(from || "") && /^\d{4}-\d{2}-\d{2}$/.test(to || "")) where.issueDate = { [Op.between]: [from, to] };
  const list = await SalesInvoice.findAll({ where, include: [{ model: Customer, attributes: ["id", "name"] }], order: [["id", "DESC"]], limit: 2000 });
  return json(list.map((i) => {
    const j = i.toJSON();
    j.customerName = j.customerSnapshot?.name || j.Customer?.name || null;
    delete j.Customer;
    return j;
  }));
});

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const parsed = await parseDraft(company, await readJson(req));
  const inv = await sequelize.transaction(async (t) => {
    const created = await saveDraft(company, user, parsed, null, t);
    await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: created.id, action: "create_draft", changes: { grossCents: parsed.totals.grossCents } }, t);
    return created;
  });
  await inv.reload({ include: [{ model: SalesInvoiceLine, as: "lines" }] });
  return json(await invoiceView(inv, company), 201);
});

export const dynamic = "force-dynamic";
