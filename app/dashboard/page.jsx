"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { Card, PageHeader, Notice, Spinner, ErrorBox, Button, inputCls } from "../../components/ui";
import { api } from "../../lib/client";
import { fmtMoney, fmtDate, todayIso } from "../../lib/format";

export default function Dashboard() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [refundDates, setRefundDates] = useState({});
  const load = () => api("/api/dashboard").then(setData).catch(setError);

  useEffect(() => {
    if (!company) return;
    load();
  }, [company]);

  const recordRefund = async (id) => {
    setError(null);
    try {
      await api(`/api/invoices/${id}/refund`, { method: "POST", body: { refundDate: refundDates[id] || todayIso() } });
      await load();
    } catch (err) {
      setError(err);
    }
  };

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Spinner />;
  const c = data.company;
  const cur = c.currency;
  const m = (v) => fmtMoney(v, cur, language);
  const ku = data.kleinunternehmer;

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <PageHeader title={c.displayName || t("dashboard")} subtitle={`${t(`lf_${c.profile.legalForm}`)} · ${t(`tm_${c.taxMode}`)} · ${t("fiscal_year")} ${data.fiscalYear}`}>
        <Link href="/invoices/new" className="px-5 py-2.5 rounded-xl font-bold text-sm bg-[#F2B824] text-black">{t("new_invoice")}</Link>
        <Link href="/bookings?new=1" className="px-5 py-2.5 rounded-xl font-bold text-sm bg-white/5 text-white border border-white/10">{t("new_booking")}</Link>
      </PageHeader>

      <div className="space-y-3">
        {c.needsReview && <Notice>{t("needs_review")} <Link className="underline" href="/onboarding">{t("review_now")}</Link></Notice>}
        {data.counts.needsReview > 0 && (
          <Notice color="red">{t("needs_review_bookings").replace("{n}", data.counts.needsReview)} <Link className="underline font-bold" href="/bookings?review=1">{t("review_now")}</Link></Notice>
        )}
        {c.profile.freeMode && <Notice color="blue">{t("notice_country_unsupported")}</Notice>}
        {c.profile.exportOnly && <Notice color="red">{t("notice_ev_unsupported")}</Notice>}
        {!c.profile.euerAllowed && !c.profile.freeMode && <Notice color="blue">{t("notice_double_entry")}</Notice>}
        {c.missingFields.length > 0 && (
          <Notice>{t("missing_fields_before_invoicing")}: {c.missingFields.map((f) => t(`field_${f}`)).join(", ")} – <Link className="underline" href="/settings">{t("settings")}</Link></Notice>
        )}
        {ku && (ku.exceeded || ku.priorYearExceeded) && <Notice color="red">{t("ku_exceeded")}</Notice>}
        {ku && ku.warn && !ku.exceeded && <Notice>{t("ku_warn").replace("{p}", Math.round(ku.ratio * 100))}</Notice>}
        {data.warnings.map((w) => <Notice key={w} color={w.startsWith("warn") ? "yellow" : "blue"}>{t(w)}</Notice>)}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat label={t("invoices_issued")} value={data.counts.invoices} href="/invoices" />
        <Stat label={t("open_invoices")} value={`${data.counts.openInvoices} · ${m(data.openAmountCents)}`} href="/invoices?status=issued" warn={data.overdue > 0} sub={data.overdue ? `${data.overdue} ${t("overdue")}` : null} />
        <Stat label={t("bookings")} value={data.counts.bookings} href="/bookings" />
        <Stat label={t("customers")} value={data.counts.customers} href="/customers" />
      </div>

      {data.openRefunds.length > 0 && (
        <Card>
          <h2 className="text-lg font-bold text-white mb-2">{t("open_refunds")}</h2>
          <p className="text-sm text-slate-400 mb-4">{t("open_refunds_desc")}</p>
          <ul className="space-y-3">
            {data.openRefunds.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 text-sm text-slate-300">
                <Link className="underline font-mono" href={`/invoices/${r.id}`}>{r.number}</Link>
                <span>{fmtDate(r.issueDate, language)}</span>
                <span className="font-bold">{m(Math.abs(r.grossCents))}</span>
                <input type="date" aria-label={t("refund_date")} className={`${inputCls} !w-auto !py-1.5`} value={refundDates[r.id] || todayIso()} onChange={(e) => setRefundDates({ ...refundDates, [r.id]: e.target.value })} />
                <Button variant="secondary" onClick={() => recordRefund(r.id)}>{t("record_refund")}</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {data.euer && (
        <Card>
          <h2 className="text-lg font-bold text-white mb-4">
            {c.profile.euerAllowed ? t("euer_ytd") : t("overview_ytd")} ({data.period.from} – {data.period.to})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Stat label={t("total_income")} value={m(data.euer.totalIncome)} />
            <Stat label={t("total_expense")} value={m(data.euer.totalExpense)} />
            <Stat label={c.profile.euerAllowed ? t("profit") : t("surplus_preliminary")} value={m(data.euer.profit)} />
          </div>
          {data.euer.incomplete && (
            <div className="mt-4"><Notice color="red">{t("report_incomplete").replace("{n}", data.euer.needsReview.count)} <Link className="underline" href="/bookings?review=1">{t("review_now")}</Link></Notice></div>
          )}
          <p className="text-xs text-slate-500 mt-4">{t("by_payment_date_note")}</p>
        </Card>
      )}

      <Card>
        <h2 className="text-lg font-bold text-white mb-4">{t("your_obligations")}</h2>
        <ul className="grid md:grid-cols-2 gap-3">
          {c.obligations.map((o) => <li key={o} className="text-slate-300 text-sm flex gap-2"><span className="text-yellow-500" aria-hidden="true">•</span>{t(o)}</li>)}
        </ul>
      </Card>
    </div>
  );
}

function Stat({ label, value, href, warn, sub }) {
  const body = (
    <div className={`glass rounded-2xl p-5 border ${warn ? "border-red-500/30" : "border-white/5"} h-full`}>
      <p className="text-xs text-slate-400 font-bold uppercase tracking-wide">{label}</p>
      <p className="text-2xl font-black text-white mt-2 break-words">{value}</p>
      {sub && <p className="text-xs text-red-400 mt-1">{sub}</p>}
    </div>
  );
  return href ? <Link href={href} className="block hover:-translate-y-0.5 transition-transform">{body}</Link> : body;
}
