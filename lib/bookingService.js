import { bookingSchema, checkFutureDate } from "./validation";
import { splitGross, vatFromNet } from "./money";
import { currencySpec } from "./currency";
import { Op } from "sequelize";
import { getProfile, bookingZeroReasonKeys } from "./rules";
import { categoryOf } from "./rules/categories";
import { Upload, Booking, SalesInvoice } from "../models";
import { HttpError } from "./api/errors";

/** Validate booking input for a company and compute gross/net/VAT in minor units. */
export async function parseBookingInput(company, body, currentCategory = null) {
  const digits = currencySpec(company.currency);
  const data = bookingSchema(digits).parse(body);
  checkFutureDate(data.docDate, data.confirmFutureDate, "docDate");
  checkFutureDate(data.paymentDate, data.confirmFutureDate, "paymentDate");

  const profile = getProfile(company);
  const category = categoryOf(company, data.type, data.category);
  // archived own categories stay valid for existing bookings, but not for new ones
  if (!category || (category.archived && data.category !== currentCategory)) {
    throw new HttpError(400, "validation_failed", [{ path: "category", message: "invalid_category" }]);
  }
  let rate = Number(data.vatRate || 0);
  // A Kleinunternehmer (or free mode without own rates) charges no VAT on income.
  if (data.type === "income" && !profile.vatEnabled) rate = 0;
  const allowed = profile.supported ? profile.pack.vatRates : profile.vatRates;
  if (rate && !allowed.includes(rate) && data.type === "income") {
    throw new HttpError(400, "validation_failed", [{ path: "vatRate", message: "vat_rate_not_allowed" }]);
  }
  if (rate < 0 || rate >= 100) throw new HttpError(400, "validation_failed", [{ path: "vatRate", message: "invalid_vat_rate" }]);
  // 0 % income under Regelbesteuerung needs an explicit classification (never guessed)
  let vatReason = null;
  if (data.type === "income" && rate === 0 && profile.vatEnabled && profile.supported) {
    if (!data.vatReason || !bookingZeroReasonKeys(company).includes(data.vatReason)) {
      throw new HttpError(400, "validation_failed", [{ path: "vatReason", message: "zero_rate_reason_required" }]);
    }
    vatReason = data.vatReason;
  }

  let amounts;
  if (data.amountMode === "net") {
    const vatCents = vatFromNet(data.amount, rate);
    amounts = { netCents: data.amount, vatCents, grossCents: data.amount + vatCents };
  } else {
    amounts = splitGross(data.amount, rate);
  }

  if (data.uploadId) {
    const up = await Upload.findOne({ where: { id: data.uploadId, companyId: company.id } });
    if (!up || up.kind === "logo") throw new HttpError(400, "validation_failed", [{ path: "uploadId", message: "invalid_upload" }]);
  }

  return {
    type: data.type,
    category: data.category,
    title: data.title,
    description: data.description ?? null,
    counterparty: data.counterparty ?? null,
    docDate: data.docDate,
    paymentDate: data.paymentDate ?? null,
    vatRate: rate,
    vatReason,
    needsReview: false,
    uploadId: data.uploadId ?? null,
    confirmDuplicate: !!data.confirmDuplicate,
    ...amounts,
  };
}

const DAY = 864e5;
const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Double counting guard for manual bookings. Returns { invoices, bookings }:
 * - issued/paid invoices with the same gross amount (± 1 cent) and the same customer
 *   name or an issue date within ± 30 days (income only);
 * - active bookings with the same type, amount, document date and title.
 */
export async function findPossibleDuplicates(company, data, excludeId = null) {
  const out = { invoices: [], bookings: [] };
  if (data.type === "income") {
    const candidates = await SalesInvoice.findAll({
      where: {
        companyId: company.id, kind: "invoice", status: { [Op.in]: ["issued", "paid"] },
        grossCents: { [Op.between]: [data.grossCents - 1, data.grossCents + 1] },
      },
      limit: 50,
    });
    const when = Date.parse(data.paymentDate || data.docDate);
    out.invoices = candidates
      .filter((i) => (data.counterparty && norm(i.customerSnapshot?.name) === norm(data.counterparty))
        || Math.abs(Date.parse(i.issueDate) - when) <= 30 * DAY)
      .map((i) => ({ id: i.id, number: i.number, status: i.status, grossCents: i.grossCents, issueDate: i.issueDate, customer: i.customerSnapshot?.name || null }));
  }
  const same = await Booking.findAll({
    where: {
      companyId: company.id, type: data.type, grossCents: data.grossCents, docDate: data.docDate, status: "active",
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
    limit: 20,
  });
  out.bookings = same.filter((b) => norm(b.title) === norm(data.title)).map((b) => ({ id: b.id, title: b.title, docDate: b.docDate, grossCents: b.grossCents }));
  return out;
}

export function bookingView(b) {
  const j = b.toJSON();
  if (b.Upload) j.receiptUrl = `/api/uploads/${b.Upload.storageKey}`, j.receiptMime = b.Upload.mime;
  if (b.SalesInvoice) j.invoiceNumber = b.SalesInvoice.number;
  delete j.Upload;
  delete j.SalesInvoice;
  return j;
}
