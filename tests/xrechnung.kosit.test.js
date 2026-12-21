// XRechnung samples (19 %, 7 % + 19 %, 0 % with each reason, Kleinunternehmer) checked against
// the official KoSIT validator with the XRechnung configuration.
// The validator runs when KOSIT_DIR points to a folder with validator-*-standalone.jar and the
// unpacked configuration (see scripts/kosit-validate.sh and .github/workflows/ci.yml);
// otherwise only the structural checks run.
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { execFileSync } from "child_process";
import { buildXRechnung } from "../lib/xrechnung.js";
import { computeInvoiceTotals } from "../lib/money.js";

const seller = {
  name: "Alpha GmbH", street: "Hauptstr. 1", zip: "10115", city: "Berlin", country: "DE",
  vatId: "DE123456789", taxNumber: "27/123/45678", email: "info@alpha.example", phone: "+49 30 123456",
  iban: "DE89370400440532013000", bic: "COBADEFFXXX", bankName: "Commerzbank",
  managingDirectors: ["Anna Alpha"], registerCourt: "Amtsgericht Berlin-Charlottenburg", registerNumber: "HRB 123456",
};
const kuSeller = { ...seller, name: "Klara Klein", vatId: null, ownerName: "Klara Klein", managingDirectors: [], registerNumber: null };
const buyerDE = { name: "Kunde AG", street: "Allee 5", zip: "80331", city: "München", country: "DE", vatId: "DE987654321", email: "rechnung@kunde.example", buyerReference: "04011000-12345-34" };
const buyerAT = { ...buyerDE, name: "Kunde GmbH Wien", city: "Wien", zip: "1010", country: "AT", vatId: "ATU12345678" };
const buyerUS = { name: "Client Inc.", street: "1 Main St", zip: "10001", city: "New York", country: "US", email: "ap@client.example" };

function sample(name, { lines, taxMode = "regel_soll", zeroRateReason = null, sellerData = seller, buyer = buyerDE }) {
  const t = computeInvoiceTotals(lines, { kleinunternehmer: taxMode === "kleinunternehmer" });
  const invoice = {
    kind: "invoice", number: `2026-${name}`, issueDate: "2026-06-01", dueDate: "2026-06-15",
    serviceDateFrom: "2026-05-31", currency: "EUR", taxMode, zeroRateReason,
    sellerSnapshot: sellerData, customerSnapshot: buyer, discountCents: 0,
    rates: t.rates, subtotalCents: t.subtotalCents, netCents: t.netCents, vatCents: t.vatCents, grossCents: t.grossCents,
  };
  return { name, xml: buildXRechnung(invoice, t.lines.map((l, i) => ({ ...l, position: i + 1 }))) };
}

const line = (description, unitPriceCents, vatRate, quantity = 1, unit = "Stk.") => ({ description, unitPriceCents, vatRate, quantity, unit });
const SAMPLES = [
  sample("vat19", { lines: [line("Beratung", 10000, 19, 2, "Std.")] }),
  sample("vat7-19", { lines: [line("Fachbuch", 2990, 7), line("Schulung", 50000, 19, 1, "Tag")] }),
  sample("rc13b", { lines: [line("Bauleistung", 100000, 0)], zeroRateReason: "reverse_charge_13b" }),
  sample("eu-b2b", { lines: [line("Softwareentwicklung", 80000, 0, 10, "Std.")], zeroRateReason: "eu_service_b2b", buyer: buyerAT }),
  sample("ic-supply", { lines: [line("Maschine", 500000, 0)], zeroRateReason: "ic_supply", buyer: buyerAT }),
  sample("export", { lines: [line("Ersatzteile", 12000, 0, 3)], zeroRateReason: "export", buyer: buyerUS }),
  sample("ku", { lines: [line("Logo-Design", 45000, 0)], taxMode: "kleinunternehmer", sellerData: kuSeller }),
];

describe("XRechnung samples", () => {
  it("are well-formed UBL with the XRechnung 3.0 customization", () => {
    for (const s of SAMPLES) {
      expect(s.xml, s.name).toContain("urn:xeinkauf.de:kosit:xrechnung_3.0");
      expect(s.xml.match(/<cac:InvoiceLine>/g).length).toBeGreaterThan(0);
    }
  });

  const dir = process.env.KOSIT_DIR;
  const jar = dir && fs.existsSync(dir) && fs.readdirSync(dir).find((f) => /^validator-.*-standalone\.jar$/.test(f));
  it.skipIf(!jar)("are accepted by the KoSIT validator", () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), "kosit-"));
    const files = SAMPLES.map((s) => {
      const f = path.join(out, `${s.name}.xml`);
      fs.writeFileSync(f, s.xml);
      return f;
    });
    try {
      execFileSync("java", ["-jar", path.join(dir, jar), "-s", path.join(dir, "scenarios.xml"), "-r", dir, "-o", out, "-h", ...files], { stdio: "pipe" });
    } catch {
      // non-zero exit when a document is rejected: details are read from the reports below
    }
    const failures = [];
    for (const s of SAMPLES) {
      const reportFile = path.join(out, `${s.name}-report.xml`);
      const report = fs.existsSync(reportFile) ? fs.readFileSync(reportFile, "utf8") : "";
      if (!/<rep:assessment>\s*<rep:accept>/.test(report)) {
        const msgs = [...report.matchAll(/<rep:message([^>]*)>([^<]*)/g)]
          .filter((m) => /level="error"/.test(m[1]))
          .map((m) => `${/code="([^"]+)"/.exec(m[1])?.[1]}: ${m[2].trim().slice(0, 200)}`);
        failures.push(`${s.name}: ${msgs.join(" | ") || "no report"}`);
      }
    }
    expect(failures).toEqual([]);
  }, 120000);
});
