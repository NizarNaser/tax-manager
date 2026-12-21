"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, EmptyState, Spinner, Notice } from "../../components/ui";
import { api } from "../../lib/client";
import { COUNTRIES } from "../../lib/currency";
import { countryName } from "../../lib/format";
import { catLabel } from "../../utils/categories";

const TREATMENTS = ["domestic", "reverse_charge", "import"];
const empty = (country = "DE") => ({ name: "", street: "", zip: "", city: "", country, vatId: "", taxNumber: "", email: "", iban: "", bic: "", customerNumber: "", taxTreatment: "domestic", defaultCategory: "", defaultVatRate: "", paymentTermDays: "", notes: "" });
const STRIP = ["id", "companyId", "createdAt", "updatedAt", "createdBy", "archived"];

export default function SuppliersPage() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const available = company?.profile?.features?.supplier_invoices;
  const canWrite = company && ["owner", "bookkeeper"].includes(company.role) && !company.archived;

  const load = useCallback(async () => {
    try { setList(await api("/api/v1/suppliers")); } catch (e) { setError(e); }
  }, []);
  useEffect(() => { if (company && available) load(); }, [company, available, load]);
  const countries = useMemo(() => [...COUNTRIES].sort((a, b) => countryName(a, language).localeCompare(countryName(b, language))), [language]);

  if (!company) return <Spinner />;
  if (!available) return <div className="max-w-3xl mx-auto"><Notice color="blue">{t("err_feature_not_available_for_profile")}</Notice></div>;
  if (!list) return error ? <ErrorBox error={error} /> : <Spinner />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toBody = (f) => Object.fromEntries(Object.entries(f).filter(([k]) => !STRIP.includes(k)).map(([k, v]) => [k, v ?? ""]));
  const save = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      if (editId) await api(`/api/v1/suppliers/${editId}`, { method: "PUT", body: toBody(form) });
      else await api("/api/v1/suppliers", { method: "POST", body: toBody(form) });
      setForm(null); setEditId(null); await load();
    } catch (err) { setError(err); }
  };
  const toggleArchive = async (s) => {
    try { await api(`/api/v1/suppliers/${s.id}`, { method: "PUT", body: { ...toBody(s), archived: !s.archived } }); await load(); } catch (e) { setError(e); }
  };
  const p = company.profile;
  const rates = p.vatRates || [];
  const visible = list.filter((s) => showArchived || !s.archived);
  const text = (k, label, props = {}) => (
    <Field label={t(label)} htmlFor={`su-${k}`} {...(props.hint ? { hint: props.hint } : {})}>
      <input id={`su-${k}`} className={inputCls} value={form[k] ?? ""} onChange={(e) => set(k, e.target.value)} {...props.input} />
    </Field>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <PageHeader title={t("suppliers")} subtitle={t("suppliers_desc")}>
        {canWrite && !form && <Button onClick={() => { setForm(empty(company.country)); setEditId(null); }}>{t("new_supplier")}</Button>}
      </PageHeader>

      {form && (
        <Card>
          <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {text("name", "field_name", { input: { required: true, maxLength: 200 } })}
            <Field label={t("supplier_tax_treatment")} htmlFor="su-tt" hint={t(`supplier_tt_hint_${form.taxTreatment}`)}>
              <select id="su-tt" className={inputCls} value={form.taxTreatment} onChange={(e) => set("taxTreatment", e.target.value)}>
                {TREATMENTS.map((x) => <option key={x} value={x} className="bg-[#05070A]">{t(`supplier_tt_${x}`)}</option>)}
              </select>
            </Field>
            {text("street", "field_street")}
            <div className="grid grid-cols-3 gap-3">
              {text("zip", "field_zip")}
              <div className="col-span-2">{text("city", "field_city")}</div>
            </div>
            <Field label={t("field_country")} htmlFor="su-country">
              <select id="su-country" className={inputCls} value={form.country} onChange={(e) => set("country", e.target.value)}>
                {countries.map((c) => <option key={c} value={c} className="bg-[#05070A]">{countryName(c, language)}</option>)}
              </select>
            </Field>
            {text("vatId", "field_vatId")}
            {text("taxNumber", "field_taxNumber")}
            {text("email", "field_email", { input: { type: "email" } })}
            {text("iban", "field_iban")}
            {text("bic", "field_bic")}
            {text("customerNumber", "supplier_customer_number")}
            <Field label={t("supplier_default_category")} htmlFor="su-cat">
              <select id="su-cat" className={inputCls} value={form.defaultCategory || ""} onChange={(e) => set("defaultCategory", e.target.value)}>
                <option value="" className="bg-[#05070A]">–</option>
                {(p.categories?.expense || []).map((c) => <option key={c} value={c} className="bg-[#05070A]">{catLabel(company, c, t)}</option>)}
              </select>
            </Field>
            <Field label={t("supplier_default_vat")} htmlFor="su-vat">
              <select id="su-vat" className={inputCls} value={form.defaultVatRate ?? ""} onChange={(e) => set("defaultVatRate", e.target.value)}>
                <option value="" className="bg-[#05070A]">–</option>
                {rates.map((r) => <option key={r} value={r} className="bg-[#05070A]">{r} %</option>)}
              </select>
            </Field>
            {text("paymentTermDays", "supplier_payment_term", { input: { type: "number", min: 0, max: 365 } })}
            <Field label={t("notes")} htmlFor="su-notes" className="md:col-span-2"><textarea id="su-notes" className={inputCls} rows={2} maxLength={2000} value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} /></Field>
            <div className="md:col-span-2 space-y-3">
              <ErrorBox error={error} />
              <div className="flex gap-3">
                <Button type="submit">{t("save")}</Button>
                <Button variant="secondary" type="button" onClick={() => { setForm(null); setEditId(null); setError(null); }}>{t("cancel")}</Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-400">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> {t("show_archived")}
      </label>

      {visible.length === 0 ? <EmptyState>{t("no_suppliers")}</EmptyState> : (
        <div className="glass rounded-3xl border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                <th className="p-4 text-start">{t("field_name")}</th>
                <th className="p-4 text-start">{t("address")}</th>
                <th className="p-4 text-start">{t("field_vatId")}</th>
                <th className="p-4 text-start">{t("supplier_tax_treatment")}</th>
                <th className="p-4 text-start">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map((s) => (
                <tr key={s.id} className={s.archived ? "opacity-50" : ""}>
                  <td className="p-4 font-bold text-white">{s.name}<div className="text-xs text-slate-500 font-normal">{s.email}</div></td>
                  <td className="p-4 text-slate-400">{[s.street, `${s.zip || ""} ${s.city || ""}`.trim(), countryName(s.country, language)].filter(Boolean).join(", ")}</td>
                  <td className="p-4 text-slate-400 font-mono text-xs">{s.vatId || "–"}</td>
                  <td className="p-4"><Badge color={s.taxTreatment === "domestic" ? "slate" : "yellow"}>{t(`supplier_tt_${s.taxTreatment}`)}</Badge></td>
                  <td className="p-4">
                    {canWrite && (
                      <div className="flex gap-2">
                        <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => { setForm({ ...empty(), ...Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v ?? ""])) }); setEditId(s.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t("edit")}</Button>
                        <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => toggleArchive(s)}>{s.archived ? t("unarchive") : t("archive")}</Button>
                      </div>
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
