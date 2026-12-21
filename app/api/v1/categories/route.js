import { z } from "zod";
import { route, json, requireCompany, readJson, HttpError } from "../../../../lib/api/context";
import { companyCategories, customCategoryList } from "../../../../lib/rules/categories";
import { getProfile } from "../../../../lib/rules";
import { plainText } from "../../../../lib/validation";
import { appendAudit } from "../../../../lib/audit";

const account = z.string().regex(/^\d{4,8}$/, "invalid_account").optional().nullable();

/** All booking categories of the company with Anlage EÜR Kennzahl and SKR accounts. */
export const GET = route(async (req) => {
  const { company } = await requireCompany(req, "read");
  const cats = companyCategories(company.toJSON());
  const list = ["income", "expense"].flatMap((type) => Object.entries(cats[type]).map(([key, c]) => ({
    key, type, group: c.group, euerKz: c.euerKz || null, skr03: c.skr03 || null, skr04: c.skr04 || null,
    custom: !!c.custom, base: c.base || null, label: c.label || null, archived: !!c.archived,
  })));
  return json({ chart: company.chartOfAccounts, rules: getProfile(company.toJSON()).values.rules, categories: list });
});

/** Create an own category based on an existing pack category of the same type. */
export const POST = route(async (req) => {
  const { company, user } = await requireCompany(req, "manage");
  const data = z.object({
    type: z.enum(["income", "expense"]),
    label: plainText(60).refine((s) => s.trim().length > 0, "required"),
    base: z.string().max(40),
    skr03: account, skr04: account,
  }).parse(await readJson(req));
  const { pack } = getProfile(company.toJSON());
  if (!pack.categories[data.type][data.base]) throw new HttpError(400, "validation_failed", [{ path: "base", message: "invalid_category" }]);
  const list = customCategoryList(company.toJSON());
  if (list.length >= 100) throw new HttpError(409, "too_many_categories");
  if (list.some((c) => c.type === data.type && c.label.trim().toLowerCase() === data.label.trim().toLowerCase())) {
    throw new HttpError(409, "category_exists");
  }
  const next = list.reduce((m, c) => Math.max(m, Number(c.key.slice(2)) || 0), 0) + 1;
  const entry = { key: `c_${next}`, type: data.type, label: data.label.trim(), base: data.base, skr03: data.skr03 || null, skr04: data.skr04 || null, archived: false };
  await company.update({ customCategories: [...list, entry] });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "category", entityId: entry.key, action: "create", changes: entry });
  return json(entry, 201);
});

/** Rename, change accounts, archive or restore an own category (never deleted: bookings refer to it). */
export const PUT = route(async (req) => {
  const { company, user } = await requireCompany(req, "manage");
  const data = z.object({
    key: z.string().max(30),
    label: plainText(60).optional(),
    skr03: account, skr04: account,
    archived: z.boolean().optional(),
  }).parse(await readJson(req));
  const list = customCategoryList(company.toJSON());
  const i = list.findIndex((c) => c.key === data.key);
  if (i < 0) throw new HttpError(404, "not_found");
  const before = list[i];
  const after = {
    ...before,
    ...(data.label?.trim() ? { label: data.label.trim() } : {}),
    ...(data.skr03 !== undefined ? { skr03: data.skr03 || null } : {}),
    ...(data.skr04 !== undefined ? { skr04: data.skr04 || null } : {}),
    ...(data.archived !== undefined ? { archived: data.archived } : {}),
  };
  const next = [...list];
  next[i] = after;
  await company.update({ customCategories: next });
  await appendAudit({ companyId: company.id, userId: user.id, userEmail: user.email, entity: "category", entityId: after.key, action: "update", changes: { before, after } });
  return json(after);
});

export const dynamic = "force-dynamic";
