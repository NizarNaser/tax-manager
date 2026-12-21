import { bookingSchema, checkFutureDate } from "./validation";
import { splitGross, vatFromNet } from "./money";
import { currencySpec } from "./currency";
import { getProfile } from "./rules";
import { Upload } from "../models";
import { HttpError } from "./api/errors";

/** Validate booking input for a company and compute gross/net/VAT in minor units. */
export async function parseBookingInput(company, body) {
  const digits = currencySpec(company.currency);
  const data = bookingSchema(digits).parse(body);
  checkFutureDate(data.docDate, data.confirmFutureDate, "docDate");
  checkFutureDate(data.paymentDate, data.confirmFutureDate, "paymentDate");

  const profile = getProfile(company);
  if (!profile.pack.categories[data.type]?.[data.category]) {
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
    uploadId: data.uploadId ?? null,
    ...amounts,
  };
}

export function bookingView(b) {
  const j = b.toJSON();
  if (b.Upload) j.receiptUrl = `/api/uploads/${b.Upload.storageKey}`, j.receiptMime = b.Upload.mime;
  delete j.Upload;
  return j;
}
