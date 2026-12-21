import { route, json, requireCompany } from "../../../lib/api/context";
import { periodSchema } from "../../../lib/validation";
import { buildReport } from "../../../lib/reportService";

/** Report for an explicit period (from/to are required: no silent default). */
export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const url = new URL(req.url);
  const period = periodSchema.parse({ from: url.searchParams.get("from"), to: url.searchParams.get("to") });
  return json(await buildReport(company, period));
});

export const dynamic = "force-dynamic";
