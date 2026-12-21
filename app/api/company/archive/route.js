import { z } from "zod";
import { Op } from "sequelize";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { SalesInvoice } from "../../../../models";
import { appendAudit } from "../../../../lib/audit";

/**
 * Archive (or restore) the selected company. Only companies without issued invoices
 * can be archived: issued invoices must stay accessible for the retention period.
 * Archived companies are read-only and hidden from the company switcher.
 */
export const POST = route(async (req) => {
  const { company, user, role } = await requireCompany(req, "read");
  if (role !== "owner") throw new HttpError(403, "forbidden");
  const { archive } = z.object({ archive: z.boolean() }).parse(await readJson(req));
  if (archive) {
    const issued = await SalesInvoice.count({ where: { companyId: company.id, status: { [Op.ne]: "draft" } } });
    if (issued) throw new HttpError(409, "company_has_issued_invoices", { issued });
  }
  await company.update({ archivedAt: archive ? new Date() : null });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "company", entityId: company.id, action: archive ? "archive" : "restore" });
  return json({ id: company.id, archived: !!company.archivedAt });
});

export const dynamic = "force-dynamic";
