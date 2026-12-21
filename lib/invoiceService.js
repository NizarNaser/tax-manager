import { invoiceDraftSchema, checkFutureDate } from "./validation";
import { computeInvoiceTotals } from "./money";
import { currencySpec } from "./currency";
import { getProfile } from "./rules";
import { Customer, SalesInvoice, SalesInvoiceLine } from "../models";
import { HttpError } from "./api/errors";
import { mandatoryChecklist, sellerSnapshot, customerSnapshot } from "./invoices";

const bad = (path, message) => new HttpError(400, "validation_failed", [{ path, message }]);

/** Validate a draft against the company's rule pack and compute its totals. */
export async function parseDraft(company, body) {
  const digits = currencySpec(company.currency);
  const data = invoiceDraftSchema(digits).parse(body);
  checkFutureDate(data.issueDate, data.confirmFutureDate, "issueDate");
  const profile = getProfile(company);
  if (profile.exportOnly) throw new HttpError(422, "legal_form_export_only");

  if (data.customerId) {
    const c = await Customer.findOne({ where: { id: data.customerId, companyId: company.id } });
    if (!c) throw bad("customerId", "invalid_customer");
  }
  if (data.serviceDateFrom && data.serviceDateTo && data.serviceDateFrom > data.serviceDateTo) throw bad("serviceDateTo", "from_after_to");

  const allowed = profile.vatRates || profile.pack.vatRates;
  data.lines.forEach((l, i) => {
    if (profile.kleinunternehmer || !profile.vatEnabled) l.vatRate = 0;
    else if (!allowed.includes(Number(l.vatRate))) throw bad(`lines.${i}.vatRate`, "vat_rate_not_allowed");
  });
  const hasZero = data.lines.some((l) => Number(l.vatRate) === 0);
  if (profile.vatEnabled && profile.supported) {
    if (hasZero && !data.zeroRateReason) throw bad("zeroRateReason", "zero_rate_reason_required");
    if (data.zeroRateReason && !profile.pack.zeroRateReasons[data.zeroRateReason]) throw bad("zeroRateReason", "invalid_zero_rate_reason");
  } else {
    data.zeroRateReason = null;
  }
  if (!hasZero) data.zeroRateReason = null;

  const totals = computeInvoiceTotals(
    data.lines.map((l) => ({ quantity: l.quantity, unitPriceCents: l.unitPrice, vatRate: l.vatRate, discountPercent: l.discountPercent })),
    { kleinunternehmer: profile.kleinunternehmer, documentDiscountCents: data.discount || 0 }
  );
  if (totals.netCents < 0) throw bad("discount", "discount_exceeds_total");
  if (data.smallAmount && (!profile.supported || totals.grossCents > getProfile(company, data.issueDate).values.smallInvoiceLimitCents)) throw bad("smallAmount", "small_amount_limit_exceeded");

  return { data, totals };
}

export async function saveDraft(company, user, { data, totals }, existing, transaction) {
  const fields = {
    companyId: company.id,
    customerId: data.customerId ?? null,
    issueDate: data.issueDate ?? null,
    serviceDateFrom: data.serviceDateFrom ?? null,
    serviceDateTo: data.serviceDateTo ?? null,
    language: data.language,
    paymentTermDays: data.paymentTermDays,
    zeroRateReason: data.zeroRateReason ?? null,
    smallAmount: data.smallAmount,
    notes: data.notes ?? null,
    currency: company.currency,
    taxMode: company.taxMode,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    netCents: totals.netCents,
    vatCents: totals.vatCents,
    grossCents: totals.grossCents,
    rates: totals.rates,
  };
  let inv = existing;
  if (inv) {
    await inv.update(fields, { transaction });
    await SalesInvoiceLine.destroy({ where: { invoiceId: inv.id }, transaction });
  } else {
    inv = await SalesInvoice.create({ ...fields, status: "draft", kind: "invoice", createdBy: user.id }, { transaction });
  }
  for (const [i, l] of data.lines.entries()) {
    await SalesInvoiceLine.create({
      invoiceId: inv.id, position: i + 1, description: l.description, quantity: l.quantity, unit: l.unit || "Stk.",
      unitPriceCents: l.unitPrice, vatRate: totals.lines[i].vatRate, discountPercent: l.discountPercent, netCents: totals.lines[i].netCents,
    }, { transaction });
  }
  return inv;
}

export async function invoiceView(inv, company) {
  const j = inv.toJSON();
  j.lines = (j.lines || []).sort((a, b) => a.position - b.position);
  if (inv.status === "draft") {
    const customer = inv.customerId ? await Customer.findOne({ where: { id: inv.customerId, companyId: company.id } }) : null;
    j.checklist = mandatoryChecklist({
      invoice: { ...j, issueDate: j.issueDate || new Date().toISOString().slice(0, 10) },
      seller: sellerSnapshot(company), customer: customerSnapshot(customer), lines: j.lines,
      totals: { rates: j.rates, vatCents: j.vatCents, grossCents: j.grossCents }, company, willAssignNumber: true,
    });
    j.customerPreview = customerSnapshot(customer);
  }
  return j;
}
