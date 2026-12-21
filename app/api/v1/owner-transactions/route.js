import { z } from "zod";
import { Op } from "sequelize";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { OwnerTransaction } from "../../../../models";
import { assertFeature } from "../../../../lib/rules";
import { ownerAccountSetup, checkOwnerTransaction, ownerSummary } from "../../../../lib/ownerAccounts";
import { isoDate, plainText, periodSchema, checkFutureDate } from "../../../../lib/validation";
import { parseAmountToCents, maxAmountMinor } from "../../../../lib/money";
import { currencySpec } from "../../../../lib/currency";
import { appendAudit } from "../../../../lib/audit";

/** List (optionally for a period) with totals and balances per partner. */
export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const c = company.toJSON();
  assertFeature(c, "owner_accounts");
  const url = new URL(req.url);
  const hasPeriod = url.searchParams.get("from") || url.searchParams.get("to");
  const period = hasPeriod
    ? periodSchema.parse({ from: url.searchParams.get("from"), to: url.searchParams.get("to") })
    : { from: "1900-01-01", to: "2999-12-31" };
  const all = (await OwnerTransaction.findAll({ where: { companyId: company.id, date: { [Op.lte]: period.to } }, order: [["date", "DESC"], ["id", "DESC"]] })).map((o) => o.toJSON());
  const setup = ownerAccountSetup(c);
  return json({
    setup: { mode: setup.mode, kinds: Object.keys(setup.kinds), partnerMode: setup.partnerMode, partners: setup.partners },
    summary: ownerSummary(c, all, period),
    transactions: all.filter((o) => o.date >= period.from),
  });
});

export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "write");
  const c = company.toJSON();
  assertFeature(c, "owner_accounts");
  const { digits, highNominal } = currencySpec(company.currency);
  const data = z.object({
    kind: z.string().max(24),
    partner: plainText(200).optional().nullable(),
    date: isoDate,
    amount: z.union([z.string(), z.number()]),
    description: plainText(500).optional().nullable(),
    confirmFutureDate: z.boolean().optional(),
  }).parse(await readJson(req));
  checkFutureDate(data.date, data.confirmFutureDate, "date");
  let amountCents;
  try { amountCents = parseAmountToCents(data.amount, digits); } catch { amountCents = NaN; }
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > maxAmountMinor(digits, highNominal)) {
    throw new HttpError(400, "validation_failed", [{ path: "amount", message: "invalid_amount" }]);
  }
  const { setup, partner } = checkOwnerTransaction(c, data);
  const row = await OwnerTransaction.create({
    companyId: company.id, mode: setup.mode, kind: data.kind, partner, date: data.date, amountCents,
    description: data.description || null, createdBy: user.id,
  });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "owner_transaction", entityId: row.id, action: "create", changes: row.toJSON() });
  return json(row.toJSON(), 201);
});

export const dynamic = "force-dynamic";
