import { z } from "zod";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { Membership, User } from "../../../../models";
import { memberSchema } from "../../../../lib/validation";
import { appendAudit } from "../../../../lib/audit";

export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const list = await Membership.findAll({ where: { companyId: company.id }, include: [User], order: [["id", "ASC"]] });
  return json(list.map((m) => ({ id: m.id, userId: m.userId, email: m.User?.email, name: m.User?.name, role: m.role })));
});

/** Add or change a member. The user gets access on next Google sign-in with this e-mail. */
export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "manage");
  const { email, role } = memberSchema.parse(await readJson(req));
  const [member] = await User.findOrCreate({ where: { email }, defaults: { email } });
  if (member.anonymizedAt) throw new HttpError(409, "account_deleted");
  const existing = await Membership.findOne({ where: { companyId: company.id, userId: member.id } });
  if (existing) {
    if (existing.role === "owner" && role !== "owner") await assertAnotherOwner(company.id, member.id);
    await existing.update({ role });
  } else {
    await Membership.create({ companyId: company.id, userId: member.id, role });
  }
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "membership", entityId: member.id, action: existing ? "role_change" : "add", changes: { email, role } });
  return json({ ok: true }, existing ? 200 : 201);
});

export const DELETE = route(async (req) => {
  const { company, user } = await requireCompany(req, "manage");
  const { userId } = z.object({ userId: z.coerce.number().int().positive() }).parse(await readJson(req));
  const m = await Membership.findOne({ where: { companyId: company.id, userId } });
  if (!m) throw new HttpError(404, "not_found");
  if (m.role === "owner") await assertAnotherOwner(company.id, userId);
  await m.destroy();
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "membership", entityId: userId, action: "remove" });
  return json({ ok: true });
});

async function assertAnotherOwner(companyId, exceptUserId) {
  const owners = await Membership.count({ where: { companyId, role: "owner" } });
  const isOwner = await Membership.count({ where: { companyId, role: "owner", userId: exceptUserId } });
  if (owners - isOwner < 1) throw new HttpError(409, "last_owner");
}

export const dynamic = "force-dynamic";
