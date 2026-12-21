import { route, json, requireUser, readJson, rateLimit } from "../../../lib/api/context";
import { Company, Membership, sequelize } from "../../../models";
import { parseCompanyInput, companyView } from "../../../lib/companyService";
import { appendAudit } from "../../../lib/audit";

/** Create a company (onboarding). The creator becomes owner. */
export const POST = route(async (req) => {
  const user = await requireUser(req);
  rateLimit(`company-create:${user.id}`, 10, 3600_000);
  const data = parseCompanyInput(await readJson(req));
  const company = await sequelize.transaction(async (t) => {
    const c = await Company.create({ ...data, onboardingCompleted: true }, { transaction: t });
    await Membership.create({ userId: user.id, companyId: c.id, role: "owner" }, { transaction: t });
    await appendAudit({ companyId: c.id, userId: user.id, userEmail: user.email, entity: "company", entityId: c.id, action: "create", changes: data }, t);
    return c;
  });
  await user.update({ lastCompanyId: company.id });
  return json(await companyView(company, "owner"), 201, {
    "Set-Cookie": `tm_company=${company.id}; Path=/; SameSite=Lax; Max-Age=31536000; HttpOnly; Secure`,
  });
});

export const dynamic = "force-dynamic";
