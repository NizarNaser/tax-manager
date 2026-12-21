"use client";

import { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, EmptyState, Spinner, Notice } from "../../components/ui";
import { api } from "../../lib/client";
import { fmtDate, fmtMoney } from "../../lib/format";

/** Private withdrawals/deposits, partner capital accounts or shareholder loans (depending on the legal form). */
export default function OwnerAccountsPage() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(null);
  const mode = company?.profile?.features?.owner_accounts;
  const canWrite = company && ["owner", "bookkeeper"].includes(company.role) && !company.archived;

  const load = useCallback(async () => {
    try { setData(await api("/api/v1/owner-transactions")); } catch (e) { setError(e); }
  }, []);
  useEffect(() => { if (company && mode) load(); }, [company, mode, load]);

  if (!company) return <Spinner />;
  if (!mode) return <div className="max-w-3xl mx-auto"><Notice color="blue">{t("err_feature_not_available_for_profile")}</Notice></div>;
  if (!data) return error ? <ErrorBox error={error} /> : <Spinner />;

  const m = (c) => fmtMoney(c, company.currency, language);
  const { setup, summary, transactions } = data;
  const empty = () => ({ kind: setup.kinds[0], partner: setup.partners[0] || "", date: new Date().toISOString().slice(0, 10), amount: "", description: "" });
  const save = async (e) => {
    e.preventDefault();
    setError(null);
    try { await api("/api/v1/owner-transactions", { method: "POST", body: form }); setForm(null); await load(); } catch (err) { setError(err); }
  };
  const reverse = async (o) => {
    if (!confirm(t("confirm_reverse"))) return;
    setError(null);
    try { await api(`/api/v1/owner-transactions/${o.id}/reverse`, { method: "POST", body: {} }); await load(); } catch (err) { setError(err); }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <PageHeader title={t(`owner_title_${mode}`)} subtitle={t(`owner_desc_${mode}`)}>
        {canWrite && !form && <Button onClick={() => setForm(empty())}>{t("owner_new")}</Button>}
      </PageHeader>
      <ErrorBox error={error} />

      {form && (
        <Card>
          <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Field label={t("type")} htmlFor="ow-kind">
              <select id="ow-kind" className={inputCls} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                {setup.kinds.map((k) => <option key={k} value={k} className="bg-[#05070A]">{t(`owner_kind_${k}`)}</option>)}
              </select>
            </Field>
            {setup.partnerMode === "partners" && (
              <Field label={t("owner_partner")} htmlFor="ow-partner">
                <select id="ow-partner" className={inputCls} value={form.partner} onChange={(e) => setForm({ ...form, partner: e.target.value })}>
                  {setup.partners.map((p) => <option key={p} value={p} className="bg-[#05070A]">{p}</option>)}
                </select>
              </Field>
            )}
            {setup.partnerMode === "free" && (
              <Field label={t("owner_shareholder")} htmlFor="ow-partner" required>
                <input id="ow-partner" className={inputCls} maxLength={200} required value={form.partner} onChange={(e) => setForm({ ...form, partner: e.target.value })} />
              </Field>
            )}
            <Field label={t("date")} htmlFor="ow-date" required><input id="ow-date" type="date" className={inputCls} required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label={t("amount")} htmlFor="ow-amount" required><input id="ow-amount" inputMode="decimal" className={inputCls} required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></Field>
            <Field label={t("description")} htmlFor="ow-desc"><input id="ow-desc" className={inputCls} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="md:col-span-3 flex gap-3">
              <Button type="submit">{t("save")}</Button>
              <Button variant="secondary" type="button" onClick={() => setForm(null)}>{t("cancel")}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <h2 className="font-bold text-white mb-3">{t("owner_balances")}</h2>
        {summary.partners.length === 0 ? <EmptyState>{t("no_entries")}</EmptyState> : (
          <table className="w-full text-sm text-slate-300">
            <thead><tr className="text-xs text-slate-500">
              {setup.partnerMode !== "none" && <th className="text-start p-2">{t(setup.partnerMode === "free" ? "owner_shareholder" : "owner_partner")}</th>}
              <th className="text-end p-2">{t("owner_inflow")}</th><th className="text-end p-2">{t("owner_outflow")}</th><th className="text-end p-2">{t("owner_balance")}</th>
            </tr></thead>
            <tbody>{summary.partners.map((p) => (
              <tr key={p.partner || "-"} className="border-t border-white/5">
                {setup.partnerMode !== "none" && <td className="p-2">{p.partner}</td>}
                <td className="p-2 text-end">{m(p.inflowCents)}</td><td className="p-2 text-end">{m(p.outflowCents)}</td><td className="p-2 text-end font-bold">{m(p.balanceCents)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
        <p className="mt-3 text-xs text-slate-500">{t("owner_not_profit")}</p>
      </Card>

      <Card>
        {transactions.length === 0 ? <EmptyState>{t("no_entries")}</EmptyState> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-slate-300">
              <thead><tr className="text-xs text-slate-500">
                <th className="text-start p-2">{t("date")}</th><th className="text-start p-2">{t("type")}</th>
                {setup.partnerMode !== "none" && <th className="text-start p-2">{t(setup.partnerMode === "free" ? "owner_shareholder" : "owner_partner")}</th>}
                <th className="text-start p-2">{t("description")}</th><th className="text-end p-2">{t("amount")}</th><th />
              </tr></thead>
              <tbody>{transactions.map((o) => (
                <tr key={o.id} className={`border-t border-white/5 ${o.status === "reversed" ? "line-through opacity-50" : ""}`}>
                  <td className="p-2">{fmtDate(o.date, language)}</td>
                  <td className="p-2">{t(`owner_kind_${o.kind}`)} {o.status === "reversal" && <Badge color="red">{t("reversal")}</Badge>}</td>
                  {setup.partnerMode !== "none" && <td className="p-2">{o.partner}</td>}
                  <td className="p-2">{o.description}</td>
                  <td className="p-2 text-end">{m(o.amountCents)}</td>
                  <td className="p-2 text-end">{canWrite && o.status === "active" && !o.lockedAt && <button className="text-xs underline" onClick={() => reverse(o)}>{t("reverse")}</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
      <p className="text-xs text-slate-500">{t("disclaimer")}</p>
    </div>
  );
}
