import { z } from "zod";
import { route, json, requireCompany, readJson } from "../../../../../lib/api/context";
import { recordRefund } from "../../../../../lib/invoices";
import { isoDate } from "../../../../../lib/validation";

/** Record that the money of a cancelled paid invoice was paid back (credit note with open refund). */
export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const { refundDate } = z.object({ refundDate: isoDate }).parse(await readJson(req));
  const credit = await recordRefund({ company, user, id: Number(id) || 0, refundDate });
  return json({ id: credit.id, status: credit.status, refundStatus: credit.refundStatus, refundedAt: credit.refundedAt });
});

export const dynamic = "force-dynamic";
