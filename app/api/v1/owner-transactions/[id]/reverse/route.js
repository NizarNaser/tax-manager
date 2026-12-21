import { route, json, requireCompany, HttpError } from "../../../../../../lib/api/context";
import { OwnerTransaction, sequelize } from "../../../../../../models";
import { assertFeature } from "../../../../../../lib/rules";
import { appendAudit } from "../../../../../../lib/audit";

/** Storno: counter-entry with negated amount; the original is marked reversed. */
export const POST = route(async (req, { id }) => {
  const { company, user } = await requireCompany(req, "write");
  assertFeature(company.toJSON(), "owner_accounts");
  const rev = await sequelize.transaction(async (t) => {
    const o = await OwnerTransaction.findOne({ where: { id: Number(id) || 0, companyId: company.id }, transaction: t, lock: t.LOCK.UPDATE });
    if (!o) throw new HttpError(404, "not_found");
    if (o.status !== "active") throw new HttpError(409, "already_reversed");
    const r = await OwnerTransaction.create({
      companyId: company.id, mode: o.mode, kind: o.kind, partner: o.partner, date: o.date,
      amountCents: -Number(o.amountCents), description: `Storno zu #${o.id}`, status: "reversal", reversesId: o.id, createdBy: user.id,
    }, { transaction: t });
    await o.update({ status: "reversed", reversedById: r.id }, { transaction: t });
    await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "owner_transaction", entityId: o.id, action: "reverse", changes: { reversalId: r.id } }, t);
    return r;
  });
  return json(rev.toJSON(), 201);
});

export const dynamic = "force-dynamic";
