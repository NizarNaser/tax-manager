"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "./LanguageContext";
import { Field, inputCls, Button, ErrorBox, Notice } from "./ui";
import { getRulePack } from "../lib/rules";
import { COUNTRIES, allCurrencies, defaultCurrencyFor } from "../lib/currency";
import { countryName, currencyName, minorToInput } from "../lib/format";

const DOC_LANGS = ["de", "en", "fr", "ar", "uk", "ru"];

export function emptyCompany(country = "DE") {
  return {
    legalName: "", legalForm: country === "DE" ? "einzelunternehmen" : "other", country,
    street: "", zip: "", city: "", state: "", ownerName: "", phone: "", email: "", website: "",
    taxNumber: "", vatId: "", registerCourt: "", registerNumber: "", registeredSeat: "",
    managingDirectors: [], partners: [], fiscalYearStartMonth: 1, currency: defaultCurrencyFor(country),
    taxMode: country === "DE" ? "regel_soll" : "none", vatPeriod: "quarterly", documentLanguage: "de",
    iban: "", bic: "", bankName: "", paymentTermDays: 14, invoiceFooterText: "", invoiceNumberFormat: "{YYYY}-{NNNN}",
    foundingDate: "", priorYearRevenue: "", chartOfAccounts: "SKR03", hebesatz: 400, gwgThreshold: "800.00",
    customVatRates: [], taxLabel: "", isTest: false,
  };
}

/** Converts an API company object into form state. */
export function companyToForm(c) {
  const base = emptyCompany(c.country);
  const out = { ...base };
  for (const k of Object.keys(base)) if (c[k] !== undefined && c[k] !== null) out[k] = c[k];
  out.priorYearRevenue = c.priorYearRevenueCents ? minorToInput(c.priorYearRevenueCents, "EUR") : "";
  out.gwgThreshold = minorToInput(c.gwgThresholdCents ?? 80000, "EUR");
  return out;
}

export default function CompanyForm({ initial, onSubmit, submitLabel, disabled = false }) {
  const { t, language } = useLanguage();
  const [f, setF] = useState(initial);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [changeFrom, setChangeFrom] = useState(""); // taxMode / legalForm change after issued invoices

  const pack = getRulePack(f.country);
  const profile = pack.legalForms[f.legalForm] || Object.values(pack.legalForms)[0];
  const required = new Set(profile.requiredFields);
  const isReq = (k) => required.has(k) || (required.has("taxNumberOrVatId") && (k === "taxNumber" || k === "vatId") && !f.taxNumber && !f.vatId);
  const show = (k) => required.has(k) || (k === "register" && f.legalForm === "gbr");

  const currencies = useMemo(() => allCurrencies(), []);
  const countries = useMemo(
    () => [...COUNTRIES].sort((a, b) => countryName(a, language).localeCompare(countryName(b, language))),
    [language]
  );

  const set = (k, v) => { setSaved(false); setF((prev) => ({ ...prev, [k]: v })); };
  const setCountry = (country) => {
    const p = getRulePack(country);
    setF((prev) => ({
      ...prev,
      country,
      currency: defaultCurrencyFor(country),
      legalForm: p.legalForms[prev.legalForm] ? prev.legalForm : Object.keys(p.legalForms)[0],
      taxMode: p.supported ? (p.taxModes.includes(prev.taxMode) ? prev.taxMode : "regel_soll") : "none",
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = {
        ...f,
        managingDirectors: (f.managingDirectors || []).filter((x) => x.trim()),
        partners: (f.partners || []).filter((x) => x.trim()),
        priorYearRevenue: f.priorYearRevenue === "" ? undefined : f.priorYearRevenue,
        gwgThreshold: f.gwgThreshold === "" ? undefined : f.gwgThreshold,
        customVatRates: (f.customVatRates || []).map(Number).filter((n) => n > 0),
        profileChangeFrom: changeFrom || undefined,
      };
      await onSubmit(body);
      setSaved(true);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const text = (k, props = {}) => (
    <Field label={t(`field_${k}`)} htmlFor={`c-${k}`} required={isReq(k)} hint={props.hint}>
      <input id={`c-${k}`} className={inputCls} value={f[k] ?? ""} onChange={(e) => set(k, e.target.value)} disabled={disabled} {...props.input} />
    </Field>
  );
  const list = (k) => (
    <Field label={t(`field_${k}`)} htmlFor={`c-${k}`} required={isReq(k)} hint={t("one_per_line")} className="md:col-span-2">
      <textarea id={`c-${k}`} className={`${inputCls} h-24`} value={(f[k] || []).join("\n")} onChange={(e) => set(k, e.target.value.split("\n"))} disabled={disabled} />
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset className="grid grid-cols-1 md:grid-cols-2 gap-5" disabled={disabled}>
        <legend className="text-lg font-bold text-white mb-3 col-span-full">{t("section_legal")}</legend>
        <Field label={t("field_country")} htmlFor="c-country" required>
          <select id="c-country" className={inputCls} value={f.country} onChange={(e) => setCountry(e.target.value)}>
            {countries.map((c) => <option key={c} value={c} className="bg-[#05070A]">{countryName(c, language)} ({c})</option>)}
          </select>
        </Field>
        <Field label={t("field_currency")} htmlFor="c-currency" required>
          <select id="c-currency" className={inputCls} value={f.currency} onChange={(e) => set("currency", e.target.value)}>
            {currencies.map((c) => <option key={c} value={c} className="bg-[#05070A]">{c} – {currencyName(c, language)}</option>)}
          </select>
        </Field>
        {pack.supported ? (
          <>
            <Field label={t("field_legalForm")} htmlFor="c-legalForm" required>
              <select id="c-legalForm" className={inputCls} value={f.legalForm} onChange={(e) => set("legalForm", e.target.value)}>
                {Object.keys(pack.legalForms).map((k) => <option key={k} value={k} className="bg-[#05070A]">{t(`lf_${k}`)}</option>)}
              </select>
            </Field>
            <Field label={t("field_taxMode")} htmlFor="c-taxMode" required>
              <select id="c-taxMode" className={inputCls} value={f.taxMode} onChange={(e) => set("taxMode", e.target.value)}>
                {pack.taxModes.map((k) => <option key={k} value={k} className="bg-[#05070A]">{t(`tm_${k}`)}</option>)}
              </select>
            </Field>
            <div className="col-span-full space-y-2">
              <Notice color="blue">{t(`lf_desc_${f.legalForm}`)}</Notice>
              {profile.bookkeeping === "double_entry" && <Notice>{t("notice_double_entry")}</Notice>}
              {profile.exportOnly && <Notice color="red">{t("notice_ev_unsupported")}</Notice>}
            </div>
            {f.taxMode !== "kleinunternehmer" && (
              <Field label={t("field_vatPeriod")} htmlFor="c-vatPeriod">
                <select id="c-vatPeriod" className={inputCls} value={f.vatPeriod} onChange={(e) => set("vatPeriod", e.target.value)}>
                  {pack.vatPeriods.map((k) => <option key={k} value={k} className="bg-[#05070A]">{t(`vp_${k}`)}</option>)}
                </select>
              </Field>
            )}
            {f.taxMode === "kleinunternehmer" &&
              text("priorYearRevenue", { hint: t("hint_prior_year_revenue"), input: { inputMode: "decimal" } })}
          </>
        ) : (
          <div className="col-span-full space-y-4">
            <Notice>{t("notice_country_unsupported")}</Notice>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {text("taxLabel", { hint: t("hint_tax_label") })}
              <Field label={t("field_customVatRates")} htmlFor="c-rates" hint={t("hint_custom_rates")}>
                <input id="c-rates" className={inputCls} value={(f.customVatRates || []).join(", ")}
                  onChange={(e) => set("customVatRates", e.target.value.split(/[,;\s]+/).filter(Boolean))} />
              </Field>
            </div>
          </div>
        )}
        {text("foundingDate", { input: { type: "date" } })}
        {(profile.corporation || ["ohg", "kg"].includes(f.legalForm)) && (
          <Field label={t("field_fiscalYearStartMonth")} htmlFor="c-fy" hint={t("hint_fiscal_year")}>
            <select id="c-fy" className={inputCls} value={f.fiscalYearStartMonth} onChange={(e) => set("fiscalYearStartMonth", Number(e.target.value))}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m} className="bg-[#05070A]">{m}</option>)}
            </select>
          </Field>
        )}
      </fieldset>

      <fieldset className="grid grid-cols-1 md:grid-cols-2 gap-5" disabled={disabled}>
        <legend className="text-lg font-bold text-white mb-3 col-span-full">{t("section_company")}</legend>
        {text("legalName", { hint: profile.nameSuffix ? `${t("hint_name_suffix")} „${profile.nameSuffix}“` : undefined })}
        {show("ownerName") && text("ownerName")}
        {text("street")}
        <div className="grid grid-cols-3 gap-3">
          <div>{text("zip")}</div>
          <div className="col-span-2">{text("city")}</div>
        </div>
        {f.country === "DE" && text("state")}
        {text("phone")}
        {text("email", { input: { type: "email" } })}
        {text("website")}
        {pack.supported && text("taxNumber", { hint: t("hint_tax_number") })}
        {text("vatId", { hint: t("hint_vat_id") })}
        {(show("registeredSeat") || show("register")) && text("registeredSeat")}
        {(show("registerCourt") || show("register")) && text("registerCourt")}
        {(show("registerNumber") || show("register")) && text("registerNumber")}
        {show("managingDirectors") && list("managingDirectors")}
        {show("partners") && list("partners")}
      </fieldset>

      <fieldset className="grid grid-cols-1 md:grid-cols-2 gap-5" disabled={disabled}>
        <legend className="text-lg font-bold text-white mb-3 col-span-full">{t("section_invoicing")}</legend>
        {text("iban")}
        {text("bic")}
        {text("bankName")}
        {text("paymentTermDays", { input: { type: "number", min: 0, max: 365 } })}
        {text("invoiceNumberFormat", { hint: t("hint_number_format") })}
        <Field label={t("field_documentLanguage")} htmlFor="c-doclang">
          <select id="c-doclang" className={inputCls} value={f.documentLanguage} onChange={(e) => set("documentLanguage", e.target.value)}>
            {DOC_LANGS.map((l) => <option key={l} value={l} className="bg-[#05070A]">{t(`lang_${l}`)}</option>)}
          </select>
        </Field>
        <Field label={t("field_invoiceFooterText")} htmlFor="c-footer" className="md:col-span-2">
          <textarea id="c-footer" className={`${inputCls} h-20`} value={f.invoiceFooterText || ""} onChange={(e) => set("invoiceFooterText", e.target.value)} />
        </Field>
        {pack.supported && (
          <>
            <Field label={t("field_chartOfAccounts")} htmlFor="c-skr">
              <select id="c-skr" className={inputCls} value={f.chartOfAccounts} onChange={(e) => set("chartOfAccounts", e.target.value)}>
                <option value="SKR03" className="bg-[#05070A]">SKR03</option>
                <option value="SKR04" className="bg-[#05070A]">SKR04</option>
              </select>
            </Field>
            {text("gwgThreshold", { hint: t("hint_gwg"), input: { inputMode: "decimal" } })}
            {profile.tradeTax && profile.corporation && text("hebesatz", { hint: t("hint_hebesatz"), input: { type: "number", min: 200, max: 1200 } })}
          </>
        )}
      </fieldset>

      <label className="flex items-start gap-3 text-sm text-slate-300">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-yellow-500" checked={!!f.isTest} onChange={(e) => set("isTest", e.target.checked)} disabled={disabled} />
        <span><b className="text-white">{t("field_isTest")}</b><br />{t("hint_isTest")}</span>
      </label>

      {["profile_change_requires_date", "profile_change_before_last_invoice"].includes(error?.code) && (
        <div className="rounded-2xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3 text-sm text-yellow-100" role="alert">
          <p className="font-bold">{t("profile_change_title")}</p>
          <p>{t("profile_change_desc").replace("{d}", error.details?.lastIssueDate || "")}</p>
          <Field label={t("profile_change_from")} htmlFor="c-change-from">
            <input id="c-change-from" type="date" className={inputCls} value={changeFrom} min={error.details?.lastIssueDate} onChange={(e) => setChangeFrom(e.target.value)} />
          </Field>
          <Button type="submit" disabled={!changeFrom || saving}>{t("profile_change_confirm")}</Button>
        </div>
      )}
      {!["profile_change_requires_date"].includes(error?.code) && <ErrorBox error={error} />}
      {saved && <Notice color="green">{t("settings_saved")}</Notice>}
      {!disabled && (
        <Button type="submit" disabled={saving} className="w-full py-4 text-base">
          {saving ? t("saving") : submitLabel || t("save_settings")}
        </Button>
      )}
    </form>
  );
}
