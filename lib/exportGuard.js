import { Op } from "sequelize";
import { Booking } from "../models";
import { HttpError } from "./api/errors";

/**
 * Exports and PDF reports are blocked while bookings without VAT classification exist in the
 * period, unless the user explicitly confirms an export with incomplete data
 * (?confirmIncomplete=1). Returns the number of affected bookings.
 */
export async function reviewGuard(companyId, period, url) {
  const where = { companyId, needsReview: true };
  if (period) {
    const between = { [Op.between]: [period.from, period.to] };
    where[Op.or] = [{ paymentDate: between }, { docDate: between }];
  }
  const count = await Booking.count({ where });
  if (count && url.searchParams.get("confirmIncomplete") !== "1") {
    throw new HttpError(409, "needs_review_open", { count });
  }
  return count;
}

export const INCOMPLETE_NOTICE = (count) =>
  `UNVOLLSTÄNDIG / INCOMPLETE: ${count} Buchung(en) ohne Steuerklassifizierung (needs review) – nicht für Steuererklärungen verwenden.`;
