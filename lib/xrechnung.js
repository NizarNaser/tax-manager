// XRechnung 3.0 (UBL 2.1, EN 16931) export of an issued invoice.
// Validate the output with the KoSIT validator before relying on it for
// business-to-government invoicing.

import { minorToDecimalString } from "./money";
import { currencyDigits } from "./currency";
import { getRulePack } from "./rules";

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const UNIT_CODES = {
  "stk.": "C62", stk: "C62", stück: "C62", pcs: "C62", piece: "C62", "x": "C62",
  std: "HUR", "std.": "HUR", stunde: "HUR", stunden: "HUR", h: "HUR", hour: "HUR", hours: "HUR",
  tag: "DAY", tage: "DAY", day: "DAY", days: "DAY", monat: "MON", month: "MON",
  kg: "KGM", m: "MTR", km: "KMT", l: "LTR", pauschal: "LS", pauschale: "LS", "psch.": "LS", flat: "LS",
};
export const unitCode = (u) => UNIT_CODES[String(u || "").trim().toLowerCase()] || "C62";

function taxCategory(rate, invoice) {
  if (invoice.taxMode === "kleinunternehmer") return { id: "E", reason: "Kleinunternehmer gemäß § 19 UStG" };
  if (Number(rate) > 0) return { id: "S" };
  switch (invoice.zeroRateReason) {
    case "reverse_charge_13b":
    case "eu_service_b2b":
      return { id: "AE", reason: "Reverse charge", code: "VATEX-EU-AE" };
    case "ic_supply":
      return { id: "K", reason: "Intra-community supply", code: "VATEX-EU-IC" };
    case "export":
      return { id: "G", reason: "Export outside the EU", code: "VATEX-EU-G" };
    default:
      return { id: "O", reason: "Not subject to VAT", code: "VATEX-EU-O" };
  }
}

function party(p, role) {
  const vat = p.vatId ? `
      <cac:PartyTaxScheme><cbc:CompanyID>${esc(p.vatId)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : "";
  const fc = role === "seller" && !p.vatId && p.taxNumber ? `
      <cac:PartyTaxScheme><cbc:CompanyID>${esc(p.taxNumber)}</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : "";
  const contact = role === "seller" ? `
      <cac:Contact><cbc:Name>${esc(p.ownerName || (p.managingDirectors || [])[0] || p.name)}</cbc:Name><cbc:Telephone>${esc(p.phone)}</cbc:Telephone><cbc:ElectronicMail>${esc(p.email)}</cbc:ElectronicMail></cac:Contact>` : "";
  // BR-CO-26: a seller without VAT ID and register number (e.g. Kleinunternehmer) is identified by the tax number
  const sellerId = role === "seller" && !p.vatId && !p.registerNumber && p.taxNumber ? `
      <cac:PartyIdentification><cbc:ID>${esc(p.taxNumber)}</cbc:ID></cac:PartyIdentification>` : "";
  return `
    <cac:Party>
      <cbc:EndpointID schemeID="EM">${esc(p.email || "unknown@invalid")}</cbc:EndpointID>${sellerId}
      <cac:PostalAddress>
        <cbc:StreetName>${esc(p.street)}</cbc:StreetName>
        <cbc:CityName>${esc(p.city)}</cbc:CityName>
        <cbc:PostalZone>${esc(p.zip)}</cbc:PostalZone>
        <cac:Country><cbc:IdentificationCode>${esc(p.country || "DE")}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${vat}${fc}
      <cac:PartyLegalEntity><cbc:RegistrationName>${esc(p.name)}</cbc:RegistrationName>${
        p.registerNumber ? `<cbc:CompanyID>${esc(`${p.registerCourt || ""} ${p.registerNumber}`.trim())}</cbc:CompanyID>` : ""
      }</cac:PartyLegalEntity>${contact}
    </cac:Party>`;
}

export function buildXRechnung(invoice, lines) {
  if (invoice.kind !== "invoice") throw new Error("xrechnung_invoices_only");
  // Document-level discounts need EN 16931 AllowanceCharge per tax category: not supported yet.
  if (invoice.discountCents) throw new Error("xrechnung_document_discount_unsupported");
  const d = currencyDigits(invoice.currency);
  const amt = (c) => minorToDecimalString(c, d);
  const cur = esc(invoice.currency);
  const seller = invoice.sellerSnapshot;
  const buyer = invoice.customerSnapshot || { name: "", country: "DE" };
  const pack = getRulePack(seller.country);
  const reasonNote = invoice.zeroRateReason ? pack.zeroRateReasons?.[invoice.zeroRateReason]?.note?.de : null;
  const notes = [invoice.notes, reasonNote, invoice.taxMode === "kleinunternehmer" ? pack.kleinunternehmer?.note?.de : null]
    .filter(Boolean)
    .map((n) => `\n  <cbc:Note>${esc(n)}</cbc:Note>`)
    .join("");

  const subtotals = (invoice.rates || [])
    .map((r) => {
      const cat = taxCategory(r.rate, invoice);
      return `
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${cur}">${amt(r.netCents)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${cur}">${amt(r.vatCents)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${cat.id}</cbc:ID>
        <cbc:Percent>${Number(r.rate)}</cbc:Percent>${cat.code ? `\n        <cbc:TaxExemptionReasonCode>${cat.code}</cbc:TaxExemptionReasonCode>` : ""}${cat.reason ? `\n        <cbc:TaxExemptionReason>${esc(cat.reason)}</cbc:TaxExemptionReason>` : ""}
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`;
    })
    .join("");

  const lineXml = lines
    .map((l) => {
      const cat = taxCategory(l.vatRate, invoice);
      return `
  <cac:InvoiceLine>
    <cbc:ID>${l.position}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${unitCode(l.unit)}">${Number(l.quantity)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${cur}">${amt(l.netCents)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${esc(l.description.slice(0, 200))}</cbc:Name>
      <cac:ClassifiedTaxCategory><cbc:ID>${cat.id}</cbc:ID><cbc:Percent>${Number(l.vatRate)}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="${cur}">${amt(l.unitPriceCents)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>`;
    })
    .join("");

  const period = invoice.serviceDateFrom || invoice.serviceDateTo
    ? `
  <cac:InvoicePeriod>${invoice.serviceDateFrom ? `<cbc:StartDate>${invoice.serviceDateFrom}</cbc:StartDate>` : ""}${
      `<cbc:EndDate>${invoice.serviceDateTo || invoice.serviceDateFrom}</cbc:EndDate>`}</cac:InvoicePeriod>`
    : "";

  // BR-IC-11/12, BR-DE-10/11: intra-community supplies need the delivery address (= buyer address) and date
  const delivery = invoice.zeroRateReason === "ic_supply"
    ? `
  <cac:Delivery>${invoice.serviceDateFrom ? `<cbc:ActualDeliveryDate>${invoice.serviceDateTo || invoice.serviceDateFrom}</cbc:ActualDeliveryDate>` : ""}<cac:DeliveryLocation><cac:Address>${buyer.street ? `<cbc:StreetName>${esc(buyer.street)}</cbc:StreetName>` : ""}<cbc:CityName>${esc(buyer.city)}</cbc:CityName><cbc:PostalZone>${esc(buyer.zip)}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>${esc(buyer.country || "DE")}</cbc:IdentificationCode></cac:Country></cac:Address></cac:DeliveryLocation></cac:Delivery>`
    : "";

  const payment = seller.iban
    ? `
  <cac:PaymentMeans>
    <cbc:PaymentMeansCode>58</cbc:PaymentMeansCode>
    <cbc:PaymentID>${esc(invoice.number)}</cbc:PaymentID>
    <cac:PayeeFinancialAccount><cbc:ID>${esc(seller.iban)}</cbc:ID>${seller.bankName ? `<cbc:Name>${esc(seller.bankName)}</cbc:Name>` : ""}${
      seller.bic ? `<cac:FinancialInstitutionBranch><cbc:ID>${esc(seller.bic)}</cbc:ID></cac:FinancialInstitutionBranch>` : ""}</cac:PayeeFinancialAccount>
  </cac:PaymentMeans>`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>${esc(invoice.number)}</cbc:ID>
  <cbc:IssueDate>${invoice.issueDate}</cbc:IssueDate>
  <cbc:DueDate>${invoice.dueDate || invoice.issueDate}</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>${notes}
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>${esc(buyer.buyerReference || invoice.number)}</cbc:BuyerReference>${period}
  <cac:AccountingSupplierParty>${party(seller, "seller")}
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>${party(buyer, "buyer")}
  </cac:AccountingCustomerParty>${delivery}${payment}
  <cac:PaymentTerms><cbc:Note>${esc(`Zahlbar bis ${invoice.dueDate || invoice.issueDate}`)}</cbc:Note></cac:PaymentTerms>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${cur}">${amt(invoice.vatCents)}</cbc:TaxAmount>${subtotals}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${cur}">${amt(invoice.subtotalCents)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${cur}">${amt(invoice.netCents)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${cur}">${amt(invoice.grossCents)}</cbc:TaxInclusiveAmount>${
      invoice.discountCents ? `\n    <cbc:AllowanceTotalAmount currencyID="${cur}">${amt(invoice.discountCents)}</cbc:AllowanceTotalAmount>` : ""}
    <cbc:PayableAmount currencyID="${cur}">${amt(invoice.grossCents)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>${lineXml}
</ubl:Invoice>
`;
}
