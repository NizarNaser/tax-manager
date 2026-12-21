"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { catLabel } from "../../utils/categories";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, EmptyState, Notice, Spinner } from "../../components/ui";
import { api } from "../../lib/client";
import { fmtMoney, fmtDate, minorToInput, todayIso } from "../../lib/format";

const emptyForm = () => ({
  type: "expense", category: "other", title: "", counterparty: "", docDate: todayIso(), paymentDate: todayIso(),
  amountMode: "gross", amount: "", vatRate: 19, vatReason: "", description: "", uploadId: null, receipt: null, confirmFutureDate: false,
});

function Bookings() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const params = useSearchParams();
  const [list, setList] = useState(null);
  const [filters, setFilters] = useState({ from: "", to: "", type: "", status: params.get("review") ? "needs_review" : "" });
  const [selected, setSelected] = useState([]);
  const [review, setReview] = useState({ vatRate: 19, vatReason: "" });
  const [form, setForm] = useState(params.get("new") ? emptyForm() : null);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [lockTo, setLockTo] = useState("");
  const [msg, setMsg] = useState(null);

  const canWrite = company && ["owner", "bookkeeper"].includes(company.role);
  const cur = company?.currency || "EUR";
  const p = company?.profile;

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (filters.from && filters.to) { q.set("from", filters.from); q.set("to", filters.to); }
    if (filters.type) q.set("type", filters.type);
    if (filters.status) q.set("status", filters.status);
    try { setList(await api(`/api/bookings?${q}`)); } catch (e) { setError(e); }
  }, [filters]);

  useEffect(() => { if (company) load(); }, [company, load]);

  if (!company || !list) return error ? <ErrorBox error={error} /> : <Spinner />;

  const rates = p.supported ? [19, 7, 0] : p.vatRates;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const startEdit = (b) => {
    setEditId(b.id);
    setForm({
      type: b.type, category: b.category, title: b.title, counterparty: b.counterparty || "", docDate: b.docDate,
      paymentDate: b.paymentDate || "", amountMode: "gross", amount: minorToInput(b.grossCents, cur),
      vatRate: Number(b.vatRate ?? 0), vatReason: b.vatReason || "", description: b.description || "", uploadId: b.uploadId,
      receipt: b.receiptUrl ? { url: b.receiptUrl, mime: b.receiptMime } : null, confirmFutureDate: false,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const upload = async (file) => {
    if (!file) return;
    setError(null);
    if (file.size > 5 * 1024 * 1024) { setError({ code: "file_too_large" }); return; }
    const fd = new FormData();
    fd.append("file", file);
    try {
      const up = await api("/api/uploads", { method: "POST", form: fd });
      setForm((f) => {
        const next = { ...f, uploadId: up.id, receipt: up };
        const e = up.einvoice;
        if (e) {
          if (e.seller && !f.counterparty) next.counterparty = e.seller;
          if (e.number && !f.title) next.title = `${t("invoice")} ${e.number}`;
          if (e.issueDate) next.docDate = e.issueDate.length === 8 ? `${e.issueDate.slice(0, 4)}-${e.issueDate.slice(4, 6)}-${e.issueDate.slice(6)}` : e.issueDate;
          if (e.gross) { next.amount = e.gross; next.amountMode = "gross"; }
          if (e.net && e.vat && Number(e.net) > 0) next.vatRate = Math.round((Number(e.vat) / Number(e.net)) * 100);
        }
        return next;
      });
    } catch (e) { setError(e); }
  };

  const save = async (e, confirmDuplicate = false) => {
    e?.preventDefault?.();
    setBusy(true); setError(null);
    const body = {
      type: form.type, category: form.category, title: form.title, counterparty: form.counterparty, docDate: form.docDate,
      paymentDate: form.paymentDate || null, amountMode: form.amountMode, amount: form.amount, vatRate: Number(form.vatRate),
      vatReason: needsReason ? form.vatReason || null : null,
      description: form.description, uploadId: form.uploadId, confirmFutureDate: form.confirmFutureDate, confirmDuplicate,
    };
    try {
      if (editId) await api(`/api/bookings/${editId}`, { method: "PUT", body });
      else await api("/api/bookings", { method: "POST", body });
      setForm(null); setEditId(null);
      await load();
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  // "link to this invoice instead": record the payment on the invoice (creates the income booking once)
  const linkInvoice = async (inv) => {
    setBusy(true); setError(null);
    try {
      await api(`/api/invoices/${inv.id}/pay`, { method: "POST", body: { paidAt: form.paymentDate || form.docDate } });
      setForm(null); setEditId(null);
      setMsg(t("linked_to_invoice_done").replace("{n}", inv.number));
      await load();
    } catch (err) { setError(err); } finally { setBusy(false); }
  };

  const submitReview = async () => {
    if (!selected.length || !confirm(t("confirm_review").replace("{n}", selected.length))) return;
    setError(null);
    try {
      const r = await api("/api/bookings/review", { method: "POST", body: { ids: selected, vatRate: Number(review.vatRate), vatReason: Number(review.vatRate) === 0 ? review.vatReason || null : null } });
      setMsg(t("reviewed_n").replace("{n}", r.updated));
      setSelected([]);
      await load();
    } catch (err) { setError(err); }
  };

  const reverse = async (b) => {
    if (!confirm(t("confirm_reverse"))) return;
    try { await api(`/api/bookings/${b.id}/reverse`, { method: "POST", body: {} }); await load(); } catch (e) { setError(e); }
  };

  const lock = async () => {
    if (!lockTo || !confirm(t("confirm_lock").replace("{d}", fmtDate(lockTo, language)))) return;
    try {
      const r = await api("/api/bookings/lock", { method: "POST", body: { to: lockTo } });
      setMsg(t("locked_n").replace("{n}", r.count)); await load();
    } catch (e) { setError(e); }
  };

  const futureError = error?.details?.some?.((d) => d.message === "future_date_requires_confirmation");
  const categories = p.categories[form?.type || "expense"];
  const zeroReasons = p.bookingZeroReasons || [];
  const needsReason = form && form.type === "income" && Number(form.vatRate) === 0 && p.vatEnabled && p.supported;
  const dupInvoices = error?.code === "possible_invoice_duplicate" ? error.details?.invoices || [] : [];
  const dupBookings = error?.code === "possible_duplicate_booking" ? error.details?.bookings || [] : [];
  const reviewMode = filters.status === "needs_review";

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <PageHeader title={t("bookings")} subtitle={t("bookings_desc")}>
        {canWrite && !form && <Button onClick={() => { setForm(emptyForm()); setEditId(null); }}>{t("new_booking")}</Button>}
      </PageHeader>

      {form && (
        <Card>
          <form onSubmit={save} className="space-y-5">
            <h2 className="text-lg font-bold text-white">{editId ? t("edit_booking") : t("new_booking")}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Field label={t("type")}>
                <div role="group" className="grid grid-cols-2 gap-2">
                  {["income", "expense"].map((ty) => (
                    <button key={ty} type="button" aria-pressed={form.type === ty}
                      onClick={() => setForm((f) => ({ ...f, type: ty, category: ty === "income" ? (p.kleinunternehmer ? "revenue_kleinunternehmer" : "revenue") : "other", vatRate: ty === "income" && !p.vatEnabled ? 0 : f.vatRate }))}
                      className={`py-3 rounded-xl font-bold border ${form.type === ty ? (ty === "income" ? "bg-green-500 text-black border-green-500" : "bg-red-500 text-white border-red-500") : "bg-white/5 text-slate-400 border-white/10"}`}>
                      {t(ty)}
                    </button>
                  ))}
                </div>
              </Field>
              <Field label={t("category")} htmlFor="b-cat" required>
                <select id="b-cat" className={inputCls} value={form.category} onChange={(e) => set("category", e.target.value)}>
                  {categories.map((c) => <option key={c} value={c} className="bg-[#05070A]">{catLabel(company, c, t)}</option>)}
                </select>
              </Field>
              <Field label={t("title")} htmlFor="b-title" required>
                <input id="b-title" className={inputCls} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} required />
              </Field>
              <Field label={t("counterparty")} htmlFor="b-cp">
                <input id="b-cp" className={inputCls} value={form.counterparty} onChange={(e) => set("counterparty", e.target.value)} maxLength={200} />
              </Field>
              <Field label={t("doc_date")} htmlFor="b-doc" required>
                <input id="b-doc" type="date" className={inputCls} value={form.docDate} onChange={(e) => set("docDate", e.target.value)} required />
              </Field>
              <Field label={t("payment_date")} htmlFor="b-pay" hint={t("payment_date_hint")}>
                <input id="b-pay" type="date" className={inputCls} value={form.paymentDate} onChange={(e) => set("paymentDate", e.target.value)} />
              </Field>
              <Field label={t("amount")} htmlFor="b-amount" required>
                <div className="flex gap-2">
                  <select aria-label={t("amount_mode")} className={`${inputCls} w-28`} value={form.amountMode} onChange={(e) => set("amountMode", e.target.value)}>
                    <option value="gross" className="bg-[#05070A]">{t("gross")}</option>
                    <option value="net" className="bg-[#05070A]">{t("net")}</option>
                  </select>
                  <input id="b-amount" inputMode="decimal" className={inputCls} value={form.amount} onChange={(e) => set("amount", e.target.value)} placeholder="0,00" required />
                </div>
              </Field>
              {(form.type === "expense" || p.vatEnabled) && (
                <Field label={p.supported ? t("vat_rate") : (company.taxLabel || t("vat_rate"))} htmlFor="b-rate"
                  hint={form.type === "expense" && p.kleinunternehmer ? t("ku_no_input_vat") : null}>
                  <select id="b-rate" className={inputCls} value={form.vatRate} onChange={(e) => set("vatRate", Number(e.target.value))}>
                    {rates.map((r) => <option key={r} value={r} className="bg-[#05070A]">{r} %</option>)}
                  </select>
                </Field>
              )}
              {needsReason && (
                <Field label={t("zero_rate_reason")} htmlFor="b-reason" required hint={t("zero_rate_reason_hint")}>
                  <select id="b-reason" className={inputCls} value={form.vatReason} onChange={(e) => set("vatReason", e.target.value)} required>
                    <option value="" className="bg-[#05070A]">–</option>
                    {zeroReasons.map((r) => <option key={r} value={r} className="bg-[#05070A]">{t(`zr_${r}`)}</option>)}
                  </select>
                </Field>
              )}
              <Field label={t("receipt")} htmlFor="b-file" hint={t("receipt_hint")}>
                <input id="b-file" type="file" accept="image/jpeg,image/png,application/pdf,.xml,application/xml,text/xml" className="text-sm text-slate-300" onChange={(e) => upload(e.target.files[0])} />
                {form.receipt && <a href={form.receipt.url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-400 underline block mt-1">{t("view_receipt")}</a>}
              </Field>
            </div>
            <Field label={t("description_opt")} htmlFor="b-desc">
              <textarea id="b-desc" className={`${inputCls} h-20`} value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={2000} />
            </Field>
            {futureError && (
              <label className="flex items-center gap-2 text-yellow-300 text-sm">
                <input type="checkbox" checked={form.confirmFutureDate} onChange={(e) => set("confirmFutureDate", e.target.checked)} />
                {t("confirm_future_date")}
              </label>
            )}
            {dupInvoices.length > 0 ? (
              <div className="rounded-2xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3 text-sm text-yellow-100" role="alert">
                <p className="font-bold">{t("dup_invoice_warning")}</p>
                <ul className="space-y-2">
                  {dupInvoices.map((inv) => (
                    <li key={inv.id} className="flex flex-wrap items-center gap-3">
                      <span className="font-mono">{inv.number}</span>
                      <span>{inv.customer}</span>
                      <span>{fmtDate(inv.issueDate, language)}</span>
                      <span className="font-bold">{fmtMoney(inv.grossCents, cur, language)}</span>
                      {inv.status === "issued"
                        ? <Button variant="success" className="!px-3 !py-1.5 text-xs" onClick={() => linkInvoice(inv)} disabled={busy}>{t("link_to_invoice")}</Button>
                        : <Badge color="green">{t("invoice_already_paid")}</Badge>}
                    </li>
                  ))}
                </ul>
                <Button variant="secondary" onClick={() => save(null, true)} disabled={busy}>{t("save_anyway")}</Button>
              </div>
            ) : dupBookings.length > 0 ? (
              <div className="rounded-2xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3 text-sm text-yellow-100" role="alert">
                <p className="font-bold">{t("dup_booking_warning")}</p>
                <ul>{dupBookings.map((b) => <li key={b.id}>#{b.id} · {b.title} · {fmtDate(b.docDate, language)} · {fmtMoney(b.grossCents, cur, language)}</li>)}</ul>
                <Button variant="secondary" onClick={() => save(null, true)} disabled={busy}>{t("save_anyway")}</Button>
              </div>
            ) : <ErrorBox error={error} />}
            <div className="flex gap-3">
              <Button type="submit" disabled={busy}>{busy ? t("saving") : t("save")}</Button>
              <Button variant="secondary" onClick={() => { setForm(null); setEditId(null); setError(null); }}>{t("cancel")}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="!p-5">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <Field label={t("from_date")} htmlFor="f-from"><input id="f-from" type="date" className={inputCls} value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} /></Field>
          <Field label={t("to_date")} htmlFor="f-to"><input id="f-to" type="date" className={inputCls} value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} /></Field>
          <Field label={t("type")} htmlFor="f-type">
            <select id="f-type" className={inputCls} value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })}>
              <option value="" className="bg-[#05070A]">{t("all")}</option>
              <option value="income" className="bg-[#05070A]">{t("income")}</option>
              <option value="expense" className="bg-[#05070A]">{t("expense")}</option>
            </select>
          </Field>
          <Field label={t("status")} htmlFor="f-status">
            <select id="f-status" className={inputCls} value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
              <option value="" className="bg-[#05070A]">{t("all")}</option>
              <option value="paid" className="bg-[#05070A]">{t("paid")}</option>
              <option value="open" className="bg-[#05070A]">{t("open")}</option>
              <option value="needs_review" className="bg-[#05070A]">{t("needs_review_filter")}</option>
            </select>
          </Field>
          {canWrite && (
            <div className="flex gap-2 items-end">
              <Field label={t("lock_until")} htmlFor="f-lock" className="flex-1"><input id="f-lock" type="date" className={inputCls} value={lockTo} onChange={(e) => setLockTo(e.target.value)} /></Field>
              <Button variant="secondary" onClick={lock} title={t("lock_hint")}>{t("lock")}</Button>
            </div>
          )}
        </div>
        {msg && <div className="mt-3"><Notice color="green">{msg}</Notice></div>}
      </Card>

      {!form && <ErrorBox error={error} />}

      {reviewMode && canWrite && list.length > 0 && (
        <Card className="!p-5 space-y-4">
          <h2 className="text-lg font-bold text-white">{t("review_title")}</h2>
          <p className="text-sm text-slate-400">{t("review_desc")}</p>
          <div className="flex flex-wrap gap-3 items-end">
            <Button variant="secondary" onClick={() => setSelected(selected.length === list.length ? [] : list.map((b) => b.id))}>
              {selected.length === list.length ? t("select_none") : t("select_all")}
            </Button>
            <Field label={t("vat_rate")} htmlFor="r-rate">
              <select id="r-rate" className={inputCls} value={review.vatRate} onChange={(e) => setReview({ ...review, vatRate: Number(e.target.value) })}>
                {rates.map((r) => <option key={r} value={r} className="bg-[#05070A]">{r} %</option>)}
              </select>
            </Field>
            {Number(review.vatRate) === 0 && p.supported && (
              <Field label={t("zero_rate_reason")} htmlFor="r-reason">
                <select id="r-reason" className={inputCls} value={review.vatReason} onChange={(e) => setReview({ ...review, vatReason: e.target.value })}>
                  <option value="" className="bg-[#05070A]">–</option>
                  {zeroReasons.map((r) => <option key={r} value={r} className="bg-[#05070A]">{t(`zr_${r}`)}</option>)}
                </select>
              </Field>
            )}
            <Button onClick={submitReview} disabled={!selected.length}>{t("apply_to_selected").replace("{n}", selected.length)}</Button>
          </div>
        </Card>
      )}

      {list.length === 0 ? (
        <EmptyState>{t("no_bookings")}</EmptyState>
      ) : (
        <div className="glass rounded-3xl border border-white/5 overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                {reviewMode && canWrite && <th className="p-4"><span className="sr-only">{t("select")}</span></th>}
                <th className="p-4 text-start">{t("doc_date")}</th>
                <th className="p-4 text-start">{t("payment_date")}</th>
                <th className="p-4 text-start">{t("title")}</th>
                <th className="p-4 text-start">{t("category")}</th>
                <th className="p-4 text-end">{t("gross")}</th>
                <th className="p-4 text-end">{p.supported ? t("vat") : company.taxLabel || t("vat")}</th>
                <th className="p-4 text-start">{t("receipt")}</th>
                <th className="p-4 text-start">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.map((b) => (
                <tr key={b.id} className={b.status !== "active" ? "opacity-60" : ""}>
                  {reviewMode && canWrite && (
                    <td className="p-4">
                      <input type="checkbox" aria-label={`${t("select")}: ${b.title}`} className="h-4 w-4 accent-yellow-500" checked={selected.includes(b.id)}
                        onChange={(e) => setSelected(e.target.checked ? [...selected, b.id] : selected.filter((x) => x !== b.id))} />
                    </td>
                  )}
                  <td className="p-4 whitespace-nowrap">{fmtDate(b.docDate, language)}</td>
                  <td className="p-4 whitespace-nowrap">{b.paymentDate ? fmtDate(b.paymentDate, language) : <Badge color="yellow">{t("open")}</Badge>}</td>
                  <td className="p-4">
                    <div className="font-bold text-white">{b.title}</div>
                    {b.counterparty && <div className="text-xs text-slate-500">{b.counterparty}</div>}
                    <div className="flex gap-1 mt-1 flex-wrap">
                      <Badge color={b.type === "income" ? "green" : "red"}>{t(b.type)}</Badge>
                      {b.legacy && <Badge color="yellow">{t("legacy")}</Badge>}
                      {b.needsReview && <Badge color="red">{t("needs_review_badge")}</Badge>}
                      {b.status === "reversed" && <Badge>{t("reversed")}</Badge>}
                      {b.status === "reversal" && <Badge>{t("reversal")}</Badge>}
                      {b.lockedAt && <Badge color="blue">{t("locked")}</Badge>}
                    </div>
                  </td>
                  <td className="p-4 text-slate-400">{catLabel(company, b.category, t)}</td>
                  <td className="p-4 text-end font-bold text-white whitespace-nowrap">{fmtMoney(b.grossCents, cur, language)}</td>
                  <td className="p-4 text-end text-slate-400 whitespace-nowrap">{b.vatRate === null ? "?" : `${fmtMoney(b.vatCents, cur, language)} (${Number(b.vatRate)} %)`}</td>
                  <td className="p-4">
                    {b.receiptUrl ? (
                      b.receiptMime?.startsWith("image/")
                        ? <a href={b.receiptUrl} target="_blank" rel="noopener noreferrer"><img src={b.receiptUrl} alt={`${t("receipt")}: ${b.title}`} className="w-10 h-10 object-cover rounded-lg border border-white/10" /></a>
                        : <a href={b.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 underline text-xs">{b.receiptMime === "application/pdf" ? "PDF" : "XML"}</a>
                    ) : <span className="text-slate-600 text-xs">–</span>}
                  </td>
                  <td className="p-4">
                    {canWrite && b.status === "active" && !b.salesInvoiceId && (
                      <div className="flex gap-2">
                        {!b.lockedAt && <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => startEdit(b)}>{t("edit")}</Button>}
                        <Button variant="danger" className="!px-3 !py-1.5 text-xs" onClick={() => reverse(b)}>{t("reverse")}</Button>
                      </div>
                    )}
                    {b.salesInvoiceId && (
                      <a href={`/invoices/${b.salesInvoiceId}`} className="text-xs text-blue-400 underline" title={t("linked_booking_hint")}>
                        {t("from_invoice")} {b.invoiceNumber}
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Spinner />}><Bookings /></Suspense>;
}
