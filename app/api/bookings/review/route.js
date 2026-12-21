import { z } from "zod";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { sequelize, Booking } from "../../../../models";
import { splitGross } from "../../../../lib/money";
import { getProfile, bookingZeroReasonKeys } from "../../../../lib/rules";
import { appendAudit } from "../../../../lib/audit";

const schema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1).max(500),
  vatRate: z.coerce.number().min(0).max(99.99),
  vatReason: z.string().max(32).optional().nullable(),
});

/**
 * Bulk review of bookings without VAT classification (e.g. migrated from v1).
 * The user chooses the rate (and the reason for 0 %); net and VAT are recomputed
 * from the stored gross amount. Nothing is classified automatically.
 */
export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const { ids, vatRate, vatReason } = schema.parse(await readJson(req));
  const profile = getProfile(company.toJSON());
  const allowed = profile.supported ? profile.pack.vatRates : profile.vatRates;
  if (!allowed.includes(vatRate)) throw new HttpError(400, "validation_failed", [{ path: "vatRate", message: "vat_rate_not_allowed" }]);
  if (vatRate === 0 && profile.supported && !bookingZeroReasonKeys(company.toJSON()).includes(vatReason)) {
    throw new HttpError(400, "validation_failed", [{ path: "vatReason", message: "zero_rate_reason_required" }]);
  }
  const updated = await sequelize.transaction(async (t) => {
    const list = await Booking.findAll({ where: { id: ids, companyId: company.id, needsReview: true }, transaction: t, lock: t.LOCK.UPDATE });
    if (list.length !== ids.length) throw new HttpError(404, "not_found");
    if (list.some((b) => b.lockedAt)) throw new HttpError(409, "booking_locked");
    for (const b of list) {
      // v1 stored expenses with a minus sign; bookings keep the sign in their type
      const signFixed = b.legacy && b.type === "expense" && Number(b.grossCents) < 0;
      const amounts = splitGross(Math.abs(Number(b.grossCents)) * (signFixed || Number(b.grossCents) >= 0 ? 1 : -1), vatRate);
      await b.update({ ...amounts, vatRate, vatReason: vatRate === 0 ? vatReason || null : null, needsReview: false }, { transaction: t });
      await appendAudit({
        companyId: company.id, userId: user.id, userEmail: user.email, entity: "booking", entityId: b.id,
        action: "review_vat", changes: { vatRate, vatReason: vatReason || null, ...amounts, ...(signFixed ? { previousGrossCents: Number(b.grossCents) } : {}) },
      }, t);
    }
    return list.length;
  });
  return json({ updated });
});

export const dynamic = "force-dynamic";
