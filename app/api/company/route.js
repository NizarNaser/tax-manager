import { route, json, requireCompany, readJson } from "../../../lib/api/context";
import { parseCompanyInput, companyView } from "../../../lib/companyService";
import { appendAudit, diff } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company, role } = await requireCompany(req, "read");
  return json(await companyView(company, role));
});

export const PUT = route(async (req) => {
  const { company, user, role } = await requireCompany(req, "manage");
  const data = parseCompanyInput(await readJson(req));
  const before = company.toJSON();
  await company.update({ ...data, onboardingCompleted: true, needsReview: false });
  await appendAudit({
    companyId: company.id, userId: user.id, userEmail: user.email, entity: "company", entityId: company.id,
    action: "update", changes: diff(before, company.toJSON()),
  });
  return json(await companyView(company, role));
});

export const dynamic = "force-dynamic";
