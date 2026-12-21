"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLanguage } from "./LanguageContext";
import { useCompany } from "./CompanyContext";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, Notice, Spinner } from "./ui";
import { api } from "../lib/client";
import { computeInvoiceTotals, parseAmountToCents } from "../lib/money";
import { currencyDigits } from "../lib/currency";
import { fmtMoney, fmtDate, minorToInput, todayIso } from "../lib/format";

const DOC_LANGS = ["de", "en", "fr", "ar", "uk", "ru"];
const STATUS_COLOR = { draft: "slate", issued: "yellow", paid: "green", cancelled: "red" };
const newLine = (rate) => ({ description: "", quantity: "1", unit: "Stk.", unitPrice: "", vatRate: rate, discountPercent: "0" });

export default function InvoiceEditor({ id }) {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const router = useRouter();
  const [inv, setInv] = useState(null);
  const [form, setForm] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [paidAt, setPaidAt] = useState(todayIso());
  const [cancelReason, setCancelReason] = useState("");
  const [refunded, setRefunded] = useState(null); // paid invoice: was the money paid back?
  const [refundDate, setRefundDate] = useState(todayIso());
  const [newPaidAt, setNewPaidAt] = useState("");

  const cur = company?.currency || "EUR";
  const digits = currencyDigits(cur);
  const p = company?.profile;
  const defaultRate = p ? (p.vatEnabled ? p.vatRates[0] : 0) : 19;

  const toForm = useCallback((i) => ({
    customerId: i.customerId || "",
    issueDate: i.issueDate || "",
    serviceDateFrom: i.serviceDateFrom || "",
    serviceDateTo: i.serviceDateTo || "",
    language: i.language || "de",
    paymentTermDays: i.paymentTermDays ?? 14,
    zeroRateReason: i.zeroRateReason || "",
    smallAmount: !!i.smallAmount,
    notes: i.notes || "",
    discount: i.discountCents ? minorToInput(i.discountCents, cur) : "",
    lines: (i.lines || []).map((l) => ({
      description: l.description, quantity: String(Number(l.quantity)), unit: l.unit,
      unitPrice: minorToInput(l.unitPriceCents, cur), vatRate: Number(l.vatRate), discountPercent: String(Number(l.discountPercent)),
    })),
  }), [cur]);

  useEffect(() => {
    if (!company) return;
    api("/api/customers").then((c) => setCustomers(c.filter((x) => !x.archived))).catch(() => {});
    if (id) {
      api(`/api/invoices/${id}`).then((i) => { setInv(i); setForm(toForm(i)); }).catch(setError);
    } else {
      setForm({
        customerId: "", issueDate: todayIso(), serviceDateFrom: todayIso(), serviceDateTo: "", language: company.documentLanguage || "de",
        paymentTermDays: company.paymentTermDays ?? 14, zeroRateReason: "", smallAmount: false, notes: "", discount: "", lines: [newLine(defaultRate)],
      });
    }
  }, [company, id, toForm, defaultRate]);

  const totals = useMemo(() => {
    if (!form) return null;
    const lines = form.lines.map((l) => ({
      quantity: Number(String(l.quantity).replace(",", ".")) || 0,
      unitPriceCents: parseAmountToCents(l.unitPrice || "0", digits) ?? 0,
      vatRate: Number(l.vatRate), discountPercent: Number(l.discountPercent) || 0,
    }));
    return computeInvoiceTotals(lines, { kleinunternehmer: p?.kleinunternehmer, documentDiscountCents: parseAmountToCents(form.discount || "0", digits) ?? 0 });
  }, [form, digits, p]);

  if (!company || !form) return error ? <ErrorBox error={error} /> : <Spinner />;

  const canWrite = ["owner", "bookkeeper"].includes(company.role);
  const editable = canWrite && (!inv || inv.status === "draft");
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setLine = (i, k, v) => setForm((f) => ({ ...f, lines: f.lines.map((l, j) => (j === i ? { ...l, [k]: v } : l)) }));
  const hasZero = form.lines.some((l) => Number(l.vatRate) === 0);
  const m = (c) => fmtMoney(c, cur, language);

  const payload = () => ({
    ...form,
    customerId: form.customerId ? Number(form.customerId) : null,
    paymentTermDays: Number(form.paymentTermDays),
    discount: form.discount || undefined,
    zeroRateReason: hasZero ? form.zeroRateReason || null : null,
    lines: form.lines.map((l) => ({ ...l, quantity: String(l.quantity).replace(",", "."), vatRate: Number(l.vatRate), discountPercent: Number(l.discountPercent) || 0 })),
  });

  const run = async (fn) => {
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e); } finally { setBusy(false); }
  };

  const saveDraft = () => run(async () => {
    const saved = id
      ? await api(`/api/invoices/${id}`, { method: "PUT", body: payload() })
      : await api("/api/invoices", { method: "POST", body: payload() });
    if (!id) router.replace(`/invoices/${saved.id}`);
    else { setInv(saved); setForm(toForm(saved)); }
  });

  const issue = () => run(async () => {
    if (!confirm(t("confirm_issue"))) return;
    await api(`/api/invoices/${id}`, { method: "PUT", body: payload() });
    await api(`/api/invoices/${id}/issue`, { method: "POST", body: {} });
    const fresh = await api(`/api/invoices/${id}`);
    setInv(fresh); setForm(toForm(fresh));
  });

  const discard = () => run(async () => {
    if (!confirm(t("confirm_discard"))) return;
    await api(`/api/invoices/${id}`, { method: "DELETE" });
    router.replace("/invoices");
  });

  const markPaid = () => run(async () => {
    await api(`/api/invoices/${id}/pay`, { method: "POST", body: { paidAt } });
    setInv(await api(`/api/invoices/${id}`));
  });

  const cancel = () => run(async () => {
    const paid = inv.status === "paid";
    if (paid && refunded === null) throw Object.assign(new Error("refund_decision_required"), { code: "refund_decision_required" });
    if (!confirm(t("confirm_cancel_invoice"))) return;
    const body = { reason: cancelReason || undefined, ...(paid ? { refunded, refundDate: refunded ? refundDate : undefined } : {}) };
    const r = await api(`/api/invoices/${id}/cancel`, { method: "POST", body });
    router.push(`/invoices/${r.creditNoteId}`);
  });

  const recordRefund = () => run(async () => {
    await api(`/api/invoices/${id}/refund`, { method: "POST", body: { refundDate } });
    setInv(await api(`/api/invoices/${id}`));
  });

  const changePaidAt = () => run(async () => {
    await api(`/api/invoices/${id}/pay`, { method: "PUT", body: { paidAt: newPaidAt } });
    setInv(await api(`/api/invoices/${id}`));
    setNewPaidAt("");
  });

  const title = inv?.number
    ? `${inv.kind === "credit_note" ? t("credit_note") : t("invoice")} ${inv.number}`
    : id ? `${t("draft")} #${id}` : t("new_invoice");

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <PageHeader title={title} subtitle={inv ? <Badge color={STATUS_COLOR[inv.status]}>{t(`st_${inv.status}`)}</Badge> : t("invoice_editor_desc")}>
        <Link href="/invoices" className="px-5 py-2.5 rounded-xl font-bold text-sm bg-white/5 text-white border border-white/10">{t("back")}</Link>
        {inv && inv.status !== "draft" && (
          <>
            <a href={`/print/invoice/${inv.id}`} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-xl font-bold text-sm bg-blue-500 text-white">{t("print")}</a>
            {inv.kind === "invoice" && !p.freeMode && <a href={`/api/invoices/${inv.id}/xrechnung`} className="px-5 py-2.5 rounded-xl font-bold text-sm bg-white/5 text-white border border-white/10">XRechnung (XML)</a>}
          </>
        )}
      </PageHeader>

      {p.kleinunternehmer && <Notice color="blue">{t("ku_invoice_notice")}</Notice>}
      {p.freeMode && <Notice color="blue">{t("notice_country_unsupported")}</Notice>}
      {company.missingFields.length > 0 && editable && (
        <Notice>{t("missing_fields_before_invoicing")}: {company.missingFields.map((f) => t(`field_${f}`)).join(", ")} – <Link className="underline" href="/settings">{t("settings")}</Link></Notice>
      )}

      <Card>
        <fieldset disabled={!editable} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Field label={t("customer")} htmlFor="inv-cust" required={!form.smallAmount} hint={customers.length === 0 ? t("no_customers_hint") : null}>
              <select id="inv-cust" className={inputCls} value={form.customerId} onChange={(e) => set("customerId", e.target.value)}>
                <option value="" className="bg-[#05070A]">–</option>
                {customers.map((c) => <option key={c.id} value={c.id} className="bg-[#05070A]">{c.name}</option>)}
              </select>
            </Field>
            <Field label={t("issue_date")} htmlFor="inv-date" hint={t("issue_date_hint")}>
              <input id="inv-date" type="date" className={inputCls} value={form.issueDate} onChange={(e) => set("issueDate", e.target.value)} />
            </Field>
            <Field label={t("doc_language")} htmlFor="inv-lang" hint={t("doc_language_hint")}>
              <select id="inv-lang" className={inputCls} value={form.language} onChange={(e) => set("language", e.target.value)}>
                {DOC_LANGS.map((l) => <option key={l} value={l} className="bg-[#05070A]">{t(`lang_${l}`)}</option>)}
              </select>
            </Field>
            <Field label={t("service_date_from")} htmlFor="inv-sf" required={!form.smallAmount}>
              <input id="inv-sf" type="date" className={inputCls} value={form.serviceDateFrom} onChange={(e) => set("serviceDateFrom", e.target.value)} />
            </Field>
            <Field label={t("service_date_to")} htmlFor="inv-st" hint={t("service_period_hint")}>
              <input id="inv-st" type="date" className={inputCls} value={form.serviceDateTo} onChange={(e) => set("serviceDateTo", e.target.value)} />
            </Field>
            <Field label={t("field_paymentTermDays")} htmlFor="inv-term">
              <input id="inv-term" type="number" min={0} max={365} className={inputCls} value={form.paymentTermDays} onChange={(e) => set("paymentTermDays", e.target.value)} />
            </Field>
          </div>

          <div className="space-y-3">
            <h2 className="font-bold text-white">{t("line_items")}</h2>
            {form.lines.map((l, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-end bg-white/[0.02] p-3 rounded-2xl border border-white/5">
                <Field label={i === 0 ? t("description") : null} className="col-span-12 md:col-span-4">
                  <input aria-label={t("description")} className={inputCls} value={l.description} onChange={(e) => setLine(i, "description", e.target.value)} maxLength={1000} />
                </Field>
                <Field label={i === 0 ? t("qty") : null} className="col-span-3 md:col-span-1">
                  <input aria-label={t("qty")} inputMode="decimal" className={inputCls} value={l.quantity} onChange={(e) => setLine(i, "quantity", e.target.value)} />
                </Field>
                <Field label={i === 0 ? t("unit") : null} className="col-span-3 md:col-span-1">
                  <input aria-label={t("unit")} className={inputCls} value={l.unit} onChange={(e) => setLine(i, "unit", e.target.value)} maxLength={32} />
                </Field>
                <Field label={i === 0 ? t("unit_price_net") : null} className="col-span-6 md:col-span-2">
                  <input aria-label={t("unit_price_net")} inputMode="decimal" className={inputCls} value={l.unitPrice} onChange={(e) => setLine(i, "unitPrice", e.target.value)} placeholder="0,00" />
                </Field>
                <Field label={i === 0 ? t("vat_rate") : null} className="col-span-4 md:col-span-1">
                  <select aria-label={t("vat_rate")} className={inputCls} value={l.vatRate} onChange={(e) => setLine(i, "vatRate", Number(e.target.value))} disabled={!p.vatEnabled}>
                    {(p.vatEnabled ? p.vatRates : [0]).map((r) => <option key={r} value={r} className="bg-[#05070A]">{r} %</option>)}
                  </select>
                </Field>
                <Field label={i === 0 ? t("discount_pct") : null} className="col-span-4 md:col-span-1">
                  <input aria-label={t("discount_pct")} inputMode="decimal" className={inputCls} value={l.discountPercent} onChange={(e) => setLine(i, "discountPercent", e.target.value)} />
                </Field>
                <div className="col-span-3 md:col-span-1 text-end text-white font-bold py-3">{m(totals.lines[i]?.netCents || 0)}</div>
                <div className="col-span-1 text-end">
                  {editable && form.lines.length > 1 && (
                    <button type="button" aria-label={t("remove_line")} onClick={() => set("lines", form.lines.filter((_, j) => j !== i))} className="text-red-400 hover:text-red-300 p-2">✕</button>
                  )}
                </div>
              </div>
            ))}
            {editable && <Button variant="secondary" onClick={() => set("lines", [...form.lines, newLine(defaultRate)])}>+ {t("add_line")}</Button>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              {p.vatEnabled && p.supported && hasZero && (
                <Field label={t("zero_rate_reason")} htmlFor="inv-zero" required>
                  <select id="inv-zero" className={inputCls} value={form.zeroRateReason} onChange={(e) => set("zeroRateReason", e.target.value)}>
                    <option value="" className="bg-[#05070A]">–</option>
                    {p.zeroRateReasons.map((r) => <option key={r} value={r} className="bg-[#05070A]">{t(`zr_${r}`)}</option>)}
                  </select>
                </Field>
              )}
              <Field label={t("document_discount")} htmlFor="inv-disc">
                <input id="inv-disc" inputMode="decimal" className={inputCls} value={form.discount} onChange={(e) => set("discount", e.target.value)} placeholder="0,00" />
              </Field>
              {p.supported && (
                <label className="flex items-start gap-2 text-sm text-slate-300">
                  <input type="checkbox" className="mt-1" checked={form.smallAmount} onChange={(e) => set("smallAmount", e.target.checked)} />
                  <span>{t("small_amount_invoice")}</span>
                </label>
              )}
              <Field label={t("notes")} htmlFor="inv-notes">
                <textarea id="inv-notes" className={`${inputCls} h-24`} value={form.notes} onChange={(e) => set("notes", e.target.value)} maxLength={2000} />
              </Field>
            </div>
            <div className="bg-white/[0.03] rounded-2xl p-5 space-y-2 text-sm h-fit">
              {totals.discountCents > 0 && <Row label={t("subtotal")} value={m(totals.subtotalCents)} />}
              {totals.discountCents > 0 && <Row label={t("document_discount")} value={`− ${m(totals.discountCents)}`} />}
              <Row label={t("net_amount")} value={m(totals.netCents)} />
              {!p.kleinunternehmer && totals.rates.map((r) => (
                <Row key={r.rate} label={`${p.supported ? t("vat") : company.taxLabel || t("vat")} ${r.rate} % ${t("on")} ${m(r.netCents)}`} value={m(r.vatCents)} />
              ))}
              <div className="border-t border-white/10 pt-2"><Row label={t("gross_amount")} value={m(totals.grossCents)} strong /></div>
            </div>
          </div>
        </fieldset>

        {inv?.checklist && (
          <div className="mt-6">
            <h3 className="font-bold text-white mb-2">{t("mandatory_checklist")}</h3>
            <ul className="grid md:grid-cols-2 gap-1 text-sm">
              {inv.checklist.map((c) => (
                <li key={c.key} className={c.ok ? "text-green-400" : "text-red-400"}>{c.ok ? "✓" : "✗"} {t(`chk_${c.key}`)}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 space-y-4">
          <ErrorBox error={error} />
          {editable && (
            <div className="flex flex-wrap gap-3">
              <Button onClick={saveDraft} disabled={busy}>{t("save_draft")}</Button>
              {id && <Button variant="success" onClick={issue} disabled={busy}>{t("issue_invoice")}</Button>}
              {id && <Button variant="danger" onClick={discard} disabled={busy}>{t("discard_draft")}</Button>}
            </div>
          )}
          {inv && inv.status === "issued" && inv.kind === "invoice" && canWrite && (
            <div className="flex flex-wrap gap-3 items-end">
              <Field label={t("paid_at")} htmlFor="paid-at">
                <input id="paid-at" type="date" className={inputCls} value={paidAt} onChange={(e) => setPaidAt(e.target.value)} />
              </Field>
              <Button variant="success" onClick={markPaid} disabled={busy}>{t("mark_paid")}</Button>
            </div>
          )}
          {inv && inv.status === "paid" && inv.kind === "invoice" && canWrite && (
            <div className="flex flex-wrap gap-3 items-end">
              <Field label={t("change_payment_date")} htmlFor="new-paid-at" hint={t("change_payment_date_hint")}>
                <input id="new-paid-at" type="date" className={inputCls} value={newPaidAt} onChange={(e) => setNewPaidAt(e.target.value)} />
              </Field>
              <Button variant="secondary" onClick={changePaidAt} disabled={busy || !newPaidAt}>{t("save")}</Button>
            </div>
          )}
          {inv && inv.kind === "credit_note" && inv.refundStatus === "open" && canWrite && (
            <div className="space-y-3">
              <Notice>{t("refund_open_notice")}</Notice>
              <div className="flex flex-wrap gap-3 items-end">
                <Field label={t("refund_date")} htmlFor="refund-date">
                  <input id="refund-date" type="date" className={inputCls} value={refundDate} onChange={(e) => setRefundDate(e.target.value)} />
                </Field>
                <Button variant="success" onClick={recordRefund} disabled={busy}>{t("record_refund")}</Button>
              </div>
            </div>
          )}
          {inv && ["issued", "paid"].includes(inv.status) && inv.kind === "invoice" && canWrite && (
            <div className="space-y-3 rounded-2xl border border-red-500/20 p-4">
              <Field label={t("cancel_reason")} htmlFor="cancel-reason">
                <input id="cancel-reason" className={inputCls} value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={500} />
              </Field>
              {inv.status === "paid" && (
                <fieldset className="space-y-2 text-sm text-slate-300">
                  <legend className="font-bold text-white mb-1">{t("refund_question")}</legend>
                  <label className="flex items-center gap-2">
                    <input type="radio" name="refunded" checked={refunded === true} onChange={() => setRefunded(true)} className="accent-yellow-500" /> {t("refund_yes")}
                  </label>
                  {refunded === true && (
                    <Field label={t("refund_date")} htmlFor="cancel-refund-date" className="ps-6">
                      <input id="cancel-refund-date" type="date" className={inputCls} value={refundDate} onChange={(e) => setRefundDate(e.target.value)} />
                    </Field>
                  )}
                  <label className="flex items-center gap-2">
                    <input type="radio" name="refunded" checked={refunded === false} onChange={() => setRefunded(false)} className="accent-yellow-500" /> {t("refund_no")}
                  </label>
                </fieldset>
              )}
              <Button variant="danger" onClick={cancel} disabled={busy}>{t("cancel_invoice")}</Button>
            </div>
          )}
          {inv && inv.status !== "draft" && (
            <div className="text-xs text-slate-500 space-y-1">
              <p>{t("immutable_notice")}</p>
              {inv.issuedAt && <p>{t("issued_at")}: {new Date(inv.issuedAt).toISOString()}</p>}
              {inv.contentHash && <p className="font-mono break-all">SHA-256: {inv.contentHash}</p>}
              {inv.paidAt && <p>{inv.kind === "credit_note" ? t("refund_date") : t("paid_at")}: {fmtDate(inv.paidAt, language)}</p>}
              {inv.cancelsInvoiceId && <p><Link className="underline" href={`/invoices/${inv.cancelsInvoiceId}`}>{t("original_invoice")}</Link></p>}
              {inv.cancelledByInvoiceId && <p><Link className="underline" href={`/invoices/${inv.cancelledByInvoiceId}`}>{t("cancellation_invoice")}</Link></p>}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function Row({ label, value, strong }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "text-lg font-black text-white" : "text-slate-300"}`}>
      <span>{label}</span><span className="whitespace-nowrap">{value}</span>
    </div>
  );
}
