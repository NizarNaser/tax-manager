import { route, requireCompany, HttpError } from "../../../../../lib/api/context";
import { SalesInvoice, SalesInvoiceLine } from "../../../../../models";
import { buildXRechnung } from "../../../../../lib/xrechnung";

export const GET = route(async (req, { id }) => {
  const { company } = await requireCompany(req, "read");
  const inv = await SalesInvoice.findOne({ where: { id: Number(id) || 0, companyId: company.id }, include: [{ model: SalesInvoiceLine, as: "lines" }] });
  if (!inv) throw new HttpError(404, "not_found");
  if (inv.status === "draft") throw new HttpError(409, "invoice_not_issued");
  const plain = inv.toJSON();
  let xml;
  try {
    xml = buildXRechnung(plain, plain.lines.sort((a, b) => a.position - b.position));
  } catch (e) {
    throw new HttpError(422, e.message);
  }
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="XRechnung_${inv.number.replace(/[^\w-]/g, "_")}.xml"`,
      "Cache-Control": "no-store",
    },
  });
});

export const dynamic = "force-dynamic";
