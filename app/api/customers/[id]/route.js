import { z } from "zod";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { Customer } from "../../../../models";
import { customerSchema } from "../../../../lib/validation";
import { appendAudit, diff } from "../../../../lib/audit";

async function load(company, id) {
  const c = await Customer.findOne({ where: { id: Number(id) || 0, companyId: company.id } });
  if (!c) throw new HttpError(404, "not_found");
  return c;
}

export const GET = route(async (req, { id }) => {
  const { company } = await requireCompany(req, "read");
  return json((await load(company, id)).toJSON());
});

// Customers are never deleted (they are referenced by invoices); they can be archived.
export const PUT = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const c = await load(company, id);
  const body = await readJson(req);
  const data = customerSchema.extend({ archived: z.boolean().optional() }).parse(body);
  const before = c.toJSON();
  await c.update(data);
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "customer", entityId: c.id, action: "update", changes: diff(before, c.toJSON()) });
  return json(c.toJSON());
});

export const dynamic = "force-dynamic";
