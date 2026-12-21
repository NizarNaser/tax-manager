"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, Field, inputCls, Button, Badge, ErrorBox, Notice } from "./ui";
import { api } from "../lib/client";

/** Booking categories with Anlage EÜR Kennzahl and SKR accounts; owners add, rename and archive own categories. */
export default function CategoriesCard({ company, t, isOwner, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ type: "expense", base: "other", label: "", skr03: "", skr04: "" });
  const load = useCallback(() => api("/api/v1/categories").then(setData).catch(setError), []);
  useEffect(() => { load(); }, [load, company.id]);
  if (!data) return null;

  const label = (c) => c.label || t(`cat_${c.key}`);
  const bases = data.categories.filter((c) => c.type === form.type && !c.custom);
  const changed = async () => { await load(); await onChanged?.(); };
  const add = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await api("/api/v1/categories", { method: "POST", body: { ...form, skr03: form.skr03 || null, skr04: form.skr04 || null } });
      setForm({ ...form, label: "", skr03: "", skr04: "" });
      await changed();
    } catch (err) { setError(err); }
  };
  const toggle = async (c) => {
    setError(null);
    try { await api("/api/v1/categories", { method: "PUT", body: { key: c.key, archived: !c.archived } }); await changed(); } catch (err) { setError(err); }
  };

  return (
    <Card>
      <h2 className="text-lg font-bold text-white mb-1">{t("categories_title")}</h2>
      <p className="text-sm text-slate-400 mb-4">{t("categories_desc").replace("{chart}", data.chart)}</p>
      <ErrorBox error={error} />
      {["income", "expense"].map((type) => (
        <details key={type} className="mb-3">
          <summary className="cursor-pointer font-bold text-slate-300">{t(type)}</summary>
          <div className="overflow-x-auto">
            <table className="mt-2 w-full text-sm text-slate-300">
              <thead><tr className="text-xs text-slate-500">
                <th className="text-start p-1">{t("category")}</th><th className="text-start p-1">{t("euer_kz")}</th>
                <th className="text-start p-1">SKR03</th><th className="text-start p-1">SKR04</th><th />
              </tr></thead>
              <tbody>
                {data.categories.filter((c) => c.type === type).map((c) => (
                  <tr key={c.key} className={`border-t border-white/5 ${c.archived ? "opacity-50" : ""}`}>
                    <td className="p-1">{label(c)} {c.custom && <Badge>{t("own_category")}</Badge>} {c.archived && <Badge>{t("archived")}</Badge>}</td>
                    <td className="p-1">{c.euerKz ? `Kz ${c.euerKz}` : "–"}</td>
                    <td className="p-1">{c.skr03 || "–"}</td>
                    <td className="p-1">{c.skr04 || "–"}</td>
                    <td className="p-1 text-end">{c.custom && isOwner && <button className="text-xs underline" onClick={() => toggle(c)}>{c.archived ? t("restore") : t("archive")}</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
      {isOwner && (
        <form onSubmit={add} className="mt-4 grid gap-3 md:grid-cols-6 items-end">
          <Field label={t("type")} htmlFor="cat-type">
            <select id="cat-type" className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, base: e.target.value === "income" ? "revenue" : "other" })}>
              <option value="expense" className="bg-[#05070A]">{t("expense")}</option>
              <option value="income" className="bg-[#05070A]">{t("income")}</option>
            </select>
          </Field>
          <Field label={t("category_base")} htmlFor="cat-base">
            <select id="cat-base" className={inputCls} value={form.base} onChange={(e) => setForm({ ...form, base: e.target.value })}>
              {bases.map((c) => <option key={c.key} value={c.key} className="bg-[#05070A]">{label(c)}</option>)}
            </select>
          </Field>
          <Field label={t("category_name")} htmlFor="cat-label">
            <input id="cat-label" className={inputCls} maxLength={60} required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
          </Field>
          <Field label="SKR03" htmlFor="cat-skr03"><input id="cat-skr03" className={inputCls} inputMode="numeric" pattern="\d{4,8}" value={form.skr03} onChange={(e) => setForm({ ...form, skr03: e.target.value })} /></Field>
          <Field label="SKR04" htmlFor="cat-skr04"><input id="cat-skr04" className={inputCls} inputMode="numeric" pattern="\d{4,8}" value={form.skr04} onChange={(e) => setForm({ ...form, skr04: e.target.value })} /></Field>
          <Button type="submit">{t("add_category")}</Button>
        </form>
      )}
      <div className="mt-3"><Notice color="blue">{t("categories_verify_note")}</Notice></div>
    </Card>
  );
}
