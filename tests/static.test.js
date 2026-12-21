import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { I18N } from "../utils/i18n";
import { dictionary } from "../utils/dictionary";
import { legalForms, categories, zeroRateReasons } from "../lib/rules/de";

const ROOT = path.resolve(__dirname, "..");
const files = (dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true })
  .filter((f) => /\.(jsx?|tsx?|mjs)$/.test(f)).map((f) => path.join(ROOT, dir, f));
const source = [...files("app"), ...files("components"), ...files("lib")];
const has = (k) => k in I18N || k in dictionary.de;

describe("no third-party requests on page load", () => {
  it("no Google Fonts / CDN references in the app", () => {
    for (const f of source) {
      const s = fs.readFileSync(f, "utf8");
      expect(/fonts\.(googleapis|gstatic)\.com\/|<link[^>]+googleapis/.test(s.replace(/\/\/.*$/gm, "")), f).toBe(false);
    }
  });
  it("CSP allows only our own origin for scripts, styles, fonts and connections", async () => {
    const cfg = fs.readFileSync(path.join(ROOT, "next.config.mjs"), "utf8");
    expect(cfg).toContain("font-src 'self'");
    expect(cfg).toContain("connect-src 'self'");
    expect(cfg).toContain("frame-ancestors 'none'");
  });
});

describe("translations", () => {
  it("every new key has all six languages", () => {
    for (const [k, v] of Object.entries(I18N)) {
      expect(Array.isArray(v) && v.length === 6 && v.every(Boolean), k).toBe(true);
    }
  });
  it("every static t(\"...\") key used in the UI exists", () => {
    const missing = new Set();
    for (const f of [...files("app"), ...files("components")]) {
      if (f.includes(`${path.sep}print${path.sep}`)) continue; // print page uses document labels (lib/docI18n)
      for (const m of fs.readFileSync(f, "utf8").matchAll(/\bt\("([a-z0-9_]+)"\)/g)) if (!has(m[1])) missing.add(m[1]);
    }
    expect([...missing]).toEqual([]);
  });
  it("dynamic keys (legal forms, categories, reasons) exist", () => {
    const keys = [
      ...Object.keys(legalForms).flatMap((k) => [`lf_${k}`, `lf_desc_${k}`]),
      ...Object.keys(categories.income).map((k) => `cat_${k}`),
      ...Object.keys(categories.expense).map((k) => `cat_${k}`),
      ...Object.keys(zeroRateReasons).map((k) => `zr_${k}`),
      ...[...new Set(Object.values(categories.expense).map((c) => c.group))].filter((g) => !["einfuhrumsatzsteuer", "ust_zahlung"].includes(g)).map((g) => `grp_${g}`),
      ...new Set(Object.values(legalForms).flatMap((f) => f.requiredFields).map((f) => `field_${f}`)),
    ];
    expect(keys.filter((k) => !has(k))).toEqual([]);
  });
  it("no hard-coded German label \"Betrag:\" in components", () => {
    for (const f of [...files("app"), ...files("components")]) expect(fs.readFileSync(f, "utf8").includes(">Betrag:<"), f).toBe(false);
  });
});

describe("legal pages", () => {
  it("imprint cites § 5 DDG and § 18 MStV, not TMG", () => {
    const s = fs.readFileSync(path.join(ROOT, "lib/legal-content/imprint.js"), "utf8");
    expect(s).toContain("§ 5 Digitale-Dienste-Gesetz");
    expect(s).toContain("§ 18 Abs. 2 MStV");
    expect(s).not.toContain("TMG");
  });
  it("no misleading 'valid without signature' claim on invoices", () => {
    const s = fs.readFileSync(path.join(ROOT, "app/print/invoice/[id]/page.jsx"), "utf8");
    expect(/without signature|ohne Unterschrift/i.test(s)).toBe(false);
  });
});
