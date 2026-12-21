"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { Card, PageHeader, Field, inputCls, Badge, ErrorBox, EmptyState, Spinner, Notice } from "../../components/ui";
import { api } from "../../lib/client";
import { fmtMoney, fmtDate } from "../../lib/format";

const STATUS_COLOR = { draft: "slate", issued: "yellow", paid: "green", cancelled: "red" };

function Invoices() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const params = useSearchParams();
  const [list, setList] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState(null);
  const [f, setF] = useState({ status: params.get("status") || "", customerId: "", from: "", to: "" });

  const load = useCallback(async () => {
    const q = new URLSearchParams();
    if (f.status) q.set("status", f.status);
    if (f.customerId) q.set("customerId", f.customerId);
    if (f.from && f.to) { q.set("from", f.from); q.set("to", f.to); }
    try { setList(await api(`/api/invoices?${q}`)); } catch (e) { setError(e); }
  }, [f]);

  useEffect(() => { if (company) { load(); api("/api/customers").then(setCustomers).catch(() => {}); } }, [company, load]);
  if (!list) return error ? <ErrorBox error={error} /> : <Spinner />;
  const canWrite = ["owner", "bookkeeper"].includes(company.role);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <PageHeader title={t("invoices")} subtitle={t("invoices_desc")}>
        {canWrite && !company.profile.exportOnly && <Link href="/invoices/new" className="px-5 py-2.5 rounded-xl font-bold text-sm bg-[#F2B824] text-black">{t("new_invoice")}</Link>}
      </PageHeader>
      {company.profile.exportOnly && <Notice color="red">{t("notice_ev_unsupported")}</Notice>}

      <Card className="!p-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Field label={t("status")} htmlFor="i-status">
            <select id="i-status" className={inputCls} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              <option value="" className="bg-[#05070A]">{t("all")}</option>
              {["draft", "issued", "paid", "cancelled"].map((s) => <option key={s} value={s} className="bg-[#05070A]">{t(`st_${s}`)}</option>)}
            </select>
          </Field>
          <Field label={t("customer")} htmlFor="i-cust">
            <select id="i-cust" className={inputCls} value={f.customerId} onChange={(e) => setF({ ...f, customerId: e.target.value })}>
              <option value="" className="bg-[#05070A]">{t("all")}</option>
              {customers.map((c) => <option key={c.id} value={c.id} className="bg-[#05070A]">{c.name}</option>)}
            </select>
          </Field>
          <Field label={t("from_date")} htmlFor="i-from"><input id="i-from" type="date" className={inputCls} value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
          <Field label={t("to_date")} htmlFor="i-to"><input id="i-to" type="date" className={inputCls} value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        </div>
      </Card>

      {list.length === 0 ? <EmptyState>{t("no_invoices")}</EmptyState> : (
        <div className="glass rounded-3xl border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                <th className="p-4 text-start">{t("invoice_no")}</th>
                <th className="p-4 text-start">{t("customer")}</th>
                <th className="p-4 text-start">{t("date")}</th>
                <th className="p-4 text-end">{t("net")}</th>
                <th className="p-4 text-end">{t("gross")}</th>
                <th className="p-4 text-start">{t("status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {list.map((i) => (
                <tr key={i.id} className="hover:bg-white/[0.03]">
                  <td className="p-4">
                    <Link href={`/invoices/${i.id}`} className="font-bold text-yellow-500 hover:underline">
                      {i.number || `${t("draft")} #${i.id}`}
                    </Link>
                    {i.kind === "credit_note" && <div className="text-xs text-slate-500">{t("credit_note")}</div>}
                  </td>
                  <td className="p-4 text-white">{i.customerName || "–"}</td>
                  <td className="p-4 text-slate-400">{fmtDate(i.issueDate, language)}</td>
                  <td className="p-4 text-end">{fmtMoney(i.netCents, i.currency, language)}</td>
                  <td className="p-4 text-end font-bold text-white">{fmtMoney(i.grossCents, i.currency, language)}</td>
                  <td className="p-4"><Badge color={STATUS_COLOR[i.status]}>{t(`st_${i.status}`)}</Badge></td>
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
  return <Suspense fallback={<Spinner />}><Invoices /></Suspense>;
}
