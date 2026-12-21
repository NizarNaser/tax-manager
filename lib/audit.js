import crypto from "crypto";
import { AuditLog } from "../models";

export function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

/** Deterministic JSON (sorted keys) so hashes are reproducible. */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  return `{${Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`)
    .join(",")}}`;
}

/**
 * Append an entry to the audit log. Each entry stores the hash of the previous
 * entry of the same company (hash chain), so later manipulation of a row is
 * detectable with verifyAuditChain().
 */
export async function appendAudit(entry, transaction) {
  if (!transaction) {
    return AuditLog.sequelize.transaction((t) => appendAudit(entry, t));
  }
  const { companyId = null, userId = null, userEmail = null, entity, entityId = null, action, changes = null } = entry;
  // Serialize appends per company (row lock on the company) so the chain never forks.
  if (companyId) {
    await AuditLog.sequelize.query("SELECT id FROM `Companies` WHERE id = ? FOR UPDATE", {
      replacements: [companyId], transaction,
    });
  }
  // Locking read: under REPEATABLE READ a plain SELECT would read the snapshot taken
  // before we waited for the company lock and miss entries committed meanwhile.
  const last = await AuditLog.findOne({ where: { companyId }, order: [["id", "DESC"]], transaction, lock: transaction.LOCK.UPDATE });
  const prevHash = last?.hash || null;
  // MySQL DATETIME has second precision: truncate so the hash can be re-verified.
  const createdAt = new Date(Math.floor(Date.now() / 1000) * 1000);
  const payload = { companyId, userId, entity, entityId: entityId == null ? null : String(entityId), action, changes, prevHash, createdAt };
  const hash = sha256(canonicalJson(payload));
  return AuditLog.create({ ...payload, userEmail, hash }, { transaction });
}

export async function verifyAuditChain(companyId) {
  const rows = await AuditLog.findAll({ where: { companyId }, order: [["id", "ASC"]] });
  let prev = null;
  for (const r of rows) {
    const payload = {
      companyId: r.companyId, userId: r.userId, entity: r.entity, entityId: r.entityId,
      action: r.action, changes: r.changes, prevHash: r.prevHash, createdAt: r.createdAt,
    };
    if (r.prevHash !== prev || sha256(canonicalJson(payload)) !== r.hash) {
      return { ok: false, brokenAt: r.id, count: rows.length };
    }
    prev = r.hash;
  }
  return { ok: true, count: rows.length };
}

/** Field-level diff for audit entries. */
export function diff(before, after) {
  const out = {};
  for (const k of new Set([...Object.keys(before || {}), ...Object.keys(after || {})])) {
    if (["updatedAt", "createdAt"].includes(k)) continue;
    if (canonicalJson(before?.[k]) !== canonicalJson(after?.[k])) out[k] = { from: before?.[k] ?? null, to: after?.[k] ?? null };
  }
  return out;
}
