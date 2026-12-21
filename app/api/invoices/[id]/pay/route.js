import { z } from "zod";
import { route, json, requireCompany, readJson } from "../../../../../lib/api/context";
import { markInvoicePaid, changePaymentDate } from "../../../../../lib/invoices";
import { isoDate, checkFutureDate } from "../../../../../lib/validation";

export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const { paidAt } = z.object({ paidAt: isoDate }).parse(await readJson(req));
  checkFutureDate(paidAt, false, "paidAt");
  const inv = await markInvoicePaid({ company, user, id: Number(id) || 0, paidAt });
  return json({ id: inv.id, status: inv.status, paidAt: inv.paidAt });
});

/** Correct the payment date of a paid invoice (the linked income bookings follow). */
export const PUT = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  const { paidAt } = z.object({ paidAt: isoDate }).parse(await readJson(req));
  checkFutureDate(paidAt, false, "paidAt");
  const inv = await changePaymentDate({ company, user, id: Number(id) || 0, paidAt });
  return json({ id: inv.id, status: inv.status, paidAt: inv.paidAt });
});

export const dynamic = "force-dynamic";
