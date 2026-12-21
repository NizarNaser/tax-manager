import { route, json, requireCompany } from "../../../lib/api/context";
import { AuditLog } from "../../../models";
import { verifyAuditChain } from "../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "export");
  const url = new URL(req.url);
  const entries = await AuditLog.findAll({ where: { companyId: company.id }, order: [["id", "DESC"]], limit: Math.min(Number(url.searchParams.get("limit")) || 200, 1000) });
  return json({ verification: await verifyAuditChain(company.id), entries: entries.map((e) => e.toJSON()) });
});

export const dynamic = "force-dynamic";
