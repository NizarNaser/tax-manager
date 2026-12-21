// Machine-readable exports for tax audits (GoBD, "Datenträgerüberlassung") and
// for the tax advisor (DATEV-style booking batch). Column definitions are the
// single source of truth: the Verfahrensdokumentation page renders them too.

import { minorToDecimalString } from "./money";
import { currencyDigits } from "./currency";
import { categoryOf } from "./rules/categories";
import { getProfile } from "./rules";

export const GOBD_TABLES = {
  bookings: {
    title: "Buchungen / Belege",
    columns: [
      ["id", "Interne laufende ID der Buchung"],
      ["type", "income = Einnahme, expense = Ausgabe"],
      ["category", "Kategorie (Gruppierung Anlage EÜR)"],
      ["title", "Buchungstext"],
      ["counterparty", "Geschäftspartner"],
      ["docDate", "Belegdatum (JJJJ-MM-TT)"],
      ["paymentDate", "Zahlungsdatum, Zu-/Abfluss (JJJJ-MM-TT), leer = offen"],
      ["gross", "Bruttobetrag, Dezimalpunkt"],
      ["net", "Nettobetrag, Dezimalpunkt"],
      ["vat", "Umsatzsteuer/Vorsteuer, Dezimalpunkt"],
      ["vatRate", "Steuersatz in Prozent (leer = nicht klassifiziert)"],
      ["vatReason", "Grund bei 0 % (z. B. ic_supply, export, not_taxable)"],
      ["needsReview", "1 = Steuerklassifizierung fehlt (aus Altdaten), nicht in UStVA/EÜR enthalten"],
      ["status", "active, reversed (storniert) oder reversal (Stornobuchung)"],
      ["reversesBookingId", "Bei Stornobuchung: ID der stornierten Buchung"],
      ["salesInvoiceId", "Verknüpfte Ausgangsrechnung (ID)"],
      ["receiptSha256", "SHA-256 der Belegdatei"],
      ["createdAt", "Erfassungszeitpunkt (UTC, ISO 8601)"],
      ["lockedAt", "Festschreibungszeitpunkt (UTC, ISO 8601)"],
    ],
  },
  invoices: {
    title: "Ausgangsrechnungen",
    columns: [
      ["id", "Interne ID"],
      ["kind", "invoice = Rechnung, credit_note = Stornorechnung/Gutschrift"],
      ["number", "Rechnungsnummer (fortlaufend, lückenlos je Geschäftsjahr)"],
      ["status", "issued, paid, cancelled"],
      ["issueDate", "Rechnungsdatum"],
      ["serviceDateFrom", "Leistungsdatum / Beginn Leistungszeitraum"],
      ["serviceDateTo", "Ende Leistungszeitraum"],
      ["customer", "Leistungsempfänger"],
      ["customerVatId", "USt-IdNr. des Leistungsempfängers"],
      ["net", "Nettobetrag"],
      ["vat", "Umsatzsteuer"],
      ["gross", "Bruttobetrag"],
      ["currency", "Währung (ISO 4217)"],
      ["taxMode", "Besteuerungsart zum Zeitpunkt der Ausstellung"],
      ["zeroRateReason", "Grund für 0 % (z. B. reverse_charge_13b)"],
      ["cancelsInvoiceId", "Bei Storno: ID der Originalrechnung"],
      ["paidAt", "Zahlungseingang (bei Stornorechnung: Datum der Erstattung)"],
      ["refundStatus", "Bei Storno einer bezahlten Rechnung: open = Erstattung offen, refunded = erstattet"],
      ["contentHash", "SHA-256 über den kanonischen Rechnungsinhalt"],
      ["issuedAt", "Ausstellungszeitpunkt (UTC)"],
    ],
  },
  invoice_lines: {
    title: "Rechnungspositionen",
    columns: [
      ["invoiceId", "ID der Rechnung"],
      ["position", "Positionsnummer"],
      ["description", "Bezeichnung der Leistung"],
      ["quantity", "Menge"],
      ["unit", "Einheit"],
      ["unitPrice", "Einzelpreis netto"],
      ["discountPercent", "Rabatt in Prozent"],
      ["vatRate", "Steuersatz"],
      ["net", "Positionsbetrag netto"],
    ],
  },
  owner_transactions: {
    title: "Privatentnahmen/-einlagen, Gesellschafterkonten und -darlehen",
    columns: [
      ["id", "Interne ID"], ["mode", "private = Privatkonto, partner_capital = Gesellschafterkonto, shareholder_loan = Gesellschafterdarlehen"],
      ["kind", "Art (withdrawal, deposit, loan_received, loan_repaid, capital_contribution)"], ["partner", "Gesellschafter/Teilhaber"],
      ["date", "Datum (JJJJ-MM-TT)"], ["amount", "Betrag, Dezimalpunkt (negativ = Storno)"], ["description", "Text"],
      ["status", "active, reversed oder reversal"], ["reversesId", "Bei Storno: ID des stornierten Eintrags"],
      ["createdAt", "Erfassungszeitpunkt (UTC)"], ["lockedAt", "Festschreibungszeitpunkt (UTC)"],
    ],
  },
  customers: {
    title: "Kunden",
    columns: [
      ["id", "Interne ID"], ["name", "Name"], ["street", "Straße"], ["zip", "PLZ"], ["city", "Ort"],
      ["country", "Land (ISO)"], ["type", "B2B / B2C"], ["vatId", "USt-IdNr."], ["email", "E-Mail"],
    ],
  },
  suppliers: {
    title: "Lieferanten",
    columns: [
      ["id", "Interne ID"], ["name", "Name"], ["street", "Straße"], ["zip", "PLZ"], ["city", "Ort"],
      ["country", "Land (ISO)"], ["vatId", "USt-IdNr."], ["taxNumber", "Steuernummer"], ["iban", "IBAN"],
      ["taxTreatment", "Steuerliche Behandlung: domestic, reverse_charge (§ 13b UStG), import"], ["archived", "1 = archiviert"],
    ],
  },
  audit_log: {
    title: "Änderungsprotokoll",
    columns: [
      ["id", "Laufende ID"], ["createdAt", "Zeitpunkt (UTC)"], ["userEmail", "Benutzer"],
      ["entity", "Objektart"], ["entityId", "Objekt-ID"], ["action", "Aktion"],
      ["changes", "Änderungen (JSON)"], ["prevHash", "Hash des vorherigen Eintrags"], ["hash", "Hash dieses Eintrags"],
    ],
  },
};

/** CSV cell: quoted, with protection against spreadsheet formula injection. */
export function csvCell(v, { text = true } = {}) {
  if (v === null || v === undefined) return "";
  let s = v instanceof Date ? v.toISOString() : typeof v === "object" ? JSON.stringify(v) : String(v);
  if (text && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function toCsv(columns, rows, numericCols = []) {
  const head = columns.map((c) => csvCell(c, { text: false })).join(";");
  const body = rows.map((r) => columns.map((c) => csvCell(r[c], { text: !numericCols.includes(c) })).join(";"));
  return "\uFEFF" + [head, ...body].join("\r\n") + "\r\n";
}

export function gobdRows(table, data, currency) {
  const d = currencyDigits(currency);
  const m = (c) => (c === null || c === undefined ? "" : minorToDecimalString(c, d));
  switch (table) {
    case "bookings":
      return data.map((b) => ({
        ...b, gross: m(b.grossCents), net: m(b.netCents), vat: m(b.vatCents),
        receiptSha256: b.Upload?.sha256 || "",
        needsReview: b.needsReview ? 1 : 0,
      }));
    case "invoices":
      return data.map((i) => ({
        ...i, customer: i.customerSnapshot?.name || "", customerVatId: i.customerSnapshot?.vatId || "",
        net: m(i.netCents), vat: m(i.vatCents), gross: m(i.grossCents),
      }));
    case "owner_transactions":
      return data.map((o) => ({ ...o, amount: m(o.amountCents) }));
    case "invoice_lines":
      return data.map((l) => ({ ...l, unitPrice: m(l.unitPriceCents), net: m(l.netCents) }));
    default:
      return data;
  }
}

export const NUMERIC_COLUMNS = ["amount", "reversesId", "gross", "net", "vat", "vatRate", "quantity", "unitPrice", "discountPercent", "id", "position"];

// ---- DATEV-style booking batch (EXTF Buchungsstapel, reduced column set) ----------

// SKR03/SKR04 "Automatikkonten": VAT is derived by the account, no BU key allowed.
const AUTOMATIC_ACCOUNTS = new Set(["8400", "8300", "3400", "3300", "4400", "4300", "5400", "5300"]);
const BANK = { SKR03: "1200", SKR04: "1800" };

function buKey(b, account, ku) {
  if (ku || AUTOMATIC_ACCOUNTS.has(account)) return "";
  const rate = Number(b.vatRate || 0);
  if (!rate) return "";
  if (b.type === "income") return rate === 19 ? "3" : rate === 7 ? "2" : "";
  return rate === 19 ? "9" : rate === 7 ? "8" : "";
}

export function datevCsv({ company, bookings, period, incomplete = 0 }) {
  const profile = getProfile(company);
  const chart = company.chartOfAccounts === "SKR04" ? "skr04" : "skr03";
  const bank = BANK[company.chartOfAccounts] || BANK.SKR03;
  const d = currencyDigits(company.currency);
  const fmt = (c) => minorToDecimalString(Math.abs(c), d).replace(".", ",");
  const ddmm = (iso) => `${iso.slice(8, 10)}${iso.slice(5, 7)}`;
  const now = new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 17);
  const fyStart = `${period.from.slice(0, 4)}${String(company.fiscalYearStartMonth).padStart(2, "0")}01`;

  const header = [
    '"EXTF"', 700, 21, '"Buchungsstapel"', 13, now, "", '"TM"', '""', '""', 0, 0, fyStart, 4,
    period.from.replace(/-/g, ""), period.to.replace(/-/g, ""),
    incomplete ? `"UNVOLLSTAENDIG ${incomplete} ohne USt-Klassifizierung"` : '"TaxManager Export"', '""', 1, 0, 0, `"${company.currency}"`,
  ].join(";");
  const cols = ["Umsatz (ohne Soll/Haben-Kz)", "Soll/Haben-Kennzeichen", "WKZ Umsatz", "Kurs", "Basis-Umsatz", "WKZ Basis-Umsatz",
    "Konto", "Gegenkonto (ohne BU-Schlüssel)", "BU-Schlüssel", "Belegdatum", "Belegfeld 1", "Belegfeld 2", "Skonto", "Buchungstext"];

  const rows = bookings
    // bookings without VAT classification cannot get an account / BU key: left out (see header)
    .filter((b) => !b.needsReview && b.paymentDate && b.paymentDate >= period.from && b.paymentDate <= period.to)
    .map((b) => {
      const cat = categoryOf(company, b.type, b.category);
      const account = cat?.[chart] || (b.type === "income" ? "8400" : "4900");
      // Konto = bank; income = debit bank (S), expense = credit bank (H); negative amounts flip.
      let sh = b.type === "income" ? "S" : "H";
      if (b.grossCents < 0) sh = sh === "S" ? "H" : "S";
      return [
        fmt(b.grossCents), `"${sh}"`, `"${company.currency}"`, "", "", "", bank, account, buKey(b, account, profile.kleinunternehmer),
        ddmm(b.docDate), csvCell(String(b.id)), "", "", csvCell(String(b.title).slice(0, 60)),
      ].join(";");
    });
  return [header, cols.map((c) => `"${c}"`).join(";"), ...rows].join("\r\n") + "\r\n";
}
