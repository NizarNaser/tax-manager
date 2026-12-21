import { getServerSession } from "next-auth";
import { ZodError } from "zod";
import { authOptions } from "../authOptions";
import dbConnect from "../db";
import { User, Company, Membership } from "../../models";

import { HttpError } from "./errors";

export { HttpError };

const PERMISSIONS = {
  read: ["owner", "bookkeeper", "tax_advisor", "viewer"],
  write: ["owner", "bookkeeper"],
  export: ["owner", "bookkeeper", "tax_advisor"],
  manage: ["owner"],
};

export function can(role, permission) {
  return (PERMISSIONS[permission] || []).includes(role);
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

// ---- CSRF: mutating requests must come from our own origin -----------------
export function assertSameOrigin(req) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const allowed = new Set([host]);
  try { if (process.env.NEXTAUTH_URL) allowed.add(new URL(process.env.NEXTAUTH_URL).host); } catch { /* ignore */ }
  if (origin) {
    let originHost;
    try { originHost = new URL(origin).host; } catch { originHost = null; }
    if (!allowed.has(originHost)) throw new HttpError(403, "csrf_origin_mismatch");
    return;
  }
  if (req.headers.get("sec-fetch-site") === "same-origin") return;
  throw new HttpError(403, "csrf_origin_missing");
}

// ---- Rate limiting (in-memory, per process: fine for a single PM2 instance) --
const buckets = global.__rateBuckets || (global.__rateBuckets = new Map());
export function rateLimit(key, limit = 60, windowMs = 60_000) {
  const now = Date.now();
  const arr = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (arr.length >= limit) throw new HttpError(429, "rate_limited");
  arr.push(now);
  buckets.set(key, arr);
  if (buckets.size > 10_000) buckets.clear();
}

// ---- Session / user ----------------------------------------------------------
export async function requireUser(req) {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email?.toLowerCase();
  if (!email) throw new HttpError(401, "unauthorized");
  await dbConnect();
  let user = await User.findOne({ where: { email } });
  if (!user) user = await User.create({ email, name: session.user.name || null });
  else if (session.user.name && user.name !== session.user.name && !user.anonymizedAt) await user.update({ name: session.user.name });
  if (user.anonymizedAt) throw new HttpError(401, "account_deleted");
  if (req) {
    assertSameOrigin(req);
    if (req.method !== "GET") rateLimit(`u:${user.id}`, 120);
  }
  return user;
}

function requestedCompanyId(req) {
  const header = req?.headers?.get("x-company-id");
  if (header) return Number(header);
  const cookie = req?.headers?.get("cookie") || "";
  const m = /(?:^|;\s*)tm_company=(\d+)/.exec(cookie);
  return m ? Number(m[1]) : null;
}

/**
 * Resolve the selected company for this request and check the user's role.
 * Every company-scoped API route calls this; data is always filtered by
 * ctx.company.id, never by user.
 */
export async function requireCompany(req, permission = "read") {
  const user = await requireUser(req);
  const memberships = await Membership.findAll({ where: { userId: user.id } });
  if (!memberships.length) throw new HttpError(409, "onboarding_required");

  const wanted = requestedCompanyId(req) || user.lastCompanyId;
  let membership = memberships.find((m) => m.companyId === wanted);
  if (wanted && !membership && requestedCompanyId(req)) {
    // explicit request for a company the user does not belong to
    throw new HttpError(404, "not_found");
  }
  membership = membership || memberships[0];
  if (!can(membership.role, permission)) throw new HttpError(403, "forbidden");

  const company = await Company.findByPk(membership.companyId);
  if (!company) throw new HttpError(404, "not_found");
  // archived companies are read-only (restore via /api/company/archive)
  if (company.archivedAt && permission !== "read") throw new HttpError(409, "company_archived");
  return { user, company, role: membership.role, memberships };
}

/** Wrap a route handler: consistent error responses, no internal details leaked. */
export function route(fn) {
  return async (req, ctx) => {
    try {
      const params = ctx?.params ? await ctx.params : {};
      return await fn(req, params);
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.code, details: err.details }, err.status);
      if (err instanceof ZodError) {
        return json({
          error: "validation_failed",
          details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message, code: i.code })),
        }, 400);
      }
      if (err?.name === "SequelizeUniqueConstraintError") return json({ error: "conflict" }, 409);
      console.error(err);
      return json({ error: "internal_error" }, 500);
    }
  };
}

export async function readJson(req) {
  const type = req.headers.get("content-type") || "";
  if (!type.includes("application/json")) throw new HttpError(415, "json_required");
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "invalid_json");
  }
}
