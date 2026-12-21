import { route, json, requireCompany, readJson } from "../../../lib/api/context";
import { parseCompanyInput, companyView, checkCompanyChange } from "../../../lib/companyService";
import { HttpError } from "../../../lib/api/errors";
import { appendAudit, diff } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company, role } = await requireCompany(req, "read");
  return json(await companyView(company, role));
});

export const PUT = route(async (req) => {
  const { company, user, role } = await requireCompany(req, "manage");
  if (company.archivedAt) throw new HttpError(409, "company_archived");
  const body = await readJson(req);
  const data = parseCompanyInput(body);
  const extra = await checkCompanyChange(company, data, body?.profileChangeFrom || null);
  const before = company.toJSON();
  await company.update({ ...data, ...extra, onboardingCompleted: true, needsReview: false });
  await appendAudit({
    companyId: company.id, userId: user.id, userEmail: user.email, entity: "company", entityId: company.id,
    action: "update", changes: diff(before, company.toJSON()),
  });
  return json(await companyView(company, role));
});

export const dynamic = "force-dynamic";
