import { z } from "zod";
import { route, json, requireCompany, readJson, HttpError } from "../../../../../lib/api/context";
import { Supplier } from "../../../../../models";
import { parseSupplierInput } from "../../../../../lib/supplierService";
import { assertFeature } from "../../../../../lib/rules";
import { appendAudit, diff } from "../../../../../lib/audit";

async function load(company, id) {
  assertFeature(company.toJSON(), "supplier_invoices");
  const s = await Supplier.findOne({ where: { id: Number(id) || 0, companyId: company.id } });
  if (!s) throw new HttpError(404, "not_found");
  return s;
}

export const GET = route(async (req, { id }) => {
  const { company } = await requireCompany(req, "read");
  return json((await load(company, id)).toJSON());
});

/** Suppliers are never deleted (supplier invoices refer to them); they can be archived. */
export const PUT = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const s = await load(company, id);
  const data = parseSupplierInput(company, await readJson(req), { archived: z.boolean().optional() });
  const before = s.toJSON();
  await s.update(data);
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "supplier", entityId: s.id, action: "update", changes: diff(before, s.toJSON()) });
  return json(s.toJSON());
});

export const dynamic = "force-dynamic";
