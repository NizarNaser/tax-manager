import { Op } from "sequelize";
import { route, json, requireCompany } from "../../../lib/api/context";
import { Booking, SalesInvoice, Customer } from "../../../models";
import { buildReport } from "../../../lib/reportService";
import { fiscalYearOf, fiscalYearRange } from "../../../lib/fiscal";
import { companyView } from "../../../lib/companyService";

/** Real numbers for the dashboard (no placeholders). */
export const GET = route(async (req) => {
  const { company, role } = await requireCompany(req, "read");
  const today = new Date().toISOString().slice(0, 10);
  const fy = fiscalYearOf(today, company.fiscalYearStartMonth);
  const period = fiscalYearRange(fy, company.fiscalYearStartMonth);
  const [bookings, invoices, drafts, openInvoices, customers, legacy, needsReview, openRefunds] = await Promise.all([
    Booking.count({ where: { companyId: company.id } }),
    SalesInvoice.count({ where: { companyId: company.id, status: { [Op.ne]: "draft" } } }),
    SalesInvoice.count({ where: { companyId: company.id, status: "draft" } }),
    SalesInvoice.findAll({ where: { companyId: company.id, status: "issued", kind: "invoice" }, attributes: ["grossCents", "dueDate"] }),
    Customer.count({ where: { companyId: company.id } }),
    Booking.count({ where: { companyId: company.id, legacy: true } }),
    Booking.count({ where: { companyId: company.id, needsReview: true } }),
    SalesInvoice.findAll({
      where: { companyId: company.id, kind: "credit_note", refundStatus: "open" },
      attributes: ["id", "number", "grossCents", "issueDate", "cancelsInvoiceId"], order: [["issueDate", "ASC"]],
    }),
  ]);
  const report = await buildReport(company, period);
  return json({
    company: await companyView(company, role),
    fiscalYear: fy,
    period,
    counts: { bookings, invoices, drafts, customers, legacy, needsReview, openInvoices: openInvoices.length },
    openRefunds: openRefunds.map((r) => r.toJSON()),
    openAmountCents: openInvoices.reduce((s, i) => s + i.grossCents, 0),
    overdue: openInvoices.filter((i) => i.dueDate && i.dueDate < today).length,
    euer: report.euer ? { totalIncome: report.euer.totalIncome, totalExpense: report.euer.totalExpense, profit: report.euer.profit, incomplete: report.euer.incomplete, needsReview: report.euer.needsReview } : null,
    warnings: report.warnings,
    kleinunternehmer: report.kleinunternehmer,
  });
});

export const dynamic = "force-dynamic";
