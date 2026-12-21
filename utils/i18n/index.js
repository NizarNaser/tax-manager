import { ui } from "./ui";
import { domain } from "./domain";
import { errors } from "./errors";

export const LANG_INDEX = { de: 0, en: 1, ar: 2, fr: 3, uk: 4, ru: 5 };
export const I18N = { ...ui, ...domain, ...errors };
