import { route, requireUser } from "../../../../lib/api/context";
import { Membership, Company, Customer, Booking, SalesInvoice, SalesInvoiceLine, Upload } from "../../../../models";

/** GDPR Art. 15 / 20: export of the user's data and of companies they own (JSON). */
export const GET = route(async (req) => {
  const user = await requireUser(req);
  const memberships = await Membership.findAll({ where: { userId: user.id } });
  const companies = [];
  for (const m of memberships) {
    const company = await Company.findByPk(m.companyId);
    const entry = { role: m.role, company: company?.toJSON() };
    if (m.role === "owner" && company) {
      const invoiceRows = await SalesInvoice.findAll({ where: { companyId: company.id }, include: [{ model: SalesInvoiceLine, as: "lines" }] });
      entry.customers = (await Customer.findAll({ where: { companyId: company.id } })).map((x) => x.toJSON());
      entry.bookings = (await Booking.findAll({ where: { companyId: company.id } })).map((x) => x.toJSON());
      entry.invoices = invoiceRows.map((x) => x.toJSON());
      entry.uploads = (await Upload.findAll({ where: { companyId: company.id } })).map((u) => ({ ...u.toJSON(), url: `/api/uploads/${u.storageKey}` }));
    }
    companies.push(entry);
  }
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt }, companies }, null, 2);
  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="taxmanager-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
});

export const dynamic = "force-dynamic";
