import { normalizeLang } from "../lang";

/** Language for a legal page: ?orig=de shows the binding German original. */
export function legalLang(requestLang, searchParams) {
  return normalizeLang(searchParams?.orig) || requestLang;
}

export const join = (...parts) => parts.filter(Boolean).join(", ");
