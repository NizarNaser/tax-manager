import { Op } from "sequelize";
import { route, requireCompany, HttpError } from "../../../../lib/api/context";
import { Booking, SalesInvoice, SalesInvoiceLine, Customer, AuditLog, Upload, OwnerTransaction, Supplier } from "../../../../models";
import { GOBD_TABLES, gobdRows, toCsv, NUMERIC_COLUMNS } from "../../../../lib/exports";
import { periodSchema } from "../../../../lib/validation";
import { appendAudit } from "../../../../lib/audit";
import { reviewGuard, INCOMPLETE_NOTICE } from "../../../../lib/exportGuard";

export const GET = route(async (req) => {
  const { company, user } = await requireCompany(req, "export");
  const url = new URL(req.url);
  const table = url.searchParams.get("table");
  if (!GOBD_TABLES[table]) throw new HttpError(400, "unknown_table");
  const hasPeriod = url.searchParams.get("from") || url.searchParams.get("to");
  const p = hasPeriod ? periodSchema.parse({ from: url.searchParams.get("from"), to: url.searchParams.get("to") }) : null;
  const between = p ? { [Op.between]: [p.from, p.to] } : undefined;
  const cid = company.id;
  const incomplete = table === "bookings" ? await reviewGuard(cid, p, url) : 0;
  let data;
  if (table === "bookings") data = await Booking.findAll({ where: { companyId: cid, ...(between && { docDate: between }) }, include: [Upload], order: [["id", "ASC"]] });
  if (table === "invoices") data = await SalesInvoice.findAll({ where: { companyId: cid, status: { [Op.ne]: "draft" }, ...(between && { issueDate: between }) }, order: [["id", "ASC"]] });
  if (table === "invoice_lines") {
    const ids = (await SalesInvoice.findAll({ where: { companyId: cid, status: { [Op.ne]: "draft" }, ...(between && { issueDate: between }) }, attributes: ["id"] })).map((i) => i.id);
    data = ids.length ? await SalesInvoiceLine.findAll({ where: { invoiceId: ids }, order: [["invoiceId", "ASC"], ["position", "ASC"]] }) : [];
  }
  if (table === "owner_transactions") data = await OwnerTransaction.findAll({ where: { companyId: cid, ...(between && { date: between }) }, order: [["id", "ASC"]] });
  if (table === "suppliers") data = await Supplier.findAll({ where: { companyId: cid }, order: [["id", "ASC"]] });
  if (table === "customers") data = await Customer.findAll({ where: { companyId: cid }, order: [["id", "ASC"]] });
  if (table === "audit_log") data = await AuditLog.findAll({ where: { companyId: cid }, order: [["id", "ASC"]] });
  const rows = gobdRows(table, data.map((d) => ({ ...d.toJSON(), Upload: d.Upload })), company.currency);
  await appendAudit({ companyId: cid, userId: user.id, userEmail: user.email, entity: "export", entityId: table, action: "gobd_export", changes: { ...p, incomplete } });
  let csv = toCsv(GOBD_TABLES[table].columns.map((c) => c[0]), rows, NUMERIC_COLUMNS);
  if (incomplete) csv = "\uFEFF" + `"${INCOMPLETE_NOTICE(incomplete)}"\r\n` + csv.slice(1);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="gobd_${table}_${company.id}${p ? `_${p.from}_${p.to}` : ""}${incomplete ? "_UNVOLLSTAENDIG" : ""}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

export const dynamic = "force-dynamic";
