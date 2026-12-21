import { Op } from "sequelize";
import { SalesInvoice, SalesInvoiceLine, Customer, Booking, Upload, sequelize } from "../models";
import { computeInvoiceTotals } from "./money";
import { getProfile, missingRequiredFields, displayCompanyName } from "./rules";
import { appendAudit, canonicalJson, sha256 } from "./audit";
import { HttpError } from "./api/errors";

import { fiscalYearOf, fiscalYearRange, formatInvoiceNumber } from "./fiscal";

export { fiscalYearOf, fiscalYearRange, formatInvoiceNumber };

/** Invoice number of a company; test companies get a "TEST-" prefix so they never look real. */
export function companyInvoiceNumber(company, fiscalYear, seq) {
  const n = formatInvoiceNumber(company.invoiceNumberFormat, fiscalYear, seq);
  return company.isTest ? `TEST-${n}` : n;
}

// ---- Numbering ----------------------------------------------------------------

/**
 * Next gapless number for a company/kind/year. Must run inside the issuing
 * transaction: the sequence row stays locked until commit, and a rollback also
 * rolls back the increment, so numbers are never skipped or reused.
 */
export async function nextSequence(companyId, kind, year, transaction) {
  // Take the per-company lock first (same lock as the audit chain). Without it,
  // concurrent INSERT IGNORE (shared lock on the existing row) + FOR UPDATE deadlock.
  await sequelize.query("SELECT id FROM `Companies` WHERE id = ? FOR UPDATE", { replacements: [companyId], transaction });
  await sequelize.query(
    "INSERT IGNORE INTO `NumberSequences` (companyId, kind, year, last, createdAt, updatedAt) VALUES (?, ?, ?, 0, NOW(), NOW())",
    { replacements: [companyId, kind, year], transaction }
  );
  const [rows] = await sequelize.query(
    "SELECT id, last FROM `NumberSequences` WHERE companyId = ? AND kind = ? AND year = ? FOR UPDATE",
    { replacements: [companyId, kind, year], transaction }
  );
  const next = Number(rows[0].last) + 1;
  await sequelize.query("UPDATE `NumberSequences` SET last = ?, updatedAt = NOW() WHERE id = ?", {
    replacements: [next, rows[0].id], transaction,
  });
  return next;
}

// ---- Snapshots -----------------------------------------------------------------

export function sellerSnapshot(company) {
  return {
    name: displayCompanyName(company),
    legalForm: company.legalForm,
    country: company.country,
    street: company.street || "",
    zip: company.zip || "",
    city: company.city || "",
    ownerName: company.ownerName || "",
    phone: company.phone || "",
    email: company.email || "",
    website: company.website || "",
    taxNumber: company.taxNumber || "",
    vatId: company.vatId || "",
    registerCourt: company.registerCourt || "",
    registerNumber: company.registerNumber || "",
    registeredSeat: company.registeredSeat || "",
    managingDirectors: company.managingDirectors || [],
    partners: company.partners || [],
    iban: company.iban || "",
    bic: company.bic || "",
    bankName: company.bankName || "",
    footerText: company.invoiceFooterText || "",
    logoUploadId: company.logoUploadId || null,
    taxLabel: company.taxLabel || "",
  };
}

export function customerSnapshot(customer) {
  if (!customer) return null;
  return {
    id: customer.id,
    name: customer.name,
    street: customer.street || "",
    zip: customer.zip || "",
    city: customer.city || "",
    country: customer.country,
    type: customer.type,
    vatId: customer.vatId || "",
    email: customer.email || "",
  };
}

// ---- § 14 UStG mandatory field checklist ----------------------------------------

/**
 * Returns [{ key, ok }] for every mandatory element of the invoice according to
 * the company's rule pack and legal form. Used to block issuing and in tests.
 * `seller` / `customer` are snapshots, `totals` from computeInvoiceTotals.
 */
export function mandatoryChecklist({ invoice, seller, customer, lines, totals, company, willAssignNumber = false }) {
  const profile = getProfile(company);
  const checks = [];
  const add = (key, ok) => checks.push({ key, ok: !!ok });
  const small = !!invoice.smallAmount;

  add("seller_name_address", seller?.name && seller.street && seller.zip && seller.city);
  add("issue_date", invoice.issueDate);
  add("line_description_quantity", lines.length > 0 && lines.every((l) => l.description && Number(l.quantity) > 0 && l.unit));

  if (profile.freeMode) {
    add("invoice_number", invoice.number || willAssignNumber);
    add("recipient_name_address", customer?.name);
    return checks;
  }

  if (small) {
    // § 33 UStDV Kleinbetragsrechnung: gross <= 250 EUR, no recipient / number / tax id needed
    add("small_amount_limit", totals.grossCents <= getProfile(company, invoice.issueDate).values.smallInvoiceLimitCents && invoice.currency === "EUR");
    add("gross_and_rate_or_note", true);
    if (profile.kleinunternehmer) add("kleinunternehmer_note", true);
    return checks;
  }

  add("seller_tax_number_or_vat_id", seller.taxNumber || seller.vatId);
  add("recipient_name_address", customer?.name && customer.street && customer.zip && customer.city);
  add("invoice_number", invoice.number || willAssignNumber);
  add("service_date", invoice.serviceDateFrom || invoice.serviceDateTo);
  add("net_by_rate", Array.isArray(totals.rates) && totals.rates.length > 0);

  if (profile.kleinunternehmer) {
    add("kleinunternehmer_note", true); // printed automatically
    add("no_vat_shown", totals.vatCents === 0);
  } else {
    add("vat_rate_and_amount", totals.rates.every((r) => r.rate > 0 || invoice.zeroRateReason));
    const reason = invoice.zeroRateReason ? profile.pack.zeroRateReasons[invoice.zeroRateReason] : null;
    if (invoice.zeroRateReason) {
      add("zero_rate_reason_valid", !!reason);
      if (reason?.requiresCustomerVatId) {
        add("customer_vat_id", customer?.vatId);
        add("seller_vat_id", seller.vatId);
      }
    }
  }

  // Legal-form specific business-letter data (§ 37a / § 125a HGB, § 35a GmbHG)
  const footer = profile.form.invoiceFooter || [];
  if (footer.includes("registerCourt")) add("register_court", seller.registerCourt);
  if (footer.includes("registerNumber")) add("register_number", seller.registerNumber);
  if (footer.includes("registeredSeat")) add("registered_seat", seller.registeredSeat);
  if (footer.includes("managingDirectors")) add("managing_directors", (seller.managingDirectors || []).length > 0);
  if (footer.includes("partners")) add("partners", (seller.partners || []).length >= 2);
  if (invoice.kind === "credit_note") add("credit_note_reference", invoice.cancelsInvoiceId);
  return checks;
}

// ---- Revenue for § 19 UStG thresholds -----------------------------------------

export async function revenueForYear(companyId, year, { transaction } = {}) {
  const from = `${year}-01-01`;
  const to = `${year}-12-31`;
  const invoices = await SalesInvoice.findAll({
    where: { companyId, status: { [Op.in]: ["issued", "paid", "cancelled"] }, issueDate: { [Op.between]: [from, to] } },
    attributes: ["grossCents"],
    transaction,
  });
  const manual = await Booking.findAll({
    where: { companyId, type: "income", salesInvoiceId: null, category: { [Op.like]: "revenue%" }, docDate: { [Op.between]: [from, to] } },
    attributes: ["grossCents"],
    transaction,
  });
  return invoices.reduce((s, i) => s + i.grossCents, 0) + manual.reduce((s, b) => s + b.grossCents, 0);
}

export function kleinunternehmerStatus(company, currentYearRevenueCents, year) {
  const { kleinunternehmer, values } = getProfile(company, `${year}-01-01`);
  if (!kleinunternehmer || !values.kleinunternehmer) return null;
  const k = values.kleinunternehmer;
  const founded = company.foundingDate && Number(company.foundingDate.slice(0, 4)) === year;
  const limit = founded ? k.foundingYearLimitCents : k.currentYearLimitCents;
  const priorExceeded = !founded && Number(company.priorYearRevenueCents || 0) > k.priorYearLimitCents;
  return {
    limitCents: limit,
    revenueCents: currentYearRevenueCents,
    ratio: currentYearRevenueCents / limit,
    warn: currentYearRevenueCents >= limit * k.warnRatio,
    exceeded: currentYearRevenueCents > limit,
    priorYearExceeded: priorExceeded,
  };
}

// ---- Document hash ----------------------------------------------------------------

export function documentPayload(inv, lines) {
  return {
    kind: inv.kind,
    number: inv.number,
    issueDate: inv.issueDate,
    serviceDateFrom: inv.serviceDateFrom,
    serviceDateTo: inv.serviceDateTo,
    currency: inv.currency,
    language: inv.language,
    seller: inv.sellerSnapshot,
    customer: inv.customerSnapshot,
    taxMode: inv.taxMode,
    zeroRateReason: inv.zeroRateReason,
    cancelsInvoiceId: inv.cancelsInvoiceId,
    lines: lines.map((l) => ({
      position: l.position, description: l.description, quantity: Number(l.quantity), unit: l.unit,
      unitPriceCents: l.unitPriceCents, vatRate: Number(l.vatRate), discountPercent: Number(l.discountPercent), netCents: l.netCents,
    })),
    discountCents: inv.discountCents,
    netCents: inv.netCents,
    vatCents: inv.vatCents,
    grossCents: inv.grossCents,
    rates: inv.rates,
    notes: inv.notes,
    paymentTermDays: inv.paymentTermDays,
    dueDate: inv.dueDate,
  };
}

function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// ---- Workflows -------------------------------------------------------------------

async function loadForUpdate(companyId, id, transaction) {
  const inv = await SalesInvoice.findOne({
    where: { id, companyId },
    include: [{ model: SalesInvoiceLine, as: "lines" }],
    order: [[{ model: SalesInvoiceLine, as: "lines" }, "position", "ASC"]],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!inv) throw new HttpError(404, "not_found");
  return inv;
}

export async function issueInvoice({ company, user, id }) {
  return sequelize.transaction(async (t) => {
    const inv = await loadForUpdate(company.id, id, t);
    if (inv.status !== "draft") throw new HttpError(409, "already_issued");
    const profile = getProfile(company);
    if (profile.exportOnly) throw new HttpError(422, "legal_form_export_only");

    const missing = missingRequiredFields(company);
    if (missing.length) throw new HttpError(422, "company_profile_incomplete", { missing });

    const customer = inv.customerId ? await Customer.findOne({ where: { id: inv.customerId, companyId: company.id }, transaction: t }) : null;
    const issueDate = inv.issueDate || new Date().toISOString().slice(0, 10);
    const seller = sellerSnapshot(company);
    const cust = customerSnapshot(customer);
    const lines = inv.lines;

    const totals = computeInvoiceTotals(
      lines.map((l) => ({ quantity: l.quantity, unitPriceCents: l.unitPriceCents, vatRate: l.vatRate, discountPercent: l.discountPercent })),
      { kleinunternehmer: profile.kleinunternehmer, documentDiscountCents: inv.discountCents }
    );

    const draftView = { ...inv.get({ plain: true }), issueDate, currency: inv.currency };
    const checks = mandatoryChecklist({ invoice: draftView, seller, customer: cust, lines, totals, company, willAssignNumber: true });
    const failed = checks.filter((c) => !c.ok).map((c) => c.key);
    if (failed.length) throw new HttpError(422, "invoice_mandatory_fields_missing", { missing: failed });

    if (profile.kleinunternehmer && inv.kind === "invoice") {
      const year = Number(issueDate.slice(0, 4));
      const revenue = await revenueForYear(company.id, year, { transaction: t });
      const status = kleinunternehmerStatus(company, revenue + totals.grossCents, year);
      if (status?.exceeded || status?.priorYearExceeded) {
        throw new HttpError(422, "kleinunternehmer_limit_exceeded", status);
      }
    }

    const fiscalYear = fiscalYearOf(issueDate, company.fiscalYearStartMonth);
    const seq = await nextSequence(company.id, "invoice", fiscalYear, t);
    const number = companyInvoiceNumber(company, fiscalYear, seq);

    const updates = {
      status: "issued",
      number,
      seq,
      fiscalYear,
      issueDate,
      dueDate: addDays(issueDate, inv.paymentTermDays),
      sellerSnapshot: seller,
      customerSnapshot: cust,
      taxMode: company.taxMode,
      subtotalCents: totals.subtotalCents,
      netCents: totals.netCents,
      vatCents: totals.vatCents,
      grossCents: totals.grossCents,
      rates: totals.rates,
      issuedAt: new Date(),
      issuedBy: user.id,
    };
    // line nets may change (Kleinunternehmer => 0 %): persist recomputed values before freezing
    for (const [i, l] of lines.entries()) {
      await l.update({ netCents: totals.lines[i].netCents, vatRate: totals.lines[i].vatRate }, { transaction: t });
    }
    // contentHash is computed over the final document data
    const payload = documentPayload({ ...inv.get({ plain: true }), ...updates }, lines);
    updates.contentHash = sha256(canonicalJson(payload));

    // set everything in one update while status is still "draft" (immutability hook allows it)
    await inv.update(updates, { transaction: t });
    await appendAudit({
      companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id,
      action: "issue", changes: { number, grossCents: totals.grossCents, contentHash: updates.contentHash },
    }, t);
    return inv;
  });
}

export async function markInvoicePaid({ company, user, id, paidAt }) {
  return sequelize.transaction(async (t) => {
    const inv = await loadForUpdate(company.id, id, t);
    // money paid back for a cancelled paid invoice is recorded with recordRefund()
    if (inv.kind === "credit_note") throw new HttpError(409, "use_record_refund");
    if (inv.status !== "issued") throw new HttpError(409, "invalid_status");
    if (paidAt < inv.issueDate && inv.kind === "invoice") {
      // prepayments are allowed but must be explicit: keep simple and reject
      throw new HttpError(422, "paid_before_issue_date");
    }
    await inv.update({ status: "paid", paidAt }, { transaction: t });

    // EÜR: income is recorded at payment (Zufluss). One booking per VAT rate.
    const profile = getProfile(company);
    for (const r of inv.rates) {
      const category = profile.kleinunternehmer ? "revenue_kleinunternehmer"
        : r.rate === 0 ? "revenue_exempt" : r.rate < 10 ? "revenue_7" : "revenue";
      await Booking.create({
        companyId: company.id,
        type: "income",
        category,
        title: `${inv.kind === "credit_note" ? "Gutschrift/Storno" : "Rechnung"} ${inv.number}`.slice(0, 200),
        counterparty: inv.customerSnapshot?.name || null,
        docDate: inv.issueDate,
        paymentDate: paidAt,
        // credit notes carry negative rates already => negative (refund) booking
        grossCents: r.grossCents,
        netCents: r.netCents,
        vatCents: r.vatCents,
        vatRate: r.rate,
        salesInvoiceId: inv.id,
        createdBy: user.id,
      }, { transaction: t });
    }
    await appendAudit({
      companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id,
      action: "mark_paid", changes: { paidAt },
    }, t);
    return inv;
  });
}

/** Cancel an issued invoice by creating a linked cancellation invoice (Stornorechnung). */
/**
 * refund (required when the invoice was paid): { refunded: true, refundDate } creates
 * reversal bookings dated at the refund date (cash principle); { refunded: false } keeps
 * the income booking and marks the credit note "refund open" until recordRefund().
 */
export async function cancelInvoice({ company, user, id, reason, refund }) {
  return sequelize.transaction(async (t) => {
    const inv = await loadForUpdate(company.id, id, t);
    if (!["issued", "paid"].includes(inv.status) || inv.kind !== "invoice") throw new HttpError(409, "invalid_status");
    if (inv.cancelledByInvoiceId) throw new HttpError(409, "already_cancelled");
    const today = new Date().toISOString().slice(0, 10);
    const wasPaid = inv.status === "paid";
    if (wasPaid) {
      if (!refund || typeof refund.refunded !== "boolean") throw new HttpError(422, "refund_decision_required");
      if (refund.refunded) checkRefundDate(refund.refundDate, inv.paidAt, today);
    }

    const fiscalYear = fiscalYearOf(today, company.fiscalYearStartMonth);
    const seq = await nextSequence(company.id, "invoice", fiscalYear, t);
    const number = companyInvoiceNumber(company, fiscalYear, seq);
    const neg = (v) => -Math.abs(v);

    const credit = await SalesInvoice.create({
      companyId: company.id,
      kind: "credit_note",
      status: "issued",
      number,
      seq,
      fiscalYear,
      cancelsInvoiceId: inv.id,
      customerId: inv.customerId,
      customerSnapshot: inv.customerSnapshot,
      sellerSnapshot: inv.sellerSnapshot,
      issueDate: today,
      serviceDateFrom: inv.serviceDateFrom,
      serviceDateTo: inv.serviceDateTo,
      currency: inv.currency,
      language: inv.language,
      paymentTermDays: 0,
      dueDate: today,
      taxMode: inv.taxMode,
      zeroRateReason: inv.zeroRateReason,
      smallAmount: inv.smallAmount,
      subtotalCents: neg(inv.subtotalCents),
      discountCents: neg(inv.discountCents),
      netCents: neg(inv.netCents),
      vatCents: neg(inv.vatCents),
      grossCents: neg(inv.grossCents),
      rates: inv.rates.map((r) => ({ rate: r.rate, netCents: neg(r.netCents), vatCents: neg(r.vatCents), grossCents: neg(r.grossCents) })),
      notes: [`Stornorechnung zu Rechnung Nr. ${inv.number} vom ${inv.issueDate}.`, reason].filter(Boolean).join(" "),
      issuedAt: new Date(),
      createdBy: user.id,
      issuedBy: user.id,
      refundStatus: wasPaid ? "open" : null,
    }, { transaction: t });

    const creditLines = [];
    for (const l of inv.lines) {
      creditLines.push(await SalesInvoiceLine.create({
        invoiceId: credit.id, position: l.position, description: l.description, quantity: -Number(l.quantity),
        unit: l.unit, unitPriceCents: l.unitPriceCents, vatRate: l.vatRate, discountPercent: l.discountPercent,
        netCents: neg(l.netCents),
      }, { transaction: t }));
    }
    const hash = sha256(canonicalJson(documentPayload(credit.get({ plain: true }), creditLines)));
    await sequelize.query("UPDATE `SalesInvoices` SET contentHash = ? WHERE id = ?", { replacements: [hash, credit.id], transaction: t });
    await credit.reload({ transaction: t }); // picks up contentHash without marking it as changed

    await inv.update({ status: "cancelled", cancelledByInvoiceId: credit.id }, { transaction: t });
    await appendAudit({
      companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id,
      action: "cancel", changes: { creditNoteId: credit.id, creditNoteNumber: number, reason: reason || null, refund: wasPaid ? refund : null },
    }, t);
    if (wasPaid && refund.refunded) await applyRefund({ company, user, credit, original: inv, refundDate: refund.refundDate, t });
    return credit;
  });
}

function checkRefundDate(refundDate, paidAt, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(refundDate || ""))) {
    throw new HttpError(400, "validation_failed", [{ path: "refundDate", message: "invalid_date" }]);
  }
  if (refundDate > today) throw new HttpError(400, "validation_failed", [{ path: "refundDate", message: "refund_date_in_future" }]);
  if (paidAt && refundDate < paidAt) throw new HttpError(400, "validation_failed", [{ path: "refundDate", message: "refund_before_payment" }]);
}

/** Reverse the income bookings of the original invoice at the refund date. */
async function applyRefund({ company, user, credit, original, refundDate, t }) {
  const incomes = await Booking.findAll({
    where: { companyId: company.id, salesInvoiceId: original.id, status: "active" }, transaction: t, lock: t.LOCK.UPDATE,
  });
  for (const b of incomes) {
    const rev = await Booking.create({
      companyId: company.id,
      type: b.type,
      category: b.category,
      title: `Erstattung zu Rechnung ${original.number} (Storno ${credit.number})`.slice(0, 200),
      counterparty: b.counterparty,
      docDate: credit.issueDate,
      paymentDate: refundDate,
      grossCents: -Number(b.grossCents),
      netCents: -Number(b.netCents),
      vatCents: -Number(b.vatCents),
      vatRate: b.vatRate,
      vatReason: b.vatReason,
      salesInvoiceId: credit.id,
      status: "reversal",
      reversesBookingId: b.id,
      createdBy: user.id,
    }, { transaction: t });
    await b.update({ status: "reversed", reversedByBookingId: rev.id }, { transaction: t });
  }
  await credit.update({ status: "paid", paidAt: refundDate, refundStatus: "refunded", refundedAt: refundDate }, { transaction: t });
  await appendAudit({
    companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: credit.id,
    action: "record_refund", changes: { refundDate, reversedBookings: incomes.map((b) => b.id) },
  }, t);
}

/** Record the refund for a credit note whose refund is still open. */
export async function recordRefund({ company, user, id, refundDate }) {
  return sequelize.transaction(async (t) => {
    const credit = await loadForUpdate(company.id, id, t);
    if (credit.kind !== "credit_note" || credit.refundStatus !== "open") throw new HttpError(409, "no_open_refund");
    const original = await SalesInvoice.findOne({ where: { id: credit.cancelsInvoiceId, companyId: company.id }, transaction: t });
    checkRefundDate(refundDate, original?.paidAt, new Date().toISOString().slice(0, 10));
    await applyRefund({ company, user, credit, original, refundDate, t });
    return credit;
  });
}

/** Change the payment date of a paid invoice; its income bookings follow (unless locked). */
export async function changePaymentDate({ company, user, id, paidAt }) {
  return sequelize.transaction(async (t) => {
    const inv = await loadForUpdate(company.id, id, t);
    if (inv.kind !== "invoice" || inv.status !== "paid") throw new HttpError(409, "invalid_status");
    if (paidAt < inv.issueDate) throw new HttpError(422, "paid_before_issue_date");
    const bookings = await Booking.findAll({ where: { companyId: company.id, salesInvoiceId: inv.id, status: "active" }, transaction: t });
    if (bookings.some((b) => b.lockedAt)) throw new HttpError(409, "booking_locked");
    const before = inv.paidAt;
    await inv.update({ paidAt }, { transaction: t });
    for (const b of bookings) await b.update({ paymentDate: paidAt }, { transaction: t });
    await appendAudit({
      companyId: company.id, userId: user.id, userEmail: user.email, entity: "invoice", entityId: inv.id,
      action: "change_payment_date", changes: { paidAt: { from: before, to: paidAt }, bookings: bookings.map((b) => b.id) },
    }, t);
    return inv;
  });
}

export async function logoUrlFor(company) {
  if (!company.logoUploadId) return null;
  const u = await Upload.findOne({ where: { id: company.logoUploadId, companyId: company.id } });
  return u ? `/api/uploads/${u.storageKey}` : null;
}
