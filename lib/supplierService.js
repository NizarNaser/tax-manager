import { supplierSchema } from "./validation";
import { categoryOf } from "./rules/categories";
import { getProfile } from "./rules";
import { HttpError } from "./api/errors";

/** Validate supplier input: default category must be an active expense category, default rate allowed. */
export function parseSupplierInput(company, body, extend) {
  const data = (extend ? supplierSchema.extend(extend) : supplierSchema).parse(body);
  if (data.defaultCategory) {
    const c = categoryOf(company, "expense", data.defaultCategory);
    if (!c || c.archived) throw new HttpError(400, "validation_failed", [{ path: "defaultCategory", message: "invalid_category" }]);
  }
  if (data.defaultVatRate != null) {
    const p = getProfile(company);
    const allowed = p.supported ? p.pack.vatRates : p.vatRates;
    if (!allowed.includes(Number(data.defaultVatRate))) throw new HttpError(400, "validation_failed", [{ path: "defaultVatRate", message: "vat_rate_not_allowed" }]);
  }
  return data;
}
