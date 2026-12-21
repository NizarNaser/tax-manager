// Labels for printed invoices. The document language is chosen per invoice and
// is independent of the UI language. Legal notes are always printed in German
// (German tax law) and additionally in English when the document is English.

const K = {
  invoice: ["Rechnung", "Invoice", "Facture", "فاتورة", "Рахунок-фактура", "Счёт-фактура"],
  credit_note: ["Stornorechnung", "Cancellation invoice", "Facture d'annulation", "فاتورة إلغاء", "Сторно-рахунок", "Сторно-счёт"],
  small_invoice: ["Kleinbetragsrechnung", "Small-amount invoice", "Facture simplifiée", "فاتورة مبلغ صغير", "Рахунок на малу суму", "Счёт на малую сумму"],
  invoice_no: ["Rechnungsnummer", "Invoice number", "Numéro de facture", "رقم الفاتورة", "Номер рахунку", "Номер счёта"],
  invoice_date: ["Rechnungsdatum", "Invoice date", "Date de facture", "تاريخ الفاتورة", "Дата рахунку", "Дата счёта"],
  service_date: ["Leistungsdatum", "Date of supply", "Date de prestation", "تاريخ تقديم الخدمة", "Дата надання послуги", "Дата оказания услуги"],
  service_period: ["Leistungszeitraum", "Period of supply", "Période de prestation", "فترة تقديم الخدمة", "Період надання послуг", "Период оказания услуг"],
  recipient: ["Rechnungsempfänger", "Bill to", "Destinataire", "المستلم", "Отримувач", "Получатель"],
  pos: ["Pos.", "No.", "N°", "م", "№", "№"],
  description: ["Beschreibung", "Description", "Description", "الوصف", "Опис", "Описание"],
  qty: ["Menge", "Qty", "Qté", "الكمية", "Кільк.", "Кол-во"],
  unit: ["Einheit", "Unit", "Unité", "الوحدة", "Од.", "Ед."],
  // § 19 UStG (Kleinunternehmer): no "net" wording, there is no VAT on the document
  unit_price_ku: ["Einzelpreis", "Unit price", "Prix unitaire", "سعر الوحدة", "Ціна за од.", "Цена за ед."],
  line_total_ku: ["Betrag", "Amount", "Montant", "المبلغ", "Сума", "Сумма"],
  unit_price: ["Einzelpreis (netto)", "Unit price (net)", "Prix unitaire (HT)", "سعر الوحدة (صافي)", "Ціна за од. (нетто)", "Цена за ед. (нетто)"],
  vat_rate: ["USt.", "VAT", "TVA", "الضريبة", "ПДВ", "НДС"],
  line_total: ["Betrag (netto)", "Amount (net)", "Montant (HT)", "المبلغ (صافي)", "Сума (нетто)", "Сумма (нетто)"],
  subtotal: ["Zwischensumme", "Subtotal", "Sous-total", "المجموع الفرعي", "Проміжний підсумок", "Промежуточный итог"],
  discount: ["Rabatt", "Discount", "Remise", "خصم", "Знижка", "Скидка"],
  net_total: ["Nettobetrag", "Net amount", "Total HT", "المبلغ الصافي", "Сума нетто", "Сумма нетто"],
  vat: ["Umsatzsteuer", "VAT", "TVA", "ضريبة القيمة المضافة", "ПДВ", "НДС"],
  on: ["auf", "on", "sur", "على", "на", "на"],
  gross_total: ["Gesamtbetrag", "Total amount", "Total TTC", "المبلغ الإجمالي", "Загальна сума", "Итоговая сумма"],
  payable_until: ["Zahlbar ohne Abzug bis", "Payable without deduction by", "Payable sans escompte avant le", "مستحقة الدفع دون خصم حتى", "Сплатити без вирахувань до", "Оплатить без вычетов до"],
  payable_now: ["Zahlbar sofort ohne Abzug", "Payable immediately", "Payable immédiatement", "مستحقة الدفع فوراً", "Сплатити негайно", "Оплатить немедленно"],
  bank: ["Bankverbindung", "Bank details", "Coordonnées bancaires", "البيانات المصرفية", "Банківські реквізити", "Банковские реквизиты"],
  tax_number: ["Steuernummer", "Tax number", "Numéro fiscal", "الرقم الضريبي", "Податковий номер", "Налоговый номер"],
  vat_id: ["USt-IdNr.", "VAT ID", "N° TVA", "رقم التعريف الضريبي", "ІПН ПДВ", "ИНН НДС"],
  customer_vat_id: ["USt-IdNr. des Leistungsempfängers", "Customer VAT ID", "N° TVA du client", "رقم التعريف الضريبي للعميل", "ІПН ПДВ клієнта", "ИНН НДС клиента"],
  managing_directors: ["Geschäftsführung", "Managing directors", "Gérants", "المديرون", "Керівники", "Руководители"],
  partners: ["Gesellschafter", "Partners", "Associés", "الشركاء", "Партнери", "Партнёры"],
  owner: ["Inhaber/in", "Owner", "Propriétaire", "المالك", "Власник", "Владелец"],
  seat: ["Sitz", "Registered office", "Siège", "المقر", "Місцезнаходження", "Местонахождение"],
  register: ["Registergericht", "Register court", "Tribunal d'enregistrement", "محكمة السجل", "Реєстраційний суд", "Регистрационный суд"],
  cancels: ["Storniert die Rechnung Nr.", "Cancels invoice no.", "Annule la facture n°", "تلغي الفاتورة رقم", "Сторнує рахунок №", "Сторнирует счёт №"],
  dated: ["vom", "dated", "du", "بتاريخ", "від", "от"],
  phone: ["Tel.", "Phone", "Tél.", "هاتف", "Тел.", "Тел."],
  email: ["E-Mail", "Email", "E-mail", "البريد", "Ел. пошта", "Эл. почта"],
};

const IDX = { de: 0, en: 1, fr: 2, ar: 3, uk: 4, ru: 5 };

export function docT(lang) {
  const i = IDX[lang] ?? 0;
  return (key) => K[key]?.[i] || K[key]?.[0] || key;
}
