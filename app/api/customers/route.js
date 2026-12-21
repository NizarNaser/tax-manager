import { route, json, requireCompany, readJson } from "../../../lib/api/context";
import { Customer } from "../../../models";
import { customerSchema } from "../../../lib/validation";
import { appendAudit } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const list = await Customer.findAll({ where: { companyId: company.id }, order: [["name", "ASC"]] });
  return json(list.map((c) => c.toJSON()));
});

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const data = customerSchema.parse(await readJson(req));
  const c = await Customer.create({ ...data, companyId: company.id });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "customer", entityId: c.id, action: "create", changes: data });
  return json(c.toJSON(), 201);
});

export const dynamic = "force-dynamic";
