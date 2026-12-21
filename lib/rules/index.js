// Rule registry. A RulePack describes everything country specific:
//
// interface RulePack {
//   country: string            // ISO 3166-1 alpha-2
//   supported: boolean         // false => "free bookkeeping mode only"
//   currency: string
//   vatRates: number[]
//   defaultVatRate: number
//   zeroRateReasons: Record<string, { kz?, note: {de,en}, requiresCustomerVatId }>
//   legalForms: Record<string, LegalFormProfile>
//   categories: { income: Record<string, Category>, expense: Record<string, Category> }
//   taxModes: string[]
//   kleinunternehmer?: {...}
//   retention: { bookingDocumentsYears, businessLettersYears, booksYears }
//   ...
// }
//
// Only Germany is shipped as a complete pack. Other countries must be added by
// someone with legal review; until then companies outside Germany run in
// "free bookkeeping mode" (records, no invoice/tax rules, no tax reports).

import { germany, categories as deCategories } from "./de";

const genericProfile = {
  key: "other",
  bookkeeping: "free",
  incomeTax: "unknown",
  tradeTax: false,
  requiredFields: ["legalName", "street", "zip", "city", "country"],
  invoiceFooter: ["legalName", "address", "taxNumberOrVatId", "bank"],
  reports: ["journal"],
  warnings: ["notice_country_unsupported"],
  freeMode: true,
};

export const genericPack = {
  country: "*",
  supported: false,
  currency: "EUR",
  vatRates: [0],
  defaultVatRate: 0,
  zeroRateReasons: {},
  legalForms: { other: genericProfile },
  categories: deCategories, // categories are neutral labels; account numbers are not used outside DE
  taxModes: ["none"],
  vatPeriods: [],
  retention: { bookingDocumentsYears: 10, businessLettersYears: 10, booksYears: 10 },
};

const PACKS = { DE: germany };

export const SUPPORTED_COUNTRIES = Object.keys(PACKS);

export { COUNTRIES as COUNTRY_OPTIONS } from "../currency";

export const EU_COUNTRIES = [
  "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE",
  "IT", "LT", "LU", "LV", "MT", "NL", "PL", "PT", "RO", "SE", "SI", "SK",
];

export function getRulePack(country) {
  return PACKS[String(country || "").toUpperCase()] || genericPack;
}

/** Profile of a company = rule pack + legal form profile + derived flags. */
export function getProfile(company) {
  const pack = getRulePack(company?.country);
  const form = pack.supported ? pack.legalForms[company?.legalForm] : null;
  const profile = form || genericProfile;
  const kleinunternehmer = pack.supported && company?.taxMode === "kleinunternehmer";
  return {
    pack,
    form: profile,
    legalForm: profile.key,
    supported: pack.supported && !!form,
    exportOnly: !!profile.exportOnly,
    freeMode: !pack.supported || !form,
    kleinunternehmer,
    // Free mode (country without a rule pack): the user may define own tax rates;
    // they are applied to invoices, but no legal notes or tax reports are produced.
    vatEnabled: pack.supported
      ? !!form && !kleinunternehmer && !profile.exportOnly
      : customRates(company).length > 0,
    vatRates: pack.supported ? pack.vatRates : [...new Set([...customRates(company), 0])].sort((a, b) => b - a),
    euerAllowed: profile.bookkeeping === "euer",
    corporation: !!profile.corporation,
    reports: profile.reports.filter((r) => !(r === "ustva" && kleinunternehmer)),
  };
}

export function customRates(company) {
  const list = Array.isArray(company?.customVatRates) ? company.customVatRates : [];
  return list.map(Number).filter((n) => Number.isFinite(n) && n > 0 && n < 100);
}

export function listLegalForms(country) {
  return Object.keys(getRulePack(country).legalForms);
}

/** Which company fields are required (and missing) before invoices may be issued. */
export function missingRequiredFields(company) {
  const { form } = getProfile(company);
  const missing = [];
  for (const f of form.requiredFields) {
    if (f === "taxNumberOrVatId") {
      if (!company.taxNumber && !company.vatId) missing.push(f);
    } else if (f === "partners" || f === "managingDirectors") {
      const list = Array.isArray(company[f]) ? company[f].filter((p) => p && String(p).trim()) : [];
      const min = f === "partners" ? 2 : 1;
      if (list.length < min) missing.push(f);
    } else if (!company[f] || !String(company[f]).trim()) {
      missing.push(f);
    }
  }
  return missing;
}

/** Display name incl. mandatory legal form suffix (e.g. "Muster UG (haftungsbeschränkt)"). */
export function displayCompanyName(company) {
  const { form } = getProfile(company);
  const name = String(company?.legalName || company?.name || "").trim();
  if (!form.nameSuffix || !name) return name;
  const lower = name.toLowerCase();
  const suffix = form.nameSuffix.toLowerCase();
  if (lower.includes(suffix) || (form.key === "ug" && lower.includes("ug"))) return name;
  return `${name} ${form.nameSuffix}`;
}

/**
 * Obligations shown to the user (dashboard / onboarding checklist). The list comes from
 * the legal form profile in the rule pack; only "obl_vat" depends on the tax mode.
 */
export function obligationChecklist(company) {
  const p = getProfile(company);
  if (p.freeMode) return ["obl_free_mode"];
  return (p.form.obligations || []).map((k) => (k === "obl_vat" ? (p.kleinunternehmer ? "obl_kleinunternehmer" : "obl_ustva") : k));
}

/** All 0 % classifications allowed for a booking (invoice reasons + booking-only reasons). */
export function bookingZeroReasonKeys(company) {
  const { pack } = getProfile(company);
  return [...Object.keys(pack.zeroRateReasons || {}), ...Object.keys(pack.bookingZeroReasons || {})];
}

/** ELSTER Kennzahl for a 0 % reason; null = not reported (not taxable), undefined = unknown. */
export function zeroReasonKz(pack, reason) {
  if (!reason) return undefined;
  if (pack.zeroRateReasons?.[reason]) return pack.zeroRateReasons[reason].kz;
  if (pack.bookingZeroReasons && reason in pack.bookingZeroReasons) return pack.bookingZeroReasons[reason].kz;
  return undefined;
}
