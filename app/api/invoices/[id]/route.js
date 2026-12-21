import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { SalesInvoice, SalesInvoiceLine, sequelize } from "../../../../models";
import { parseDraft, saveDraft, invoiceView } from "../../../../lib/invoiceService";
import { appendAudit } from "../../../../lib/audit";

async function load(company, id, transaction) {
  const inv = await SalesInvoice.findOne({
    where: { id: Number(id) || 0, companyId: company.id },
    include: [{ model: SalesInvoiceLine, as: "lines" }],
    transaction,
    lock: transaction ? transaction.LOCK.UPDATE : undefined,
  });
  if (!inv) throw new HttpError(404, "not_found");
  return inv;
}

export const GET = route(async (req, { id }) => {
  const { company } = await requireCompany(req, "read");
  return json(await invoiceView(await load(company, id), company));
});

/** Only drafts can be edited. Issued invoices are corrected by cancellation. */
export const PUT = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  await load(company, id); // foreign or unknown id: 404 before the body is validated
  const parsed = await parseDraft(company, await readJson(req));
  await sequelize.transaction(async (t) => {
    const inv = await load(company, id, t);
    if (inv.status !== "draft") throw new HttpError(409, "issued_invoice_immutable");
    await saveDraft(company, user, parsed, inv, t);
    await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id, action: "update_draft", changes: { grossCents: parsed.totals.grossCents } }, t);
  });
  return json(await invoiceView(await load(company, id), company));
});

/** Drafts (no number assigned yet) may be discarded; issued invoices never. */
export const DELETE = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  await sequelize.transaction(async (t) => {
    const inv = await load(company, id, t);
    if (inv.status !== "draft") throw new HttpError(409, "issued_invoice_immutable");
    await SalesInvoiceLine.destroy({ where: { invoiceId: inv.id }, transaction: t });
    await inv.destroy({ transaction: t });
    await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id, action: "discard_draft" }, t);
  });
  return json({ ok: true });
});

export const dynamic = "force-dynamic";
