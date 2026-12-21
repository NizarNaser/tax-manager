import { route, json, requireCompany, HttpError } from "../../../../../lib/api/context";
import { Booking, sequelize } from "../../../../../models";
import { appendAudit } from "../../../../../lib/audit";

/** Storno: create a counter-booking with negated amounts and mark the original as reversed. */
export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const result = await sequelize.transaction(async (t) => {
    const b = await Booking.findOne({ where: { id: Number(id) || 0, companyId: company.id }, transaction: t, lock: t.LOCK.UPDATE });
    if (!b) throw new HttpError(404, "not_found");
    if (b.status !== "active") throw new HttpError(409, "already_reversed");
    if (b.salesInvoiceId) throw new HttpError(409, "cancel_the_invoice_instead");
    const rev = await Booking.create({
      companyId: company.id, type: b.type, category: b.category, title: `Storno: ${b.title}`.slice(0, 200),
      description: `Stornobuchung zu Buchung #${b.id}`, counterparty: b.counterparty,
      docDate: b.docDate, paymentDate: b.paymentDate, grossCents: -b.grossCents, netCents: -b.netCents,
      vatCents: -b.vatCents, vatRate: b.vatRate, status: "reversal", reversesBookingId: b.id, createdBy: user.id,
    }, { transaction: t });
    await b.update({ status: "reversed", reversedByBookingId: rev.id }, { transaction: t });
    await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "booking", entityId: b.id, action: "reverse", changes: { reversalId: rev.id } }, t);
    return rev;
  });
  return json(result.toJSON(), 201);
});

export const dynamic = "force-dynamic";
