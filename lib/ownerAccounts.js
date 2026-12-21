// Owner accounts: private withdrawals/deposits (sole proprietors, GbR partners), partner capital
// accounts (OHG/KG) and shareholder loans / capital contributions (GmbH/UG). Never part of the profit.
import { getProfile, features } from "./rules";
import { HttpError } from "./api/errors";

/** Mode and allowed kinds for a company, or null when the module is not available. */
export function ownerAccountSetup(company) {
  const mode = features(company).owner_accounts;
  if (!mode) return null;
  const { pack, form } = getProfile(company);
  const kinds = pack.ownerAccountKinds?.[mode] || {};
  const partnerMode = mode === "shareholder_loan" ? "free" : form.partnership ? "partners" : "none";
  const partners = Array.isArray(company.partners) ? company.partners.map((p) => String(p).trim()).filter(Boolean) : [];
  return { mode, kinds, partnerMode, partners };
}

/** Validate a new transaction against the company's mode; returns the normalized partner name. */
export function checkOwnerTransaction(company, data) {
  const setup = ownerAccountSetup(company);
  if (!setup) throw new HttpError(403, "feature_not_available_for_profile", { feature: "owner_accounts" });
  if (!setup.kinds[data.kind]) throw new HttpError(400, "validation_failed", [{ path: "kind", message: "kind_not_available_for_profile" }]);
  const partner = String(data.partner || "").trim();
  if (setup.partnerMode === "partners" && !setup.partners.includes(partner)) {
    throw new HttpError(400, "validation_failed", [{ path: "partner", message: "unknown_partner" }]);
  }
  if (setup.partnerMode === "free" && !partner) throw new HttpError(400, "validation_failed", [{ path: "partner", message: "required" }]);
  return { setup, partner: setup.partnerMode === "none" ? null : partner };
}

const signed = (kinds, t) => (kinds[t.kind]?.direction || 0) * Number(t.amountCents);

/**
 * Period totals per kind, balances per partner up to the end of the period and, for EÜR forms
 * with private accounts, the amounts for the Anlage EÜR (Entnahmen/Einlagen).
 */
export function ownerSummary(company, rows, period) {
  const setup = ownerAccountSetup(company);
  if (!setup) return null;
  const inPeriod = (d) => d >= period.from && d <= period.to;
  const totals = Object.fromEntries(Object.keys(setup.kinds).map((k) => [k, 0]));
  const partners = new Map();
  const euerLines = {};
  for (const t of rows) {
    if (t.mode !== setup.mode || t.date > period.to) continue;
    const key = t.partner || "";
    const p = partners.get(key) || { partner: t.partner || null, inflowCents: 0, outflowCents: 0, balanceCents: 0 };
    p.balanceCents += signed(setup.kinds, t);
    if (inPeriod(t.date)) {
      totals[t.kind] = (totals[t.kind] || 0) + Number(t.amountCents);
      if (setup.kinds[t.kind]?.direction > 0) p.inflowCents += Number(t.amountCents);
      else p.outflowCents += Number(t.amountCents);
      const kz = setup.kinds[t.kind]?.euerKz;
      if (kz && features(company).euer) euerLines[kz] = (euerLines[kz] || 0) + Number(t.amountCents);
    }
    partners.set(key, p);
  }
  return { mode: setup.mode, totals, partners: [...partners.values()], euerLines };
}
