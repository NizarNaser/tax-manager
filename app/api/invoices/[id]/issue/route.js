import { route, json, requireCompany } from "../../../../../lib/api/context";
import { issueInvoice } from "../../../../../lib/invoices";

export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const inv = await issueInvoice({ company, user, id: Number(id) || 0 });
  return json({ id: inv.id, number: inv.number, status: inv.status, contentHash: inv.contentHash });
});

export const dynamic = "force-dynamic";
