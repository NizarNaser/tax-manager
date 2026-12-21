import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { Booking, Upload, SalesInvoice } from "../../../../models";
import { parseBookingInput, bookingView } from "../../../../lib/bookingService";
import { appendAudit, diff } from "../../../../lib/audit";

async function load(company, id) {
  const b = await Booking.findOne({ where: { id: Number(id) || 0, companyId: company.id }, include: [Upload, { model: SalesInvoice, attributes: ["number"] }] });
  if (!b) throw new HttpError(404, "not_found");
  return b;
}

export const GET = route(async (req, { id }) => {
  const { company } = await requireCompany(req, "read");
  return json(bookingView(await load(company, id)));
});

/**
 * Correct a booking that is not yet locked (festgeschrieben). Every change is
 * logged with before/after values. Locked, reversed or system-generated
 * bookings cannot be edited: use a reversal instead.
 */
export const PUT = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const b = await load(company, id);
  if (b.lockedAt) throw new HttpError(409, "booking_locked");
  // bookings created from an invoice payment change only via the invoice (payment date)
  if (b.salesInvoiceId) throw new HttpError(409, "booking_linked_to_invoice");
  if (b.status !== "active") throw new HttpError(409, "booking_not_editable");
  const { confirmDuplicate, ...data } = await parseBookingInput(company, await readJson(req), b.category);
  void confirmDuplicate;
  const before = b.toJSON();
  await b.update({ ...data, legacy: false });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "booking", entityId: b.id, action: "update", changes: diff(before, b.toJSON()) });
  await b.reload({ include: [Upload] });
  return json(bookingView(b));
});

export const DELETE = route(async () => {
  throw new HttpError(405, "delete_not_allowed_use_reversal");
});

export const dynamic = "force-dynamic";
