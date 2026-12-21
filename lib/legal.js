// Operator data for Impressum / Datenschutzerklärung comes from environment
// variables, so the published pages never contain template placeholders.
export const LEGAL_FIELDS = {
  OPERATOR_NAME: { required: true, label: "Name / Firma" },
  OPERATOR_LEGAL_FORM: { required: false, label: "Rechtsform" },
  OPERATOR_STREET: { required: true, label: "Straße und Hausnummer" },
  OPERATOR_ZIP_CITY: { required: true, label: "PLZ und Ort" },
  OPERATOR_COUNTRY: { required: true, label: "Land" },
  OPERATOR_EMAIL: { required: true, label: "E-Mail" },
  OPERATOR_PHONE: { required: true, label: "Telefon" },
  OPERATOR_REPRESENTATIVE: { required: false, label: "Vertretungsberechtigte Person" },
  OPERATOR_REGISTER: { required: false, label: "Registereintrag (Registergericht, Nummer)" },
  OPERATOR_VAT_ID: { required: false, label: "USt-IdNr. (§ 27a UStG)" },
  OPERATOR_CONTENT_RESPONSIBLE: { required: true, label: "Verantwortlich nach § 18 Abs. 2 MStV (Name, Anschrift)" },
  HOSTING_PROVIDER: { required: true, label: "Hosting-Anbieter (Name, Anschrift)" },
  HOSTING_LOCATION: { required: true, label: "Serverstandort" },
  PRIVACY_UPDATED: { required: true, label: "Stand der Datenschutzerklärung" },
  MAIL_PROVIDER: { required: false, label: "E-Mail-Dienstleister (Name, Anschrift)" },
  LOG_RETENTION_DAYS: { required: false, label: "Speicherdauer Server-Logs (Tage)" },
};

const PLACEHOLDER = /\[[^\]]*\]|TODO|XXX/i;

export function legalConfig() {
  const values = {};
  const missing = [];
  for (const [key, def] of Object.entries(LEGAL_FIELDS)) {
    const v = (process.env[key] || "").trim();
    values[key] = v;
    if ((def.required && !v) || (v && PLACEHOLDER.test(v))) missing.push(key);
  }
  return { values, missing, complete: missing.length === 0 };
}
