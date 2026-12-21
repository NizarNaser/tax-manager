"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, EmptyState, Spinner } from "../../components/ui";
import { api } from "../../lib/client";
import { COUNTRIES } from "../../lib/currency";
import { countryName } from "../../lib/format";

const empty = (country = "DE") => ({ name: "", street: "", zip: "", city: "", country, type: "B2B", vatId: "", email: "" });

export default function CustomersPage() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const [list, setList] = useState(null);
  const [form, setForm] = useState(null);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const canWrite = company && ["owner", "bookkeeper"].includes(company.role);

  const load = useCallback(async () => {
    try { setList(await api("/api/customers")); } catch (e) { setError(e); }
  }, []);
  useEffect(() => { if (company) load(); }, [company, load]);

  const countries = useMemo(() => [...COUNTRIES].sort((a, b) => countryName(a, language).localeCompare(countryName(b, language))), [language]);
  if (!list) return error ? <ErrorBox error={error} /> : <Spinner />;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const save = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      if (editId) await api(`/api/customers/${editId}`, { method: "PUT", body: form });
      else await api("/api/customers", { method: "POST", body: form });
      setForm(null); setEditId(null); await load();
    } catch (err) { setError(err); }
  };
  const toggleArchive = async (c) => {
    const { id, companyId, createdAt, updatedAt, ...rest } = c;
    try { await api(`/api/customers/${id}`, { method: "PUT", body: { ...rest, archived: !c.archived } }); await load(); } catch (e) { setError(e); }
  };

  const visible = list.filter((c) => showArchived || !c.archived);

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <PageHeader title={t("customers")} subtitle={t("customers_desc")}>
        {canWrite && !form && <Button onClick={() => { setForm(empty(company.country)); setEditId(null); }}>{t("new_customer")}</Button>}
      </PageHeader>

      {form && (
        <Card>
          <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Field label={t("field_name")} htmlFor="cu-name" required><input id="cu-name" className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} required maxLength={200} /></Field>
            <Field label={t("customer_type")} htmlFor="cu-type">
              <select id="cu-type" className={inputCls} value={form.type} onChange={(e) => set("type", e.target.value)}>
                <option value="B2B" className="bg-[#05070A]">{t("b2b")}</option>
                <option value="B2C" className="bg-[#05070A]">{t("b2c")}</option>
              </select>
            </Field>
            <Field label={t("field_street")} htmlFor="cu-street"><input id="cu-street" className={inputCls} value={form.street || ""} onChange={(e) => set("street", e.target.value)} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label={t("field_zip")} htmlFor="cu-zip"><input id="cu-zip" className={inputCls} value={form.zip || ""} onChange={(e) => set("zip", e.target.value)} /></Field>
              <Field label={t("field_city")} htmlFor="cu-city" className="col-span-2"><input id="cu-city" className={inputCls} value={form.city || ""} onChange={(e) => set("city", e.target.value)} /></Field>
            </div>
            <Field label={t("field_country")} htmlFor="cu-country">
              <select id="cu-country" className={inputCls} value={form.country} onChange={(e) => set("country", e.target.value)}>
                {countries.map((c) => <option key={c} value={c} className="bg-[#05070A]">{countryName(c, language)}</option>)}
              </select>
            </Field>
            <Field label={t("field_vatId")} htmlFor="cu-vat" hint={t("hint_customer_vat_id")}><input id="cu-vat" className={inputCls} value={form.vatId || ""} onChange={(e) => set("vatId", e.target.value)} /></Field>
            <Field label={t("field_email")} htmlFor="cu-email"><input id="cu-email" type="email" className={inputCls} value={form.email || ""} onChange={(e) => set("email", e.target.value)} /></Field>
            <div className="md:col-span-2 space-y-3">
              <ErrorBox error={error} />
              <div className="flex gap-3">
                <Button type="submit">{t("save")}</Button>
                <Button variant="secondary" onClick={() => { setForm(null); setEditId(null); setError(null); }}>{t("cancel")}</Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      <label className="flex items-center gap-2 text-sm text-slate-400">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> {t("show_archived")}
      </label>

      {visible.length === 0 ? <EmptyState>{t("no_customers")}</EmptyState> : (
        <div className="glass rounded-3xl border border-white/5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-white/5 text-slate-300">
              <tr>
                <th className="p-4 text-start">{t("field_name")}</th>
                <th className="p-4 text-start">{t("address")}</th>
                <th className="p-4 text-start">{t("field_vatId")}</th>
                <th className="p-4 text-start">{t("customer_type")}</th>
                <th className="p-4 text-start">{t("actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visible.map((c) => (
                <tr key={c.id} className={c.archived ? "opacity-50" : ""}>
                  <td className="p-4 font-bold text-white">{c.name}<div className="text-xs text-slate-500 font-normal">{c.email}</div></td>
                  <td className="p-4 text-slate-400">{[c.street, `${c.zip || ""} ${c.city || ""}`.trim(), countryName(c.country, language)].filter(Boolean).join(", ")}</td>
                  <td className="p-4 text-slate-400 font-mono text-xs">{c.vatId || "–"}</td>
                  <td className="p-4"><Badge color={c.type === "B2B" ? "blue" : "slate"}>{c.type}</Badge></td>
                  <td className="p-4">
                    {canWrite && (
                      <div className="flex gap-2">
                        <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => { const { id, companyId, createdAt, updatedAt, archived, ...rest } = c; setForm(rest); setEditId(id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{t("edit")}</Button>
                        <Button variant="secondary" className="!px-3 !py-1.5 text-xs" onClick={() => toggleArchive(c)}>{c.archived ? t("unarchive") : t("archive")}</Button>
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
