import { route, requireCompany, HttpError } from "../../../../lib/api/context";
import { periodSchema } from "../../../../lib/validation";
import { loadPeriodData } from "../../../../lib/reportService";
import { datevCsv } from "../../../../lib/exports";
import { getProfile } from "../../../../lib/rules";
import { appendAudit } from "../../../../lib/audit";
import { reviewGuard } from "../../../../lib/exportGuard";

export const GET = route(async (req) => {
  const { company, user } = await requireCompany(req, "export");
  if (getProfile(company.toJSON()).freeMode) throw new HttpError(422, "datev_only_for_germany");
  const url = new URL(req.url);
  const period = periodSchema.parse({ from: url.searchParams.get("from"), to: url.searchParams.get("to") });
  const incomplete = await reviewGuard(company.id, period, url);
  const { bookings } = await loadPeriodData(company.id, period);
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "export", entityId: "datev", action: "datev_export", changes: { ...period, incomplete } });
  return new Response("\uFEFF" + datevCsv({ company: company.toJSON(), bookings, period, incomplete }), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="EXTF_Buchungsstapel_${period.from}_${period.to}${incomplete ? "_UNVOLLSTAENDIG" : ""}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});

export const dynamic = "force-dynamic";
