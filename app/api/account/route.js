import { z } from "zod";
import { route, json, requireUser, readJson, HttpError } from "../../../lib/api/context";
import { Membership, Company, Booking, SalesInvoice, Customer, Upload, sequelize } from "../../../models";
import { appendAudit } from "../../../lib/audit";

/**
 * GDPR Art. 17: delete the account. Personal profile data is anonymized.
 * Accounting records of companies are kept for the statutory retention period
 * (§ 147 AO, Art. 17(3)(b) GDPR); companies without records are deleted.
 */
export const DELETE = route(async (req) => {
  const user = await requireUser(req);
  const { confirmEmail } = z.object({ confirmEmail: z.string().trim().toLowerCase() }).parse(await readJson(req));
  if (confirmEmail !== user.email) throw new HttpError(400, "confirmation_mismatch");

  const summary = await sequelize.transaction(async (t) => {
    const out = { removedMemberships: 0, deletedCompanies: 0, retainedCompanies: 0 };
    const memberships = await Membership.findAll({ where: { userId: user.id }, transaction: t });
    for (const m of memberships) {
      const remaining = await Membership.count({ where: { companyId: m.companyId }, transaction: t });
      await m.destroy({ transaction: t });
      out.removedMemberships++;
      if (remaining > 1) continue;
      const records = (await Booking.count({ where: { companyId: m.companyId }, transaction: t }))
        + (await SalesInvoice.count({ where: { companyId: m.companyId, status: ["issued", "paid", "cancelled"] }, transaction: t }));
      if (records === 0) {
        await SalesInvoice.destroy({ where: { companyId: m.companyId, status: "draft" }, transaction: t });
        await Customer.destroy({ where: { companyId: m.companyId }, transaction: t });
        await Upload.destroy({ where: { companyId: m.companyId, kind: "logo" }, transaction: t });
        await Company.destroy({ where: { id: m.companyId }, transaction: t });
        out.deletedCompanies++;
      } else {
        out.retainedCompanies++;
        await appendAudit({ companyId: m.companyId, userId: user.id, entity: "company", entityId: m.companyId, action: "owner_account_deleted", changes: { retention: "records kept per § 147 AO" } }, t);
      }
    }
    await user.update({ email: `deleted-${user.id}@invalid`, name: null, anonymizedAt: new Date(), lastCompanyId: null }, { transaction: t });
    return out;
  });
  return json({ ok: true, ...summary });
});

export const dynamic = "force-dynamic";
