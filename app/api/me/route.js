import { route, json, requireUser } from "../../../lib/api/context";
import { Membership, Company } from "../../../models";

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const memberships = await Membership.findAll({ where: { userId: user.id }, include: [Company] });
  const cookie = req.headers.get("cookie") || "";
  const m = /(?:^|;\s*)tm_company=(\d+)/.exec(cookie);
  const wanted = m ? Number(m[1]) : user.lastCompanyId;
  const selected = memberships.find((x) => x.companyId === wanted) || memberships.find((x) => !x.Company?.archivedAt) || memberships[0];
  return json({
    user: { id: user.id, email: user.email, name: user.name },
    companies: memberships.map((x) => ({
      id: x.companyId, name: x.Company?.legalName, role: x.role, onboardingCompleted: x.Company?.onboardingCompleted,
      isTest: !!x.Company?.isTest, archived: !!x.Company?.archivedAt,
    })),
    selectedCompanyId: selected?.companyId || null,
  });
});

export const dynamic = "force-dynamic";
