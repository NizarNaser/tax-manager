import { ui } from "./ui";
import { domain } from "./domain";
import { errors } from "./errors";
import { round2 } from "./round2";

export const LANG_INDEX = { de: 0, en: 1, ar: 2, fr: 3, uk: 4, ru: 5 };
export const I18N = { ...ui, ...domain, ...errors, ...round2 };
