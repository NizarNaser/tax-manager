// Booking categories of a company = categories of its rule pack + its own categories.
// An own category inherits group, Anlage EÜR Kennzahl and SKR accounts from a base category of
// the same type; the accounts may be overridden. Own categories are never deleted (bookings
// refer to them), only archived.
import { getProfile } from "./index";

export const CUSTOM_KEY = /^c_[a-z0-9]{1,24}$/;

export function customCategoryList(company) {
  const list = Array.isArray(company?.customCategories) ? company.customCategories : [];
  return list.filter((c) => c && CUSTOM_KEY.test(c.key) && (c.type === "income" || c.type === "expense"));
}

/** { income: { key: mapping }, expense: { key: mapping } } incl. own categories (archived ones too). */
export function companyCategories(company) {
  const { pack } = getProfile(company);
  const out = { income: { ...pack.categories.income }, expense: { ...pack.categories.expense } };
  for (const c of customCategoryList(company)) {
    const base = pack.categories[c.type][c.base];
    if (!base) continue;
    out[c.type][c.key] = {
      ...base,
      ...(c.skr03 ? { skr03: c.skr03 } : {}),
      ...(c.skr04 ? { skr04: c.skr04 } : {}),
      base: c.base,
      label: c.label,
      custom: true,
      archived: !!c.archived,
    };
  }
  return out;
}

/** Mapping of one category, or undefined. */
export function categoryOf(company, type, key) {
  return companyCategories(company)[type]?.[key];
}

/** The pack category a key stands for (own categories → their base). Used where logic depends on the kind. */
export function baseCategoryKey(company, type, key) {
  const c = categoryOf(company, type, key);
  return c?.base || key;
}
