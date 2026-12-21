// German rule pack. Rules are data: every place in the app that depends on the
// legal form or tax status reads it from here instead of hard-coding `if`s.
//
// Values verified for 2025/2026. Re-check every January (see README, "Jährliche Prüfung"):
//  - § 19 UStG thresholds (since 1 Jan 2025): 25,000 EUR prior year / 100,000 EUR current year
//  - § 141 AO bookkeeping thresholds (since 2024): 800,000 EUR revenue / 80,000 EUR profit
//  - § 33 UStDV Kleinbetragsrechnung: 250 EUR gross
//  - § 6 Abs. 2 EStG GWG: 800 EUR net
//  - § 147 AO retention (since 2025): Buchungsbelege 8 years, Handels-/Geschäftsbriefe 6, Bücher/Abschlüsse 10
//  - § 23 KStG 15 %, SolZG 5.5 % of KSt, § 11 GewStG Messzahl 3.5 %, Freibetrag 24,500 EUR

const BASE_REQUIRED = ["legalName", "street", "zip", "city", "country", "taxNumberOrVatId"];

const BASE_FOOTER = ["legalName", "address", "taxNumberOrVatId", "bank"];

export const legalForms = {
  einzelunternehmen: {
    key: "einzelunternehmen",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_euer", "obl_vat", "obl_est", "obl_gewst_natural", "obl_retention", "obl_erechnung_receive"],
    bookkeeping: "euer",
    incomeTax: "est",
    tradeTax: true,
    naturalPerson: true,
    requiredFields: [...BASE_REQUIRED, "ownerName"],
    invoiceFooter: [...BASE_FOOTER, "ownerName"],
    reports: ["euer", "ustva", "journal", "gobd", "datev"],
    warnings: ["warn_141_ao", "hint_trade_tax_allowance"],
  },
  ek: {
    key: "ek",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_euer_141", "obl_vat", "obl_est", "obl_gewst_natural", "obl_retention", "obl_erechnung_receive"],
    nameSuffix: "e.K.",
    bookkeeping: "euer", // allowed below § 241a HGB thresholds; § 141 AO warning applies
    incomeTax: "est",
    tradeTax: true,
    naturalPerson: true,
    requiredFields: [...BASE_REQUIRED, "ownerName", "registeredSeat", "registerCourt", "registerNumber"],
    invoiceFooter: [...BASE_FOOTER, "ownerName", "registeredSeat", "registerCourt", "registerNumber"],
    reports: ["euer", "ustva", "journal", "gobd", "datev"],
    warnings: ["warn_141_ao", "warn_241a_hgb", "hint_trade_tax_allowance"],
  },
  freiberufler: {
    key: "freiberufler",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_euer", "obl_vat", "obl_est", "obl_no_gewst_freiberufler", "obl_retention", "obl_erechnung_receive"],
    bookkeeping: "euer",
    incomeTax: "est",
    tradeTax: false,
    naturalPerson: true,
    requiredFields: [...BASE_REQUIRED, "ownerName"],
    invoiceFooter: [...BASE_FOOTER, "ownerName"],
    reports: ["euer", "ustva", "journal", "gobd", "datev"],
    warnings: [],
  },
  gbr: {
    key: "gbr",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_euer", "obl_vat", "obl_feststellung", "obl_gewst_partnership", "obl_retention", "obl_erechnung_receive"],
    bookkeeping: "euer",
    incomeTax: "feststellung",
    tradeTax: true,
    partnership: true,
    requiredFields: [...BASE_REQUIRED, "partners"],
    invoiceFooter: [...BASE_FOOTER, "partners", "registerOptional"],
    reports: ["euer", "ustva", "journal", "gobd", "datev"],
    warnings: ["warn_141_ao", "hint_feststellung", "hint_trade_tax_allowance"],
  },
  ohg: {
    key: "ohg",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_double_entry", "obl_vat", "obl_feststellung", "obl_gewst_partnership", "obl_retention", "obl_erechnung_receive"],
    nameSuffix: "OHG",
    bookkeeping: "double_entry",
    incomeTax: "feststellung",
    tradeTax: true,
    partnership: true,
    requiredFields: [...BASE_REQUIRED, "partners", "registeredSeat", "registerCourt", "registerNumber"],
    invoiceFooter: [...BASE_FOOTER, "partners", "registeredSeat", "registerCourt", "registerNumber"],
    reports: ["pre_accounting", "ustva", "journal", "gobd", "datev"],
    warnings: ["notice_double_entry", "hint_feststellung", "hint_trade_tax_allowance"],
  },
  kg: {
    key: "kg",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_double_entry", "obl_vat", "obl_feststellung", "obl_gewst_partnership", "obl_retention", "obl_erechnung_receive"],
    nameSuffix: "KG",
    bookkeeping: "double_entry",
    incomeTax: "feststellung",
    tradeTax: true,
    partnership: true,
    requiredFields: [...BASE_REQUIRED, "partners", "registeredSeat", "registerCourt", "registerNumber"],
    invoiceFooter: [...BASE_FOOTER, "partners", "registeredSeat", "registerCourt", "registerNumber"],
    reports: ["pre_accounting", "ustva", "journal", "gobd", "datev"],
    warnings: ["notice_double_entry", "hint_feststellung", "hint_trade_tax_allowance"],
  },
  gmbh: {
    key: "gmbh",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_double_entry", "obl_vat", "obl_kst_soli", "obl_gewst_corporation", "obl_annual_accounts", "obl_retention", "obl_erechnung_receive"],
    nameSuffix: "GmbH",
    bookkeeping: "double_entry",
    incomeTax: "kst",
    tradeTax: true,
    corporation: true,
    requiredFields: [...BASE_REQUIRED, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    invoiceFooter: [...BASE_FOOTER, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    reports: ["pre_accounting", "ustva", "journal", "corporate_estimate", "gobd", "datev"],
    warnings: ["notice_double_entry", "notice_annual_accounts"],
  },
  ug: {
    key: "ug",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_double_entry", "obl_vat", "obl_kst_soli", "obl_gewst_corporation", "obl_annual_accounts", "obl_ug_reserve", "obl_retention", "obl_erechnung_receive"],
    nameSuffix: "UG (haftungsbeschränkt)",
    bookkeeping: "double_entry",
    incomeTax: "kst",
    tradeTax: true,
    corporation: true,
    requiredFields: [...BASE_REQUIRED, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    invoiceFooter: [...BASE_FOOTER, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    reports: ["pre_accounting", "ustva", "journal", "corporate_estimate", "gobd", "datev"],
    warnings: ["notice_double_entry", "notice_annual_accounts", "notice_ug_reserve"],
  },
  ev: {
    key: "ev",
    // obligations shown on the dashboard; "obl_vat" resolves to Kleinunternehmer or UStVA
    obligations: ["obl_export_only", "obl_retention"],
    nameSuffix: "e.V.",
    bookkeeping: "special",
    incomeTax: "special",
    tradeTax: false,
    exportOnly: true, // not supported yet: no tax figures are computed
    requiredFields: [...BASE_REQUIRED, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    invoiceFooter: [...BASE_FOOTER, "registeredSeat", "registerCourt", "registerNumber", "managingDirectors"],
    reports: ["journal", "gobd"],
    warnings: ["notice_ev_unsupported"],
  },
};

// Reasons for a 0 % VAT line under Regelbesteuerung. `kz` is the ELSTER Kennzahl
// of the UStVA where the net amount is reported.
export const zeroRateReasons = {
  reverse_charge_13b: {
    kz: "60",
    note: {
      de: "Steuerschuldnerschaft des Leistungsempfängers (§ 13b UStG).",
      en: "Reverse charge: VAT liability of the recipient (§ 13b UStG).",
    },
    requiresCustomerVatId: false,
  },
  eu_service_b2b: {
    kz: "21",
    note: {
      de: "Steuerschuldnerschaft des Leistungsempfängers (Reverse Charge, Art. 196 MwStSystRL, § 3a Abs. 2 UStG).",
      en: "Reverse charge: VAT liability of the recipient (Art. 196 VAT Directive).",
    },
    requiresCustomerVatId: true,
  },
  ic_supply: {
    kz: "41",
    note: {
      de: "Steuerfreie innergemeinschaftliche Lieferung (§ 4 Nr. 1 Buchst. b, § 6a UStG).",
      en: "Tax-exempt intra-Community supply (Art. 138 VAT Directive).",
    },
    requiresCustomerVatId: true,
  },
  export: {
    kz: "43",
    note: {
      de: "Steuerfreie Ausfuhrlieferung (§ 4 Nr. 1 Buchst. a, § 6 UStG).",
      en: "Tax-exempt export delivery (§ 4 No. 1a, § 6 UStG).",
    },
    requiresCustomerVatId: false,
  },
  third_country_service: {
    kz: "45",
    note: {
      de: "Nicht im Inland steuerbare Leistung (Leistungsort im Drittland, § 3a UStG).",
      en: "Not taxable in Germany (place of supply outside the EU).",
    },
    requiresCustomerVatId: false,
  },
};

// Additional 0 % classifications for manual bookings (not for invoices). Kz 45 is only
// used when the user explicitly chooses "place of supply abroad" (third_country_service).
export const bookingZeroReasons = {
  not_taxable: { kz: null }, // nicht steuerbar (e.g. compensation, private deposit): not in the UStVA
  tax_exempt_4: { kz: "48" }, // steuerfreie Umsätze ohne Vorsteuerabzug (§ 4 Nr. 8 ff. UStG)
};

// Expense / income categories, grouped like Anlage EÜR, with SKR03/SKR04
// account suggestions for the DATEV export. Mapping is a suggestion only and
// must be confirmed by the tax advisor.
export const categories = {
  income: {
    revenue: { group: "betriebseinnahmen", skr03: "8400", skr04: "4400" },
    revenue_7: { group: "betriebseinnahmen", skr03: "8300", skr04: "4300" },
    revenue_exempt: { group: "betriebseinnahmen", skr03: "8120", skr04: "4120" },
    revenue_kleinunternehmer: { group: "betriebseinnahmen", skr03: "8195", skr04: "4185" },
    other_income: { group: "sonstige_einnahmen", skr03: "2700", skr04: "4830" },
    vat_refund: { group: "ust_erstattung", skr03: "1780", skr04: "3820" },
  },
  expense: {
    goods: { group: "wareneinkauf", skr03: "3400", skr04: "5400" },
    external_services: { group: "fremdleistungen", skr03: "3100", skr04: "5900" },
    software: { group: "betriebsausgaben", skr03: "4964", skr04: "6837" },
    advertising: { group: "betriebsausgaben", skr03: "4600", skr04: "6600" },
    travel: { group: "betriebsausgaben", skr03: "4670", skr04: "6670" },
    vehicle: { group: "betriebsausgaben", skr03: "4500", skr04: "6500" },
    postage: { group: "betriebsausgaben", skr03: "4910", skr04: "6800" },
    phone_internet: { group: "betriebsausgaben", skr03: "4920", skr04: "6805" },
    office: { group: "betriebsausgaben", skr03: "4930", skr04: "6815" },
    rent: { group: "betriebsausgaben", skr03: "4210", skr04: "6310" },
    insurance: { group: "betriebsausgaben", skr03: "4360", skr04: "6400" },
    fees: { group: "betriebsausgaben", skr03: "4970", skr04: "6855" },
    legal_tax_advice: { group: "betriebsausgaben", skr03: "4950", skr04: "6825" },
    training: { group: "betriebsausgaben", skr03: "4945", skr04: "6821" },
    gwg: { group: "abschreibungen", skr03: "4855", skr04: "6260" },
    depreciation: { group: "abschreibungen", skr03: "4830", skr04: "6220" },
    import_vat: { group: "einfuhrumsatzsteuer", skr03: "1588", skr04: "1433" },
    vat_payment: { group: "ust_zahlung", skr03: "1780", skr04: "3820" },
    other: { group: "betriebsausgaben", skr03: "4900", skr04: "6300" },
  },
};

// Values per calendar year. Re-check every January and add the new year.
// Sources: § 19 UStG, § 141 AO, § 33 UStDV, § 6 Abs. 2/2a EStG, § 147 AO, § 23 KStG, SolZG, §§ 11, 16 GewStG.
const Y2025 = {
  kleinunternehmer: {
    priorYearLimitCents: 25_000_00, // § 19 Abs. 1 UStG (since 2025, gross = net, no VAT charged)
    currentYearLimitCents: 100_000_00,
    foundingYearLimitCents: 25_000_00,
    warnRatio: 0.8, // app setting, not a legal value
  },
  bookkeepingThresholds: { revenueCents: 800_000_00, profitCents: 80_000_00 }, // § 141 AO since 2024
  smallInvoiceLimitCents: 250_00, // § 33 UStDV
  gwgDefaultCents: 800_00, // § 6 Abs. 2 EStG (net)
  sammelpostenCents: { min: 250_00, max: 1_000_00, years: 5 }, // § 6 Abs. 2a EStG
  retention: { bookingDocumentsYears: 8, businessLettersYears: 6, booksYears: 10 }, // § 147 AO since 2025
  corporate: { kstRate: 15, soliRate: 5.5, tradeTaxBaseRate: 3.5, defaultHebesatz: 400 }, // Hebesatz default is an app assumption
  tradeTaxAllowanceCents: 24_500_00, // § 11 Abs. 1 GewStG (natural persons, partnerships)
};
const YEAR_VALUES = {
  2025: Y2025,
  2026: { ...Y2025 }, // VERIFY: assumed unchanged for 2026 (no legislative change known at release)
};

export const germany = {
  country: "DE",
  supported: true,
  currency: "EUR",
  vatRates: [19, 7, 0],
  defaultVatRate: 19,
  zeroRateReasons,
  bookingZeroReasons,
  legalForms,
  categories,
  taxModes: ["kleinunternehmer", "regel_soll", "regel_ist"],
  vatPeriods: ["monthly", "quarterly", "yearly"],
  kleinunternehmer: {
    note: {
      de: "Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.",
      en: "In accordance with § 19 UStG (German small business regulation), no VAT is charged.",
    },
  },
  // Legal values per year (versioned). A year without an entry uses the latest earlier year.
  rulesVersion: "DE-2026.1",
  years: YEAR_VALUES,
};
