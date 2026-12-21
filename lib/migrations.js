// Versioned data migrations. `sequelize.sync()` only creates missing tables;
// anything that transforms existing data lives here and runs exactly once.

import { QueryTypes } from "sequelize";
import { AppMeta, User, Company, Membership, Booking, Upload } from "../models";
import { currencyDigits, defaultCurrencyFor, currencySpec } from "./currency";
import { maxAmountMinor } from "./money";
import { appendAudit } from "./audit";
import fs from "fs/promises";
import path from "path";
import { normalizeUpload, storeFile, resolveStoragePath, UPLOAD_ROOT, isCurrentStorageKey } from "./uploads";

const COUNTRY_NAMES = {
  deutschland: "DE", germany: "DE", allemagne: "DE", "германия": "DE", "німеччина": "DE", "ألمانيا": "DE",
  österreich: "AT", austria: "AT", schweiz: "CH", switzerland: "CH", france: "FR", frankreich: "FR",
  syria: "SY", syrien: "SY", "سوريا": "SY", lebanon: "LB", libanon: "LB", "لبنان": "LB",
  "saudi arabia": "SA", "السعودية": "SA", uae: "AE", "الإمارات": "AE", egypt: "EG", "مصر": "EG",
  ukraine: "UA", "україна": "UA", russia: "RU", "россия": "RU", netherlands: "NL", niederlande: "NL",
};

export function guessCountry(text) {
  const t = String(text || "").trim().toLowerCase();
  if (/^[a-z]{2}$/.test(t)) return t.toUpperCase();
  return COUNTRY_NAMES[t] || "DE";
}

async function tableExists(sequelize, name) {
  const rows = await sequelize.query(
    "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = ?",
    { replacements: [name], type: QueryTypes.SELECT }
  );
  return Number(rows[0].n) > 0;
}

const MIGRATIONS = [
  {
    id: "001_legacy_single_user_to_companies",
    async up(sequelize) {
      const hasInvoices = await tableExists(sequelize, "Invoices");
      const hasSettings = await tableExists(sequelize, "Settings");
      if (!hasInvoices && !hasSettings) return;

      const legacyInvoices = hasInvoices
        ? await sequelize.query("SELECT * FROM `Invoices` ORDER BY id", { type: QueryTypes.SELECT })
        : [];
      const legacySettings = hasSettings
        ? await sequelize.query("SELECT * FROM `Settings`", { type: QueryTypes.SELECT })
        : [];

      const emails = new Set([...legacyInvoices.map((i) => i.userId), ...legacySettings.map((s) => s.userId)]);

      for (const email of emails) {
        if (!email) continue;
        const s = legacySettings.find((x) => x.userId === email) || {};
        const [user] = await User.findOrCreate({ where: { email }, defaults: { email } });
        const country = guessCountry(s.country);
        const currency = s.currency || defaultCurrencyFor(country);
        const digits = currencyDigits(currency);
        const company = await Company.create({
          legalName: s.companyName || email,
          country,
          street: s.address || null,
          state: s.bundesland || null,
          taxNumber: s.taxId || null,
          vatId: s.vatId || null,
          currency,
          taxMode: country === "DE" ? "regel_soll" : "none",
          onboardingCompleted: false, // user must confirm legal form & tax mode
          needsReview: true,
        });
        await Membership.create({ userId: user.id, companyId: company.id, role: "owner" });
        await user.update({ lastCompanyId: company.id });

        const uploadFor = async (url, kind) => {
          const m = /^\/api\/uploads\/(.+)$/.exec(url || "");
          if (!m) return null;
          const key = m[1];
          const ext = key.split(".").pop().toLowerCase();
          const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" }[ext]
            || "application/octet-stream";
          const [u] = await Upload.findOrCreate({
            where: { storageKey: key },
            defaults: { companyId: company.id, storageKey: key, kind, mime, size: 0, sha256: "legacy", createdBy: user.id },
          });
          return u.id;
        };

        if (s.companyLogo) await company.update({ logoUploadId: await uploadFor(s.companyLogo, "logo") });

        for (const inv of legacyInvoices.filter((i) => i.userId === email)) {
          const gross = Math.round(Number(inv.amount || 0) * 10 ** digits);
          // v1 had no server-side validation: zero / absurd amounts are not converted
          // into bookings. They stay untouched in Legacy_Invoices and are noted in the audit log.
          if (!Number.isFinite(gross) || gross === 0 || Math.abs(gross) > maxAmountMinor(digits, currencySpec(currency).highNominal)) {
            await appendAudit({
              companyId: company.id, userId: user.id, userEmail: email,
              entity: "booking", entityId: null, action: "migrate_skipped",
              changes: { legacyInvoiceId: inv.id, legacyAmount: inv.amount, reason: "invalid_amount" },
            });
            continue;
          }
          const date = inv.date ? new Date(inv.date).toISOString().slice(0, 10) : new Date(inv.createdAt).toISOString().slice(0, 10);
          const booking = await Booking.create({
            companyId: company.id,
            type: inv.type === "expense" ? "expense" : "income",
            category: inv.type === "expense" ? "other" : "revenue",
            title: String(inv.title || "(ohne Titel)").slice(0, 200),
            description: inv.description || null,
            docDate: date,
            paymentDate: date,
            grossCents: gross,
            netCents: gross,
            vatCents: 0,
            vatRate: null, // unknown in legacy data: must be reviewed by the user
            uploadId: await uploadFor(inv.imageUrl, "receipt"),
            legacy: true,
            createdBy: user.id,
          });
          await appendAudit({
            companyId: company.id, userId: user.id, userEmail: email,
            entity: "booking", entityId: booking.id, action: "migrate",
            changes: { legacyInvoiceId: inv.id, legacyAmount: inv.amount },
          });
        }
      }

      if (hasInvoices) await sequelize.query("RENAME TABLE `Invoices` TO `Legacy_Invoices`");
      if (hasSettings) await sequelize.query("RENAME TABLE `Settings` TO `Legacy_Settings`");
    },
  },
  {
    // v1 stored no VAT rate: such bookings must be classified by the user, never guessed.
    id: "002_flag_bookings_without_vat_rate",
    async up(sequelize) {
      await sequelize.query("UPDATE `Bookings` SET needsReview = 1 WHERE vatRate IS NULL AND status = 'active'");
    },
  },
  {
    // v1 files lived in UPLOAD_ROOT/invoices/<uuid>.<ext>. Move every referenced file into
    // the company-scoped store (re-encoded like a new upload), then delete all v1 files.
    id: "003_move_legacy_upload_files",
    async up() {
      const legacy = (await Upload.findAll()).filter((u) => !isCurrentStorageKey(u.storageKey));
      for (const up of legacy) {
        const oldPath = resolveStoragePath(up.storageKey);
        let result = "moved";
        try {
          const buf = await fs.readFile(oldPath);
          const kind = up.kind === "logo" ? "logo" : "receipt";
          const norm = await normalizeUpload(buf, kind);
          const stored = await storeFile(up.companyId, norm.mime === "application/xml" ? "einvoice" : kind, norm.buffer, norm.ext);
          await up.update({ storageKey: stored.storageKey, sha256: stored.sha256, mime: norm.mime, size: norm.buffer.length });
        } catch (err) {
          // missing or invalid file: keep the record, but it can no longer be served
          result = `unreadable: ${err.code || err.message}`;
          await up.update({ storageKey: `unavailable/${up.id}`, size: 0 });
        }
        await appendAudit({
          companyId: up.companyId, entity: "upload", entityId: up.id, action: "migrate_legacy_file",
          changes: { result, storageKey: up.storageKey },
        });
      }
      // delete all v1 files (referenced ones were copied above; unreferenced ones are orphans)
      await fs.rm(path.join(UPLOAD_ROOT, "invoices"), { recursive: true, force: true });
    },
  },
];

/**
 * sequelize.sync() creates missing tables but never adds columns to existing ones.
 * Add columns that later versions introduced (all of them are nullable or have defaults).
 */
export async function ensureColumns(sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const model of Object.values(sequelize.models)) {
    const table = model.getTableName();
    const existing = await qi.describeTable(table);
    for (const [name, attr] of Object.entries(model.getAttributes())) {
      const column = attr.field || name;
      if (existing[column] || attr.type?.key === "VIRTUAL") continue;
      await qi.addColumn(table, column, { type: attr.type, allowNull: attr.allowNull !== false, defaultValue: attr.defaultValue });
      console.log(`Added column ${table}.${column}`);
    }
  }
}

export async function runMigrations(sequelize) {
  for (const m of MIGRATIONS) {
    const done = await AppMeta.findByPk(`migration:${m.id}`);
    if (done) continue;
    await m.up(sequelize);
    await AppMeta.create({ key: `migration:${m.id}`, value: new Date().toISOString() });
    console.log(`Migration ${m.id} applied`);
  }
}
