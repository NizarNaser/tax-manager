// Versioned data migrations. `sequelize.sync()` only creates missing tables;
// anything that transforms existing data lives here and runs exactly once.

import { QueryTypes } from "sequelize";
import { AppMeta, User, Company, Membership, Booking, Upload } from "../models";
import { currencyDigits, defaultCurrencyFor, currencySpec } from "./currency";
import { maxAmountMinor } from "./money";
import { appendAudit } from "./audit";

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
];

export async function runMigrations(sequelize) {
  for (const m of MIGRATIONS) {
    const done = await AppMeta.findByPk(`migration:${m.id}`);
    if (done) continue;
    await m.up(sequelize);
    await AppMeta.create({ key: `migration:${m.id}`, value: new Date().toISOString() });
    console.log(`Migration ${m.id} applied`);
  }
}
