// Locale-aware formatting (client and server safe).
import { currencyDigits } from "./currency";
import { minorToDecimalString } from "./money";

const LOCALES = { de: "de-DE", en: "en-GB", ar: "ar-u-nu-latn", fr: "fr-FR", uk: "uk-UA", ru: "ru-RU" };
export const localeFor = (lang) => LOCALES[lang] || "de-DE";

export function fmtMoney(minor, currency = "EUR", lang = "de") {
  if (minor === null || minor === undefined || Number.isNaN(Number(minor))) return "–";
  const digits = currencyDigits(currency);
  const value = Number(minorToDecimalString(Number(minor), digits));
  try {
    return new Intl.NumberFormat(localeFor(lang), { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
  } catch {
    return `${minorToDecimalString(Number(minor), digits)} ${currency}`;
  }
}

/** Minor units -> editable input string, e.g. 12345 -> "123.45". */
export const minorToInput = (minor, currency = "EUR") =>
  minor === null || minor === undefined ? "" : minorToDecimalString(Number(minor), currencyDigits(currency));

export function fmtDate(iso, lang = "de") {
  if (!iso) return "–";
  const d = new Date(String(iso).length === 10 ? `${iso}T00:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return "–";
  return new Intl.DateTimeFormat(localeFor(lang), { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(d);
}

export function fmtDateTime(iso, lang = "de") {
  if (!iso) return "–";
  return new Intl.DateTimeFormat(localeFor(lang), { dateStyle: "short", timeStyle: "short" }).format(new Date(iso));
}

export function fmtNumber(n, lang = "de", maxDigits = 3) {
  return new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: maxDigits }).format(Number(n));
}

export function countryName(code, lang = "de") {
  try {
    return new Intl.DisplayNames([localeFor(lang).split("-u-")[0]], { type: "region" }).of(code) || code;
  } catch {
    return code;
  }
}

export function currencyName(code, lang = "de") {
  try {
    return new Intl.DisplayNames([localeFor(lang).split("-u-")[0]], { type: "currency" }).of(code) || code;
  } catch {
    return code;
  }
}

export const todayIso = () => new Date().toISOString().slice(0, 10);
