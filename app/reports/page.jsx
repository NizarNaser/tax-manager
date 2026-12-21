"use client";

import { useEffect, useState } from "react";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import { catLabel } from "../../utils/categories";
import { Card, PageHeader, Field, inputCls, Button, ErrorBox, EmptyState, Notice, Spinner, Badge } from "../../components/ui";
import { api } from "../../lib/client";
import { periodRange } from "../../lib/reports";
import { fmtMoney, fmtDate, todayIso } from "../../lib/format";
import { minorToDecimalString } from "../../lib/money";
import { currencyDigits } from "../../lib/currency";

const UST_KZ = [
  ["81", "kz81"], ["86", "kz86"], ["35", "kz35"], ["41", "kz41"], ["21", "kz21"], ["43", "kz43"], ["45", "kz45"], ["60", "kz60"], ["66", "kz66"], ["62", "kz62"],
];

export default function ReportsPage() {
  const { t, language } = useLanguage();
  const { company } = useCompany();
  const now = new Date();
  const [sel, setSel] = useState({ kind: "quarter", year: now.getFullYear(), value: Math.floor(now.getMonth() / 3) + 1, from: "", to: "" });
  const [report, setReport] = useState(null);
  const [tab, setTab] = useState("euer");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const period = company ? periodRange({ ...sel, fiscalYearStartMonth: company.fiscalYearStartMonth }) : null;
  const validPeriod = period?.from && period?.to && period.from <= period.to;

  useEffect(() => {
    if (!company || !validPeriod) return;
    setLoading(true); setError(null);
    api(`/api/reports?from=${period.from}&to=${period.to}`)
      .then((r) => { setReport(r); })
      .catch(setError)
      .finally(() => setLoading(false));
  }, [company, period?.from, period?.to, validPeriod]);

  if (!company) return <Spinner />;
  const cur = company.currency;
  const m = (v) => fmtMoney(v, cur, language);
  const p = company.profile;
  const canExport = ["owner", "bookkeeper", "tax_advisor"].includes(company.role);
  const tabs = [
    !p.exportOnly && ["euer", p.euerAllowed ? t("rep_euer") : p.freeMode ? t("rep_overview") : t("rep_pre_accounting")],
    p.reports.includes("ustva") && ["ustva", t("rep_ustva")],
    ["journal", t("rep_journal")],
    p.corporation && ["corporate", t("rep_corporate")],
    canExport && ["export", t("rep_export")],
  ].filter(Boolean);

  const incomplete = Math.max(report?.euer?.needsReview?.count || 0, report?.ustva?.needsReview?.count || 0);
  const confirmIncomplete = () => !incomplete || confirm(t("export_incomplete_confirm").replace("{n}", incomplete));
  const printPdf = () => { if (confirmIncomplete()) window.print(); };

  const excel = async () => {
    if (!confirmIncomplete()) return;
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(t("reports").slice(0, 30));
    const dec = (c) => Number(minorToDecimalString(c, currencyDigits(cur)));
    ws.addRow([company.displayName]);
    ws.addRow([t(`lf_${p.legalForm}`), t(`tm_${company.taxMode}`), company.taxNumber || "", company.vatId || ""]);
    ws.addRow([t("period"), `${fmtDate(period.from, language)} – ${fmtDate(period.to, language)}`, cur]);
    if (incomplete) ws.addRow([t("report_incomplete").replace("{n}", incomplete)]);
    ws.addRow([]);
    const e = report.euer;
    if (e) {
      ws.addRow([tabs.find((x) => x[0] === "euer")?.[1]]).font = { bold: true };
      euerRows(e, t).forEach(([label, v]) => ws.addRow([label, dec(v)]));
      ws.addRow([]);
    }
    if (report.ustva?.available) {
      ws.addRow([t("rep_ustva")]).font = { bold: true };
      UST_KZ.forEach(([kz, key]) => ws.addRow([`Kz ${kz}`, t(key), dec(report.ustva.kz[kz] || 0)]));
      ws.addRow(["Kz 83", t("kz83"), dec(report.ustva.kz83)]);
      ws.addRow([]);
    }
    ws.addRow([t("rep_journal")]).font = { bold: true };
    ws.addRow([t("doc_date"), t("payment_date"), t("type"), t("category"), t("title"), t("net"), t("vat"), t("gross")]);
    report.journal.forEach((b) => ws.addRow([b.docDate, b.paymentDate || "", t(b.type), catLabel(company, b.category, t), b.title, dec(b.netCents), dec(b.vatCents), dec(b.grossCents)]));
    ws.addRow([]);
    ws.addRow(["Keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer."]);
    ws.getColumn(1).width = 45; ws.getColumn(2).width = 18; ws.getColumn(5).width = 35;
    const buf = await wb.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url; a.download = `report_${period.from}_${period.to}.xlsx`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader title={t("reports")} subtitle={`${company.displayName} · ${t(`lf_${p.legalForm}`)} · ${t(`tm_${company.taxMode}`)}`}>
        {report && <Button variant="secondary" onClick={excel}>Excel</Button>}
        {report && <Button variant="secondary" onClick={printPdf}>{t("pdf_print")}</Button>}
      </PageHeader>

      <Card className="!p-5 print:hidden">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
          <Field label={t("period_type")} htmlFor="r-kind">
            <select id="r-kind" className={inputCls} value={sel.kind} onChange={(e) => setSel({ ...sel, kind: e.target.value, value: 1 })}>
              {["month", "quarter", "year", "custom"].map((k) => <option key={k} value={k} className="bg-[#05070A]">{t(`pk_${k}`)}</option>)}
            </select>
          </Field>
          {sel.kind !== "custom" ? (
            <>
              <Field label={sel.kind === "year" && company.fiscalYearStartMonth !== 1 ? t("fiscal_year") : t("year")} htmlFor="r-year">
                <input id="r-year" type="number" min={1990} max={2100} className={inputCls} value={sel.year} onChange={(e) => setSel({ ...sel, year: e.target.value })} />
              </Field>
              {sel.kind !== "year" && (
                <Field label={sel.kind === "month" ? t("month") : t("quarter")} htmlFor="r-val">
                  <select id="r-val" className={inputCls} value={sel.value} onChange={(e) => setSel({ ...sel, value: Number(e.target.value) })}>
                    {Array.from({ length: sel.kind === "month" ? 12 : 4 }, (_, i) => i + 1).map((v) => (
                      <option key={v} value={v} className="bg-[#05070A]">
                        {sel.kind === "month" ? new Intl.DateTimeFormat(language, { month: "long" }).format(new Date(2000, v - 1, 1)) : `Q${v}`}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label={t("from_date")} htmlFor="r-from"><input id="r-from" type="date" className={inputCls} value={sel.from} onChange={(e) => setSel({ ...sel, from: e.target.value })} /></Field>
              <Field label={t("to_date")} htmlFor="r-to"><input id="r-to" type="date" className={inputCls} value={sel.to} onChange={(e) => setSel({ ...sel, to: e.target.value })} /></Field>
            </>
          )}
          <div className="md:col-span-2 text-sm text-slate-400">
            {validPeriod ? `${t("period")}: ${fmtDate(period.from, language)} – ${fmtDate(period.to, language)}` : t("choose_period")}
          </div>
        </div>
      </Card>

      <div className="hidden print:block text-black">
        <h1 className="text-xl font-bold">{company.displayName}</h1>
        <p>{t("period")}: {validPeriod && `${fmtDate(period.from, language)} – ${fmtDate(period.to, language)}`} · {cur}</p>
        {report?.rules && <RulesLine rules={report.rules} t={t} />}
        {incomplete > 0 && <p className="mt-2 border-2 border-black p-2 font-bold uppercase">{t("report_incomplete").replace("{n}", incomplete)}</p>}
      </div>

      <div role="tablist" className="flex flex-wrap gap-2 print:hidden">
        {tabs.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-xl text-sm font-bold border ${tab === k ? "bg-yellow-500 text-black border-yellow-500" : "bg-white/5 text-slate-300 border-white/10"}`}>
            {label}
          </button>
        ))}
      </div>

      <ErrorBox error={error} />
      {loading && <Spinner />}
      {report && !loading && (
        <div className="space-y-4">
          {report.warnings.map((w) => <Notice key={w} color={w.startsWith("warn") ? "yellow" : "blue"}>{t(w)}</Notice>)}
          {report.kleinunternehmer?.warn && <Notice color={report.kleinunternehmer.exceeded ? "red" : "yellow"}>{report.kleinunternehmer.exceeded ? t("ku_exceeded") : t("ku_warn").replace("{p}", Math.round(report.kleinunternehmer.ratio * 100))}</Notice>}
          {p.exportOnly && <Notice color="red">{t("notice_ev_unsupported")}</Notice>}
          {incomplete > 0 && (
            <Notice color="red">{t("report_incomplete").replace("{n}", incomplete)} <a className="underline" href="/bookings?review=1">{t("review_now")}</a></Notice>
          )}
          {report.ustva?.unclassified?.count > 0 && <Notice color="red">{t("ustva_unclassified").replace("{n}", report.ustva.unclassified.count)}</Notice>}

          {tab === "euer" && report.euer && <Euer e={report.euer} m={m} t={t} profile={p} company={company} owner={report.ownerAccounts} />}
          {tab === "ustva" && report.ustva?.available && <Ustva u={report.ustva} m={m} t={t} />}
          {tab === "journal" && <Journal rows={report.journal} m={m} t={t} language={language} company={company} />}
          {tab === "corporate" && report.corporate && <Corporate c={report.corporate} m={m} t={t} />}
          {tab === "export" && canExport && <Exports period={period} t={t} profile={p} incomplete={incomplete} />}
        </div>
      )}
      {report?.rules && <RulesLine rules={report.rules} t={t} />}
      <p className="text-xs text-slate-500">{t("disclaimer")}</p>
    </div>
  );
}

function euerRows(e, t) {
  const rows = [];
  if (e.vat) rows.push([t("euer_taxable_net"), e.income.taxable_net], [t("euer_exempt"), e.income.exempt], [t("euer_vat_collected"), e.income.vat_collected], [t("euer_vat_refund"), e.income.vat_refund]);
  else rows.push([e.kleinunternehmer ? t("euer_ku_income") : t("euer_income"), e.income.kleinunternehmer]);
  rows.push([t("euer_other_income"), e.income.other], [t("euer_total_income"), e.totalIncome]);
  Object.entries(e.expense.groups).forEach(([g, v]) => rows.push([t(`grp_${g}`), v]));
  if (e.vat) rows.push([t("euer_input_vat"), e.expense.input_vat], [t("euer_import_vat"), e.expense.import_vat], [t("euer_vat_paid"), e.expense.vat_paid]);
  rows.push([t("euer_total_expense"), e.totalExpense], [t("profit"), e.profit]);
  return rows;
}

function Euer({ e, m, t, profile, company, owner }) {
  if (e.count === 0 && e.unpaidCount === 0) return <EmptyState>{t("no_data_period")}</EmptyState>;
  return (
    <Card>
      {!profile.euerAllowed && !profile.freeMode && <div className="mb-4"><Notice color="blue">{t("pre_accounting_notice")}</Notice></div>}
      <div className="grid md:grid-cols-2 gap-8">
        <section>
          <h2 className="font-bold text-green-400 mb-3">{t("euer_income_title")}</h2>
          <Table rows={e.vat ? [
            [t("euer_taxable_net"), e.income.taxable_net], [t("euer_exempt"), e.income.exempt],
            [t("euer_vat_collected"), e.income.vat_collected], [t("euer_vat_refund"), e.income.vat_refund],
            [t("euer_other_income"), e.income.other],
          ] : [[e.kleinunternehmer ? t("euer_ku_income") : t("euer_income"), e.income.kleinunternehmer], [t("euer_other_income"), e.income.other]]}
            total={[t("euer_total_income"), e.totalIncome]} m={m} />
        </section>
        <section>
          <h2 className="font-bold text-red-400 mb-3">{t("euer_expense_title")}</h2>
          <Table rows={[
            ...Object.entries(e.expense.groups).map(([g, v]) => [t(`grp_${g}`), v]),
            ...(e.vat ? [[t("euer_input_vat"), e.expense.input_vat], [t("euer_import_vat"), e.expense.import_vat], [t("euer_vat_paid"), e.expense.vat_paid]] : []),
          ]} total={[t("euer_total_expense"), e.totalExpense]} m={m} />
          {Object.keys(e.expense.categories).length > 0 && (
            <details className="mt-3 text-sm text-slate-400">
              <summary className="cursor-pointer">{t("by_category")}</summary>
              <ul className="mt-2 space-y-1">{Object.entries(e.expense.categories).map(([c, v]) => <li key={c} className="flex justify-between"><span>{catLabel(company, c, t)}</span><span>{m(v)}</span></li>)}</ul>
            </details>
          )}
        </section>
      </div>
      <div className="mt-6 pt-4 border-t border-white/10 flex justify-between text-xl font-black text-white">
        <span>{profile.euerAllowed ? t("profit") : t("surplus_preliminary")}</span><span>{m(e.profit)}</span>
      </div>
      {owner && Object.values(owner.totals).some(Boolean) && (
        <section className="mt-6 rounded-2xl border border-white/10 p-4 text-sm text-slate-300">
          <h3 className="font-bold text-white mb-2">{t(`owner_title_${owner.mode}`)}</h3>
          <ul className="space-y-1">
            {Object.entries(owner.totals).filter(([, v]) => v).map(([k, v]) => {
              const kz = owner.euerLines && Object.entries(owner.euerLines).length ? { withdrawal: "122", deposit: "123" }[k] : null;
              return <li key={k} className="flex justify-between"><span>{t(`owner_kind_${k}`)}{kz && owner.euerLines[kz] ? ` (Kz ${kz})` : ""}</span><span>{m(v)}</span></li>;
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-500">{t("owner_not_profit")}</p>
        </section>
      )}
      {profile.euerAllowed && Object.keys(e.euerLines || {}).length > 0 && (
        <details className="mt-6 text-sm">
          <summary className="cursor-pointer font-bold text-slate-300">{t("euer_lines_title")}</summary>
          <table className="mt-3 w-full text-slate-300">
            <thead><tr className="text-xs text-slate-500"><th className="text-start py-1">{t("euer_kz")}</th><th className="text-end py-1">{t("amount")}</th></tr></thead>
            <tbody>
              {Object.entries(e.euerLines).sort(([a], [b]) => Number(a) - Number(b)).map(([kz, v]) => (
                <tr key={kz} className="border-t border-white/5"><td className="py-1">Kz {kz}</td><td className="py-1 text-end">{m(v)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-slate-500">{t("euer_lines_note")}</p>
        </details>
      )}
      <div className="mt-4 space-y-2 text-xs text-slate-500">
        <p>{t("by_payment_date_note")}</p>
        {e.unpaidCount > 0 && <p>{t("unpaid_excluded").replace("{n}", e.unpaidCount)}</p>}
        {e.expense.nonDeductible > 0 && <p>{t("non_deductible_note").replace("{a}", m(e.expense.nonDeductible))}</p>}
        {e.assetCandidates.length > 0 && <Notice>{t("gwg_warning").replace("{n}", e.assetCandidates.length)}</Notice>}
        <p>{t("no_income_tax_note")}</p>
      </div>
    </Card>
  );
}

function Ustva({ u, m, t }) {
  return (
    <Card>
      <p className="text-sm text-slate-400 mb-4">{u.method === "ist" ? t("ustva_ist") : t("ustva_soll")}</p>
      <table className="w-full text-sm">
        <thead className="text-slate-400"><tr><th className="text-start p-2">Kz</th><th className="text-start p-2">{t("description")}</th><th className="text-end p-2">{t("base_or_amount")}</th><th className="text-end p-2">{t("tax")}</th></tr></thead>
        <tbody className="divide-y divide-white/5">
          {UST_KZ.map(([kz, key]) => (
            <tr key={kz}>
              <td className="p-2 font-mono text-yellow-500">{kz}</td>
              <td className="p-2 text-slate-300">{t(key)}</td>
              <td className="p-2 text-end text-white">{m(u.kz[kz] || 0)}</td>
              <td className="p-2 text-end text-slate-400">{kz === "81" ? m(u.tax[81]) : kz === "86" ? m(u.tax[86]) : kz === "35" ? `${m(u.tax[36])} (Kz 36)` : ""}</td>
            </tr>
          ))}
          <tr className="font-black text-white text-base">
            <td className="p-2 font-mono text-yellow-500">83</td>
            <td className="p-2">{t("kz83")}</td>
            <td className="p-2 text-end" colSpan={2}>{m(u.kz83)} {u.kz83 < 0 && <Badge color="green">{t("refund")}</Badge>}</td>
          </tr>
        </tbody>
      </table>
      <p className="text-xs text-slate-500 mt-4">{t("ustva_note")}</p>
    </Card>
  );
}

function Journal({ rows, m, t, language, company }) {
  if (!rows.length) return <EmptyState>{t("no_data_period")}</EmptyState>;
  return (
    <div className="glass rounded-3xl border border-white/5 overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-white/5 text-slate-300"><tr>
          <th className="p-3 text-start">{t("doc_date")}</th><th className="p-3 text-start">{t("payment_date")}</th><th className="p-3 text-start">{t("title")}</th>
          <th className="p-3 text-start">{t("category")}</th><th className="p-3 text-end">{t("net")}</th><th className="p-3 text-end">{t("vat")}</th><th className="p-3 text-end">{t("gross")}</th>
        </tr></thead>
        <tbody className="divide-y divide-white/5">
          {rows.map((b) => (
            <tr key={b.id}>
              <td className="p-3">{fmtDate(b.docDate, language)}</td><td className="p-3">{fmtDate(b.paymentDate, language)}</td>
              <td className="p-3 text-white">{b.title} <span className={b.type === "income" ? "text-green-400" : "text-red-400"}>({t(b.type)})</span></td>
              <td className="p-3 text-slate-400">{catLabel(company, b.category, t)}</td>
              <td className="p-3 text-end">{m(b.netCents)}</td><td className="p-3 text-end">{m(b.vatCents)}</td><td className="p-3 text-end font-bold text-white">{m(b.grossCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Corporate({ c, m, t }) {
  return (
    <Card>
      <Notice color="blue">{t("corporate_estimate_notice")}</Notice>
      <div className="mt-4">
        <Table rows={[
          [`${t("profit_basis")} (${t("fiscal_year")} ${c.fiscalYear})`, c.base],
          [t("kst"), c.kst], [t("soli"), c.soli], [`${t("gewst")} (${t("hebesatz")} ${c.hebesatz} %)`, c.gewst],
        ]} total={[t("total_estimate"), c.total]} m={m} />
      </div>
    </Card>
  );
}

function Exports({ period, t, profile, incomplete }) {
  const [accept, setAccept] = useState(false);
  const blocked = incomplete > 0 && !accept;
  const q = `from=${period.from}&to=${period.to}${incomplete > 0 && accept ? "&confirmIncomplete=1" : ""}`;
  const linkCls = `px-4 py-2 rounded-xl text-sm font-bold bg-white/5 border border-white/10 text-white hover:bg-white/10 ${blocked ? "pointer-events-none opacity-40" : ""}`;
  const tables = ["bookings", "invoices", "invoice_lines", ...(profile.features?.owner_accounts ? ["owner_transactions"] : []), "customers", ...(profile.features?.supplier_invoices ? ["suppliers"] : []), "audit_log"];
  return (
    <Card className="space-y-6">
      {incomplete > 0 && (
        <label className="flex items-start gap-3 text-sm text-red-200 rounded-2xl border border-red-500/30 bg-red-500/5 p-4">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
          <span>{t("export_incomplete_accept").replace("{n}", incomplete)}</span>
        </label>
      )}
      <div>
        <h2 className="font-bold text-white mb-2">{t("gobd_export")}</h2>
        <p className="text-sm text-slate-400 mb-3">{t("gobd_export_desc")}</p>
        <div className="flex flex-wrap gap-2">
          {tables.map((tb) => (
            <a key={tb} href={`/api/export/gobd?table=${tb}${["customers", "suppliers", "audit_log"].includes(tb) ? "" : `&${q}`}`} aria-disabled={tb === "bookings" && blocked} className={tb === "bookings" ? linkCls : linkCls.replace("pointer-events-none opacity-40", "")}>
              {t(`tbl_${tb}`)} (CSV)
            </a>
          ))}
        </div>
      </div>
      {!profile.freeMode && (
        <div>
          <h2 className="font-bold text-white mb-2">{t("datev_export")}</h2>
          <p className="text-sm text-slate-400 mb-3">{t("datev_export_desc")}</p>
          <a href={`/api/export/datev?${q}`} aria-disabled={blocked} className={`${linkCls} inline-block`}>DATEV EXTF (CSV)</a>
        </div>
      )}
      <a href="/verfahrensdokumentation" className="text-sm text-yellow-500 underline">{t("procedure_doc")}</a>
    </Card>
  );
}

function Table({ rows, total, m }) {
  return (
    <dl className="space-y-1.5 text-sm">
      {rows.map(([label, v]) => (
        <div key={label} className="flex justify-between gap-4 text-slate-300"><dt>{label}</dt><dd className="whitespace-nowrap">{m(v)}</dd></div>
      ))}
      {total && <div className="flex justify-between gap-4 pt-2 border-t border-white/10 font-bold text-white"><dt>{total[0]}</dt><dd>{m(total[1])}</dd></div>}
    </dl>
  );
}

/** Rules version and the year whose legal values were applied (shown on screen and in print). */
function RulesLine({ rules, t }) {
  return (
    <p className="text-xs text-slate-500 print:text-black">
      {t("rules_version").replace("{v}", rules.version).replace("{y}", rules.validForYear)}
      {rules.approximate && <> · {t("rules_approximate").replace("{y}", rules.requestedYear)}</>}
    </p>
  );
}
