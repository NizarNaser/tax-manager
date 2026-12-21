import { Op } from "sequelize";
import { Booking, SalesInvoice, OwnerTransaction } from "../models";
import { ownerSummary } from "./ownerAccounts";
import { computeEuer, computeUstva, corporateEstimate, bookkeepingWarnings } from "./reports";
import { fiscalYearOf, fiscalYearRange } from "./fiscal";
import { revenueForYear, kleinunternehmerStatus } from "./invoices";
import { getProfile, features } from "./rules";
import { companyAt } from "./companyService";

const plain = (rows) => rows.map((r) => r.toJSON());

export async function loadPeriodData(companyId, period) {
  const between = { [Op.between]: [period.from, period.to] };
  const bookings = plain(await Booking.findAll({
    where: { companyId, [Op.or]: [{ paymentDate: between }, { docDate: between }] },
    order: [["docDate", "ASC"], ["id", "ASC"]],
  }));
  const invoices = plain(await SalesInvoice.findAll({
    where: {
      companyId, status: { [Op.ne]: "draft" },
      [Op.or]: [{ issueDate: between }, { serviceDateFrom: between }, { serviceDateTo: between }],
    },
    order: [["issueDate", "ASC"], ["id", "ASC"]],
  }));
  return { bookings, invoices };
}

export async function buildReport(company, period) {
  // tax mode / legal form valid at the start of the period (see profileHistory)
  const c = companyAt(company.toJSON(), period.from);
  const profile = getProfile(c, period.from);
  const { bookings, invoices } = await loadPeriodData(company.id, period);
  const euer = computeEuer({ bookings, company: c, period });
  const ustva = profile.reports.includes("ustva") ? computeUstva({ invoices, bookings, company: c, period }) : { available: false };

  // Fiscal-year figures for threshold warnings (§ 141 AO) and corporate estimate
  const fy = fiscalYearOf(period.to, c.fiscalYearStartMonth);
  const fyRange = fiscalYearRange(fy, c.fiscalYearStartMonth);
  const fyData = await loadPeriodData(company.id, fyRange);
  const fyEuer = computeEuer({ bookings: fyData.bookings, company: c, period: fyRange });
  const revenue = fyEuer.income.taxable_net + fyEuer.income.kleinunternehmer + fyEuer.income.exempt;
  const year = Number(period.to.slice(0, 4));

  return {
    period,
    rules: profile.values.rules, // rules version / valid for year, shown on every report
    features: features(c),
    // balances need all transactions up to the end of the period
    ownerAccounts: ownerSummary(c, plain(await OwnerTransaction.findAll({ where: { companyId: company.id, date: { [Op.lte]: period.to } }, order: [["date", "ASC"], ["id", "ASC"]] })), period),
    company: { id: c.id, legalName: c.legalName, legalForm: c.legalForm, taxMode: c.taxMode, currency: c.currency, country: c.country, taxNumber: c.taxNumber, vatId: c.vatId },
    profile: { reports: profile.reports, euerAllowed: profile.euerAllowed, corporation: profile.corporation, freeMode: profile.freeMode, exportOnly: profile.exportOnly, kleinunternehmer: profile.kleinunternehmer },
    euer: profile.exportOnly ? null : euer,
    ustva: profile.exportOnly ? { available: false } : ustva,
    corporate: profile.corporation && !profile.exportOnly ? { fiscalYear: fy, ...corporateEstimate({ company: c, profitCents: fyEuer.profit, onDate: fyRange.to }) } : null,
    warnings: bookkeepingWarnings({ company: c, revenueCents: revenue, profitCents: fyEuer.profit, onDate: fyRange.to }),
    kleinunternehmer: kleinunternehmerStatus(c, await revenueForYear(company.id, year), year),
    journal: bookings.filter((b) => (b.paymentDate && b.paymentDate >= period.from && b.paymentDate <= period.to) || (!b.paymentDate && b.docDate >= period.from && b.docDate <= period.to)),
    invoices,
  };
}
