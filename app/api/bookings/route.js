import { Op } from "sequelize";
import { route, json, requireCompany, readJson } from "../../../lib/api/context";
import { Booking, Upload, SalesInvoice } from "../../../models";
import { parseBookingInput, bookingView, findPossibleDuplicates } from "../../../lib/bookingService";
import { HttpError } from "../../../lib/api/errors";
import { periodSchema } from "../../../lib/validation";
import { appendAudit } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const url = new URL(req.url);
  const where = { companyId: company.id };
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  if (from || to) {
    const p = periodSchema.parse({ from, to });
    const dateField = url.searchParams.get("by") === "payment" ? "paymentDate" : "docDate";
    where[dateField] = { [Op.between]: [p.from, p.to] };
  }
  const type = url.searchParams.get("type");
  if (type === "income" || type === "expense") where.type = type;
  const status = url.searchParams.get("status");
  if (status === "open") where.paymentDate = null;
  if (status === "paid") where.paymentDate = { [Op.ne]: null };
  if (status === "needs_review") where.needsReview = true;
  const list = await Booking.findAll({ where, include: [Upload, { model: SalesInvoice, attributes: ["number"] }], order: [["docDate", "DESC"], ["id", "DESC"]], limit: 5000 });
  return json(list.map(bookingView));
});

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const { confirmDuplicate, ...data } = await parseBookingInput(company, await readJson(req));
  if (!confirmDuplicate) {
    const dup = await findPossibleDuplicates(company, data);
    if (dup.invoices.length) throw new HttpError(409, "possible_invoice_duplicate", { invoices: dup.invoices });
    if (dup.bookings.length) throw new HttpError(409, "possible_duplicate_booking", { bookings: dup.bookings });
  }
  const b = await Booking.create({ ...data, companyId: company.id, createdBy: user.id });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "booking", entityId: b.id, action: "create", changes: data });
  await b.reload({ include: [Upload] });
  return json(bookingView(b), 201);
});

export const dynamic = "force-dynamic";
