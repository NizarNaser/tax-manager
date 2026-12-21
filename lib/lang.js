// Language selection shared by server and client.
// Order: explicit choice (cookie tm_lang) → device/browser language → English.
export const SUPPORTED_LANGS = ["de", "en", "ar", "fr", "uk", "ru"];
export const RTL_LANGS = new Set(["ar"]);
export const LANG_COOKIE = "tm_lang";
export const FALLBACK_LANG = "en";

export function normalizeLang(tag) {
  const base = String(tag || "").trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.includes(base) ? base : null;
}

/** Picks the best supported language from an Accept-Language header value. */
export function langFromAcceptLanguage(header) {
  const prefs = String(header || "")
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { lang: normalizeLang(tag), q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((p) => p.lang && p.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i);
  return prefs[0]?.lang || null;
}

/** Picks the best supported language from navigator.languages (client). */
export function langFromNavigator(nav) {
  const list = nav?.languages?.length ? nav.languages : [nav?.language];
  for (const tag of list) {
    const l = normalizeLang(tag);
    if (l) return l;
  }
  return null;
}

export function resolveLang({ cookie, acceptLanguage }) {
  return normalizeLang(cookie) || langFromAcceptLanguage(acceptLanguage) || FALLBACK_LANG;
}

export const dirFor = (lang) => (RTL_LANGS.has(lang) ? "rtl" : "ltr");
