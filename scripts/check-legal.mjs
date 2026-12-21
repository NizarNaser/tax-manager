// Run before publishing: fails if the Impressum / privacy data is incomplete.
//   node --env-file=.env scripts/check-legal.mjs
import { legalConfig, LEGAL_FIELDS } from "../lib/legal.js";

const { missing } = legalConfig();
if (missing.length) {
  console.error("Impressum/Datenschutz unvollständig. Fehlende Umgebungsvariablen:");
  for (const k of missing) console.error(` - ${k}: ${LEGAL_FIELDS[k].label}`);
  process.exit(1);
}
console.log("Impressum/Datenschutz: vollständig.");
