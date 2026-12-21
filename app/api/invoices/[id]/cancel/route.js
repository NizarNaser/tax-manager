import { z } from "zod";
import { route, json, requireCompany, readJson } from "../../../../../lib/api/context";
import { cancelInvoice } from "../../../../../lib/invoices";
import { plainText } from "../../../../../lib/validation";

export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const { reason } = z.object({ reason: plainText(500).optional() }).parse(await readJson(req));
  const credit = await cancelInvoice({ company, user, id: Number(id) || 0, reason });
  return json({ creditNoteId: credit.id, number: credit.number }, 201);
});

export const dynamic = "force-dynamic";
