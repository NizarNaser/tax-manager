import { route, json, requireCompany, readJson } from "../../../../lib/api/context";
import { Supplier } from "../../../../models";
import { parseSupplierInput } from "../../../../lib/supplierService";
import { assertFeature } from "../../../../lib/rules";
import { appendAudit } from "../../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  assertFeature(company.toJSON(), "supplier_invoices");
  const list = await Supplier.findAll({ where: { companyId: company.id }, order: [["name", "ASC"]] });
  return json(list.map((s) => s.toJSON()));
});

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  assertFeature(company.toJSON(), "supplier_invoices");
  const data = parseSupplierInput(company, await readJson(req));
  const s = await Supplier.create({ ...data, companyId: company.id, createdBy: user.id });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "supplier", entityId: s.id, action: "create", changes: data });
  return json(s.toJSON(), 201);
});

export const dynamic = "force-dynamic";
