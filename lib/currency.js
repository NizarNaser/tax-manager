// Worldwide countries & currencies.
// Country names / currency names are rendered with Intl.DisplayNames in the UI
// language, so no translated lists have to be maintained here.

// ISO 3166-1 alpha-2 -> ISO 4217 default currency.
export const COUNTRY_CURRENCY = {
  AD: "EUR", AE: "AED", AF: "AFN", AG: "XCD", AL: "ALL", AM: "AMD", AO: "AOA", AR: "ARS", AT: "EUR",
  AU: "AUD", AZ: "AZN", BA: "BAM", BB: "BBD", BD: "BDT", BE: "EUR", BF: "XOF", BG: "BGN", BH: "BHD",
  BI: "BIF", BJ: "XOF", BN: "BND", BO: "BOB", BR: "BRL", BS: "BSD", BT: "BTN", BW: "BWP", BY: "BYN",
  BZ: "BZD", CA: "CAD", CD: "CDF", CF: "XAF", CG: "XAF", CH: "CHF", CI: "XOF", CL: "CLP", CM: "XAF",
  CN: "CNY", CO: "COP", CR: "CRC", CU: "CUP", CV: "CVE", CY: "EUR", CZ: "CZK", DE: "EUR", DJ: "DJF",
  DK: "DKK", DM: "XCD", DO: "DOP", DZ: "DZD", EC: "USD", EE: "EUR", EG: "EGP", ER: "ERN", ES: "EUR",
  ET: "ETB", FI: "EUR", FJ: "FJD", FM: "USD", FR: "EUR", GA: "XAF", GB: "GBP", GD: "XCD", GE: "GEL",
  GH: "GHS", GM: "GMD", GN: "GNF", GQ: "XAF", GR: "EUR", GT: "GTQ", GW: "XOF", GY: "GYD", HK: "HKD",
  HN: "HNL", HR: "EUR", HT: "HTG", HU: "HUF", ID: "IDR", IE: "EUR", IL: "ILS", IN: "INR", IQ: "IQD",
  IR: "IRR", IS: "ISK", IT: "EUR", JM: "JMD", JO: "JOD", JP: "JPY", KE: "KES", KG: "KGS", KH: "KHR",
  KI: "AUD", KM: "KMF", KN: "XCD", KP: "KPW", KR: "KRW", KW: "KWD", KZ: "KZT", LA: "LAK", LB: "LBP",
  LC: "XCD", LI: "CHF", LK: "LKR", LR: "LRD", LS: "LSL", LT: "EUR", LU: "EUR", LV: "EUR", LY: "LYD",
  MA: "MAD", MC: "EUR", MD: "MDL", ME: "EUR", MG: "MGA", MH: "USD", MK: "MKD", ML: "XOF", MM: "MMK",
  MN: "MNT", MO: "MOP", MR: "MRU", MT: "EUR", MU: "MUR", MV: "MVR", MW: "MWK", MX: "MXN", MY: "MYR",
  MZ: "MZN", NA: "NAD", NE: "XOF", NG: "NGN", NI: "NIO", NL: "EUR", NO: "NOK", NP: "NPR", NR: "AUD",
  NZ: "NZD", OM: "OMR", PA: "PAB", PE: "PEN", PG: "PGK", PH: "PHP", PK: "PKR", PL: "PLN", PS: "ILS",
  PT: "EUR", PW: "USD", PY: "PYG", QA: "QAR", RO: "RON", RS: "RSD", RU: "RUB", RW: "RWF", SA: "SAR",
  SB: "SBD", SC: "SCR", SD: "SDG", SE: "SEK", SG: "SGD", SI: "EUR", SK: "EUR", SL: "SLE", SM: "EUR",
  SN: "XOF", SO: "SOS", SR: "SRD", SS: "SSP", ST: "STN", SV: "USD", SY: "SYP", SZ: "SZL", TD: "XAF",
  TG: "XOF", TH: "THB", TJ: "TJS", TL: "USD", TM: "TMT", TN: "TND", TO: "TOP", TR: "TRY", TT: "TTD",
  TV: "AUD", TW: "TWD", TZ: "TZS", UA: "UAH", UG: "UGX", US: "USD", UY: "UYU", UZ: "UZS", VA: "EUR",
  VC: "XCD", VE: "VES", VN: "VND", VU: "VUV", WS: "WST", XK: "EUR", YE: "YER", ZA: "ZAR", ZM: "ZMW",
  ZW: "ZWG",
};

export const COUNTRIES = Object.keys(COUNTRY_CURRENCY);

const FALLBACK_CURRENCIES = [...new Set(Object.values(COUNTRY_CURRENCY))];

/** All ISO 4217 currencies supported by the runtime (fallback: currencies of all countries). */
export function allCurrencies() {
  try {
    if (typeof Intl.supportedValuesOf === "function") {
      const list = Intl.supportedValuesOf("currency");
      return [...new Set([...list, ...FALLBACK_CURRENCIES])].sort();
    }
  } catch { /* ignore */ }
  return FALLBACK_CURRENCIES.sort();
}

export function isValidCurrency(code) {
  if (!/^[A-Z]{3}$/.test(String(code || ""))) return false;
  return allCurrencies().includes(code);
}

// Currencies where everyday amounts run into millions of units.
const HIGH_NOMINAL = new Set([
  "IRR", "VND", "IDR", "LBP", "SYP", "UZS", "LAK", "GNF", "PYG", "KRW", "COP", "MMK", "UGX", "TZS",
  "MGA", "KHR", "IQD", "SLE", "SLL", "SOS", "KPW", "STN", "BIF", "CDF", "MNT", "RWF", "YER", "SDG",
]);

/** Everything the validators need to know about a currency. */
export function currencySpec(code) {
  return { code, digits: currencyDigits(code), highNominal: HIGH_NOMINAL.has(code) };
}

export function isValidCountry(code) {
  return Object.prototype.hasOwnProperty.call(COUNTRY_CURRENCY, String(code || "").toUpperCase());
}

export function defaultCurrencyFor(country) {
  return COUNTRY_CURRENCY[String(country || "").toUpperCase()] || "EUR";
}

// ISO 4217 minor units that differ from ICU in practice (ICU reports 0 for some
// currencies whose cash rounding differs). Keep explicit, authoritative values.
const MINOR_UNITS_OVERRIDE = {
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
  BIF: 0, CLP: 0, DJF: 0, GNF: 0, ISK: 0, JPY: 0, KMF: 0, KRW: 0, PYG: 0, RWF: 0, UGX: 0,
  VND: 0, VUV: 0, XAF: 0, XOF: 0,
};

/** Number of decimal places of the currency's minor unit (EUR 2, JPY 0, KWD 3). */
export function currencyDigits(code) {
  if (code in MINOR_UNITS_OVERRIDE) return MINOR_UNITS_OVERRIDE[code];
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: code }).resolvedOptions()
      .maximumFractionDigits;
  } catch {
    return 2;
  }
}

export function getCurrencySymbol(code, locale = "de-DE") {
  try {
    const part = new Intl.NumberFormat(locale, { style: "currency", currency: code || "EUR" })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value || code;
  } catch {
    return code || "€";
  }
}
