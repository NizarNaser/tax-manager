import { companySchema } from "./validation";
import { getProfile, getRulePack, missingRequiredFields, obligationChecklist, displayCompanyName } from "./rules";
import { logoUrlFor } from "./invoices";
import { HttpError } from "./api/errors";

/** Validate company input against the schema and the country's rule pack. */
export function parseCompanyInput(body) {
  const data = companySchema.parse(body);
  const pack = getRulePack(data.country);
  if (!pack.legalForms[data.legalForm]) {
    throw new HttpError(400, "validation_failed", [{ path: "legalForm", message: "legal_form_not_available_for_country" }]);
  }
  if (pack.supported && !pack.taxModes.includes(data.taxMode)) {
    throw new HttpError(400, "validation_failed", [{ path: "taxMode", message: "invalid_tax_mode" }]);
  }
  if (!pack.supported) data.taxMode = "none";
  const out = { ...data };
  delete out.priorYearRevenue;
  delete out.gwgThreshold;
  if (data.priorYearRevenue !== undefined) out.priorYearRevenueCents = data.priorYearRevenue;
  if (data.gwgThreshold !== undefined) out.gwgThresholdCents = data.gwgThreshold;
  return out;
}

export async function companyView(company, role) {
  const plain = company.toJSON();
  const p = getProfile(plain);
  return {
    ...plain,
    displayName: displayCompanyName(plain),
    logoUrl: await logoUrlFor(company),
    role,
    profile: {
      legalForm: p.legalForm,
      supported: p.supported,
      freeMode: p.freeMode,
      exportOnly: p.exportOnly,
      kleinunternehmer: p.kleinunternehmer,
      vatEnabled: p.vatEnabled,
      vatRates: p.vatRates,
      euerAllowed: p.euerAllowed,
      corporation: p.corporation,
      bookkeeping: p.form.bookkeeping,
      incomeTax: p.form.incomeTax,
      tradeTax: p.form.tradeTax,
      requiredFields: p.form.requiredFields,
      reports: p.reports,
      warnings: p.form.warnings,
      zeroRateReasons: Object.keys(p.pack.zeroRateReasons || {}),
      categories: {
        income: Object.keys(p.pack.categories.income),
        expense: Object.keys(p.pack.categories.expense),
      },
      legalForms: Object.keys(p.pack.legalForms),
      taxModes: p.pack.taxModes,
    },
    missingFields: missingRequiredFields(plain),
    obligations: obligationChecklist(plain),
  };
}
