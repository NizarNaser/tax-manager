import { z } from "zod";
import { route, json, requireCompany, readJson } from "../../../../../lib/api/context";
import { cancelInvoice } from "../../../../../lib/invoices";
import { plainText } from "../../../../../lib/validation";

export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const { reason, refunded, refundDate } = z.object({
    reason: plainText(500).optional(),
    refunded: z.boolean().optional(), // required when the invoice was already paid
    refundDate: z.string().max(10).optional(),
  }).parse(await readJson(req));
  const refund = refunded === undefined ? undefined : { refunded, refundDate };
  const credit = await cancelInvoice({ company, user, id: Number(id) || 0, reason, refund });
  return json({ creditNoteId: credit.id, number: credit.number, refundStatus: credit.refundStatus }, 201);
});

export const dynamic = "force-dynamic";
