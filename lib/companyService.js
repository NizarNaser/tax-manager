import { Op } from "sequelize";
import { companySchema } from "./validation";
import { SalesInvoice } from "../models";
import { getProfile, getRulePack, missingRequiredFields, obligationChecklist, displayCompanyName, bookingZeroReasonKeys, features } from "./rules";
import { logoUrlFor } from "./invoices";
import { companyCategories, customCategoryList } from "./rules/categories";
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
  delete out.profileChangeFrom;
  return out;
}

/**
 * Rules for changing an existing company:
 * - taxMode / legalForm after the first issued invoice only with an explicit start date
 *   (not before the last issued invoice); old invoices keep their snapshots, and reports
 *   for earlier periods use the previous values (profileHistory).
 * - a test company with issued invoices cannot become a real company.
 * Returns the extra fields to store.
 */
export async function checkCompanyChange(company, data, profileChangeFrom) {
  const issued = await SalesInvoice.findAll({
    where: { companyId: company.id, status: { [Op.ne]: "draft" } }, attributes: ["issueDate"], order: [["issueDate", "DESC"]],
  });
  const extra = {};
  const profileChanged = data.taxMode !== company.taxMode || data.legalForm !== company.legalForm;
  if (profileChanged && issued.length) {
    const lastIssue = issued[0].issueDate;
    if (!profileChangeFrom) throw new HttpError(409, "profile_change_requires_date", { issuedInvoices: issued.length, lastIssueDate: lastIssue });
    if (profileChangeFrom < lastIssue) throw new HttpError(422, "profile_change_before_last_invoice", { lastIssueDate: lastIssue });
    extra.profileHistory = [
      ...(company.profileHistory || []),
      { from: profileChangeFrom, previous: { taxMode: company.taxMode, legalForm: company.legalForm }, next: { taxMode: data.taxMode, legalForm: data.legalForm } },
    ];
  }
  if (data.isTest === false && company.isTest && issued.length) throw new HttpError(409, "test_company_has_invoices");
  if (data.isTest === undefined) delete data.isTest;
  return extra;
}

/** Company profile as it was on a date (undoes later taxMode / legalForm changes). */
export function companyAt(company, date) {
  const history = [...(company.profileHistory || [])].sort((a, b) => (a.from < b.from ? 1 : -1));
  let c = { ...company };
  for (const h of history) if (date < h.from) c = { ...c, ...h.previous };
  return c;
}

export async function companyView(company, role) {
  const plain = company.toJSON();
  const p = getProfile(plain);
  const cats = companyCategories(plain);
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
      bookingZeroReasons: bookingZeroReasonKeys(plain),
      // active categories (pack + own); own categories carry their label in customCategories
      categories: Object.fromEntries(["income", "expense"].map((type) => [type,
        Object.entries(cats[type]).filter(([, c]) => !c.archived).map(([k]) => k)])),
      customCategories: Object.fromEntries(customCategoryList(plain).map((c) => [c.key, c.label])),
      legalForms: Object.keys(p.pack.legalForms),
      taxModes: p.pack.taxModes,
      features: features(plain),
      rules: p.values.rules,
    },
    archived: !!plain.archivedAt,
    missingFields: missingRequiredFields(plain),
    obligations: obligationChecklist(plain),
  };
}
