import { Op } from "sequelize";
import { z } from "zod";
import { route, json, requireCompany, readJson } from "../../../../lib/api/context";
import { Booking, OwnerTransaction } from "../../../../models";
import { isoDate } from "../../../../lib/validation";
import { appendAudit } from "../../../../lib/audit";

/** Festschreibung: lock all bookings up to a date. Locked bookings can only be reversed. */
export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const { to } = z.object({ to: isoDate }).parse(await readJson(req));
  const [count] = await Booking.update(
    { lockedAt: new Date() },
    { where: { companyId: company.id, lockedAt: null, docDate: { [Op.lte]: to } }, hooks: false }
  );
  const [ownerCount] = await OwnerTransaction.update(
    { lockedAt: new Date() },
    { where: { companyId: company.id, lockedAt: null, date: { [Op.lte]: to } }, hooks: false }
  );
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "booking", entityId: null, action: "lock_period", changes: { to, count, ownerCount } });
  return json({ ok: true, count });
});

export const dynamic = "force-dynamic";
