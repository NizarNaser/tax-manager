"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLanguage } from "../../../../components/LanguageContext";
import { api } from "../../../../lib/client";
import { docT } from "../../../../lib/docI18n";
import { fmtMoney, fmtDate, fmtNumber, countryName } from "../../../../lib/format";
import { getRulePack, getProfile } from "../../../../lib/rules";

/**
 * Printable invoice (§ 14 UStG). Only issued sales invoices are printed here;
 * expense receipts are never rendered as an invoice.
 */
export default function PrintInvoicePage() {
  const { id } = useParams();
  const { t: uiT } = useLanguage();
  const [inv, setInv] = useState(null);
  const [company, setCompany] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api(`/api/invoices/${id}`), api("/api/company")])
      .then(([i, c]) => { setInv(i); setCompany(c); })
      .catch(setError);
  }, [id]);

  if (error) return <p className="p-10 text-center text-white">{uiT(`err_${error.code}`)}</p>;
  if (!inv || !company) return <p className="p-10 text-center text-white">{uiT("processing")}</p>;
  if (inv.status === "draft") return <p className="p-10 text-center text-white">{uiT("err_invoice_not_issued")}</p>;

  const lang = inv.language || "de";
  const t = docT(lang);
  const s = inv.sellerSnapshot || {};
  const c = inv.customerSnapshot;
  const cur = inv.currency;
  const m = (v) => fmtMoney(v, cur, lang);
  const d = (v) => fmtDate(v, lang);
  const pack = getRulePack(s.country);
  const profile = getProfile({ country: s.country, legalForm: s.legalForm, taxMode: inv.taxMode });
  const ku = inv.taxMode === "kleinunternehmer";
  const reason = inv.zeroRateReason ? pack.zeroRateReasons?.[inv.zeroRateReason] : null;
  const taxLabel = profile.freeMode && s.taxLabel ? s.taxLabel : t("vat");
  const lines = [...(inv.lines || [])].sort((a, b) => a.position - b.position);
  const title = inv.kind === "credit_note" ? t("credit_note") : inv.smallAmount ? t("small_invoice") : t("invoice");
  const legalNotes = [];
  if (ku && pack.kleinunternehmer) legalNotes.push(pack.kleinunternehmer.note.de, ...(lang === "en" ? [pack.kleinunternehmer.note.en] : []));
  if (reason) legalNotes.push(reason.note.de, ...(lang === "en" ? [reason.note.en] : []));

  return (
    <div className="bg-slate-200 min-h-screen print:bg-white">
      <div className="print:hidden bg-slate-900 text-white p-4 flex justify-between items-center">
        <button onClick={() => window.close()} className="px-4 py-2 bg-white/10 rounded-xl font-bold">{uiT("back")}</button>
        <button onClick={() => window.print()} className="px-6 py-2 bg-blue-500 rounded-xl font-bold">{uiT("print")}</button>
      </div>

      <article dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}
        className="max-w-[210mm] mx-auto my-6 print:my-0 bg-white text-slate-900 p-[15mm] shadow-xl print:shadow-none text-[10.5pt] leading-snug font-[family-name:var(--font-inter)]">
        <header className="flex justify-between items-start gap-8 mb-10">
          <div>
            {company.logoUrl && company.logoUploadId === s.logoUploadId && <img src={company.logoUrl} alt="" className="max-h-20 max-w-[200px] object-contain mb-3" />}
            <p className="text-[8pt] text-slate-500 underline mb-6">{[s.name, s.street, `${s.zip} ${s.city}`].filter(Boolean).join(" · ")}</p>
            {c ? (
              <address className="not-italic">
                <p className="text-[8pt] uppercase text-slate-500 mb-1">{t("recipient")}</p>
                <p className="font-bold">{c.name}</p>
                <p>{c.street}</p>
                <p>{c.zip} {c.city}</p>
                {c.country !== s.country && <p>{countryName(c.country, lang)}</p>}
                {c.vatId && <p className="mt-1 text-[9pt]">{t("customer_vat_id")}: {c.vatId}</p>}
              </address>
            ) : null}
          </div>
          <div className="text-end text-[9pt] space-y-0.5">
            <p className="font-bold text-[11pt]">{s.name}</p>
            <p>{s.street}</p>
            <p>{s.zip} {s.city}</p>
            <p>{countryName(s.country, lang)}</p>
            {s.phone && <p>{t("phone")}: {s.phone}</p>}
            {s.email && <p>{t("email")}: {s.email}</p>}
            {s.website && <p>{s.website}</p>}
          </div>
        </header>

        <h1 className="text-2xl font-black mb-4">{title}</h1>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-0.5 mb-8 text-[10pt]">
          <dt className="text-slate-500">{t("invoice_no")}</dt><dd className="font-bold">{inv.number}</dd>
          <dt className="text-slate-500">{t("invoice_date")}</dt><dd>{d(inv.issueDate)}</dd>
          {(inv.serviceDateFrom || inv.serviceDateTo) && (
            inv.serviceDateTo && inv.serviceDateFrom && inv.serviceDateTo !== inv.serviceDateFrom
              ? <><dt className="text-slate-500">{t("service_period")}</dt><dd>{d(inv.serviceDateFrom)} – {d(inv.serviceDateTo)}</dd></>
              : <><dt className="text-slate-500">{t("service_date")}</dt><dd>{d(inv.serviceDateFrom || inv.serviceDateTo)}</dd></>
          )}
          {inv.kind === "credit_note" && inv.cancelsInvoiceId && (
            <><dt className="text-slate-500">{t("cancels")}</dt><dd>{(inv.notes || "").match(/Nr\. (\S+)/)?.[1] || inv.cancelsInvoiceId}</dd></>
          )}
        </dl>

        <table className="w-full mb-6 text-[9.5pt]">
          <thead>
            <tr className="border-b-2 border-slate-800">
              <th className="py-2 text-start w-10">{t("pos")}</th>
              <th className="py-2 text-start">{t("description")}</th>
              <th className="py-2 text-end">{t("qty")}</th>
              <th className="py-2 text-start ps-2">{t("unit")}</th>
              <th className="py-2 text-end">{t(ku ? "unit_price_ku" : "unit_price")}</th>
              {!ku && <th className="py-2 text-end">{taxLabel}</th>}
              <th className="py-2 text-end">{t(ku ? "line_total_ku" : "line_total")}</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.position} className="border-b border-slate-200 align-top">
                <td className="py-2">{l.position}</td>
                <td className="py-2 whitespace-pre-wrap">{l.description}{Number(l.discountPercent) > 0 && <span className="block text-[8pt] text-slate-500">{t("discount")} {fmtNumber(l.discountPercent, lang)} %</span>}</td>
                <td className="py-2 text-end">{fmtNumber(l.quantity, lang)}</td>
                <td className="py-2 ps-2">{l.unit}</td>
                <td className="py-2 text-end whitespace-nowrap">{m(l.unitPriceCents)}</td>
                {!ku && <td className="py-2 text-end">{fmtNumber(l.vatRate, lang)} %</td>}
                <td className="py-2 text-end whitespace-nowrap">{m(l.netCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end mb-8">
          <dl className="w-80 space-y-1 text-[10pt]">
            {inv.discountCents !== 0 && <><Line label={t("subtotal")} value={m(inv.subtotalCents)} /><Line label={t("discount")} value={`− ${m(Math.abs(inv.discountCents))}`} /></>}
            {/* § 19 invoices: only "Gesamtbetrag", no "Nettobetrag" line */}
            {!ku && <Line label={t("net_total")} value={m(inv.netCents)} />}
            {!ku && (inv.rates || []).map((r) => (
              <Line key={r.rate} label={`${taxLabel} ${fmtNumber(r.rate, lang)} % ${t("on")} ${m(r.netCents)}`} value={m(r.vatCents)} />
            ))}
            <div className="border-t-2 border-slate-800 pt-1"><Line label={t("gross_total")} value={m(inv.grossCents)} strong /></div>
          </dl>
        </div>

        {legalNotes.length > 0 && (
          <div className="mb-6 text-[9.5pt] font-bold space-y-1">{legalNotes.map((n) => <p key={n}>{n}</p>)}</div>
        )}
        {inv.notes && <p className="mb-6 text-[9.5pt] whitespace-pre-wrap">{inv.notes}</p>}
        {inv.kind === "invoice" && (
          <p className="mb-8 text-[9.5pt]">
            {inv.paymentTermDays > 0 ? `${t("payable_until")} ${d(inv.dueDate)}.` : `${t("payable_now")}.`}
          </p>
        )}

        <footer className="border-t border-slate-300 pt-3 grid grid-cols-3 gap-4 text-[7.5pt] text-slate-600">
          <div>
            <p className="font-bold text-slate-800">{s.name}</p>
            <p>{s.street}, {s.zip} {s.city}</p>
            {s.ownerName && <p>{t("owner")}: {s.ownerName}</p>}
            {s.partners?.length > 0 && <p>{t("partners")}: {s.partners.join(", ")}</p>}
            {s.managingDirectors?.length > 0 && <p>{t("managing_directors")}: {s.managingDirectors.join(", ")}</p>}
          </div>
          <div>
            {s.registeredSeat && <p>{t("seat")}: {s.registeredSeat}</p>}
            {s.registerCourt && <p>{t("register")}: {s.registerCourt}</p>}
            {s.registerNumber && <p>{s.registerNumber}</p>}
            {s.taxNumber && <p>{t("tax_number")}: {s.taxNumber}</p>}
            {s.vatId && <p>{t("vat_id")}: {s.vatId}</p>}
          </div>
          <div>
            {s.iban && <><p className="font-bold text-slate-800">{t("bank")}</p><p>{s.bankName}</p><p>IBAN: {s.iban}</p>{s.bic && <p>BIC: {s.bic}</p>}</>}
          </div>
          {s.footerText && <p className="col-span-3 whitespace-pre-wrap">{s.footerText}</p>}
        </footer>
      </article>
    </div>
  );
}

function Line({ label, value, strong }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-black text-[12pt]" : ""}`}>
      <dt>{label}</dt><dd className="whitespace-nowrap">{value}</dd>
    </div>
  );
}
