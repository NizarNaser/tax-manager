// Impressum (§ 5 DDG, § 18 Abs. 2 MStV). German is binding; other languages are translations.
import { join } from "./pick";

const L = {
  de: {
    title: "Impressum", subtitle: "Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)",
    provider: "Diensteanbieter", contact: "Kontakt", phone: "Telefon", email: "E-Mail",
    rep: "Vertreten durch", register: "Registereintrag", vat: "Umsatzsteuer-Identifikationsnummer", vatText: "gemäß § 27a Umsatzsteuergesetz:",
    resp: "Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV",
    odr: "Verbraucherstreitbeilegung", odrText: "Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
    note: "Hinweis", noteText: "TaxManager ist ein Hilfsmittel zur Buchführung und keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer.",
  },
  en: {
    title: "Legal notice (Impressum)", subtitle: "Information pursuant to § 5 of the German Digital Services Act (DDG)",
    provider: "Service provider", contact: "Contact", phone: "Phone", email: "Email",
    rep: "Represented by", register: "Register entry", vat: "VAT identification number", vatText: "pursuant to § 27a of the German VAT Act:",
    resp: "Responsible for content pursuant to § 18 (2) MStV",
    odr: "Consumer dispute resolution", odrText: "We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration board.",
    note: "Note", noteText: "TaxManager is a bookkeeping aid and not tax advice. The business owner is responsible for correct bookkeeping.",
  },
  ar: {
    title: "بيانات الناشر (Impressum)", subtitle: "معلومات وفق المادة 5 من قانون الخدمات الرقمية الألماني (DDG)",
    provider: "مقدّم الخدمة", contact: "التواصل", phone: "الهاتف", email: "البريد الإلكتروني",
    rep: "يمثّلها", register: "القيد في السجل", vat: "رقم التعريف الضريبي للقيمة المضافة", vatText: "وفق المادة 27a من قانون ضريبة القيمة المضافة:",
    resp: "المسؤول عن المحتوى وفق المادة 18 الفقرة 2 من MStV",
    odr: "تسوية نزاعات المستهلكين", odrText: "لسنا مستعدين ولا ملزمين بالمشاركة في إجراءات تسوية النزاعات أمام هيئة تحكيم المستهلكين.",
    note: "ملاحظة", noteText: "TaxManager أداة مساعدة لمسك الدفاتر وليس استشارة ضريبية. صاحب المنشأة مسؤول عن صحة المحاسبة.",
  },
  fr: {
    title: "Mentions légales (Impressum)", subtitle: "Informations conformément au § 5 de la loi allemande sur les services numériques (DDG)",
    provider: "Prestataire du service", contact: "Contact", phone: "Téléphone", email: "E-mail",
    rep: "Représenté par", register: "Inscription au registre", vat: "Numéro d'identification TVA", vatText: "conformément au § 27a de la loi allemande sur la TVA :",
    resp: "Responsable du contenu selon le § 18, al. 2 MStV",
    odr: "Règlement des litiges de consommation", odrText: "Nous ne sommes ni disposés ni tenus à participer à une procédure de règlement des litiges devant un organisme de médiation de la consommation.",
    note: "Remarque", noteText: "TaxManager est un outil d'aide à la comptabilité et non un conseil fiscal. L'entrepreneur est responsable de la tenue correcte de la comptabilité.",
  },
  uk: {
    title: "Вихідні дані (Impressum)", subtitle: "Відомості згідно з § 5 Закону Німеччини про цифрові послуги (DDG)",
    provider: "Постачальник послуги", contact: "Контакти", phone: "Телефон", email: "E-mail",
    rep: "Представник", register: "Запис у реєстрі", vat: "Ідентифікаційний номер платника ПДВ", vatText: "згідно з § 27a Закону Німеччини про ПДВ:",
    resp: "Відповідальний за зміст згідно з § 18 абз. 2 MStV",
    odr: "Вирішення споживчих спорів", odrText: "Ми не бажаємо і не зобов'язані брати участь у процедурах вирішення спорів у споживчій арбітражній установі.",
    note: "Примітка", noteText: "TaxManager — допоміжний інструмент для бухгалтерії, а не податкова консультація. Відповідальність за правильний облік несе підприємець.",
  },
  ru: {
    title: "Выходные данные (Impressum)", subtitle: "Сведения согласно § 5 Закона Германии о цифровых услугах (DDG)",
    provider: "Поставщик услуги", contact: "Контакты", phone: "Телефон", email: "E-mail",
    rep: "Представитель", register: "Запись в реестре", vat: "Идентификационный номер плательщика НДС", vatText: "согласно § 27a Закона Германии об НДС:",
    resp: "Ответственный за содержание согласно § 18 абз. 2 MStV",
    odr: "Урегулирование потребительских споров", odrText: "Мы не готовы и не обязаны участвовать в процедурах урегулирования споров в потребительской арбитражной комиссии.",
    note: "Примечание", noteText: "TaxManager — вспомогательный инструмент для бухгалтерии, а не налоговая консультация. Ответственность за правильный учёт несёт предприниматель.",
  },
};

export function imprintDoc(lang, v, emailLink) {
  const t = L[lang] || L.de;
  const sections = [
    { h: t.provider, p: [join(v.OPERATOR_NAME + (v.OPERATOR_LEGAL_FORM ? `, ${v.OPERATOR_LEGAL_FORM}` : "")), v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY, v.OPERATOR_COUNTRY].filter(Boolean) },
    { h: t.contact, p: [v.OPERATOR_PHONE && `${t.phone}: ${v.OPERATOR_PHONE}`].filter(Boolean), node: emailLink(t.email) },
  ];
  if (v.OPERATOR_REPRESENTATIVE) sections.push({ h: t.rep, p: [v.OPERATOR_REPRESENTATIVE] });
  if (v.OPERATOR_REGISTER) sections.push({ h: t.register, p: [v.OPERATOR_REGISTER] });
  if (v.OPERATOR_VAT_ID) sections.push({ h: t.vat, p: [`${t.vatText} ${v.OPERATOR_VAT_ID}`] });
  sections.push(
    { h: t.resp, p: [v.OPERATOR_CONTENT_RESPONSIBLE] },
    { h: t.odr, p: [t.odrText] },
    { h: t.note, p: [t.noteText] },
  );
  return { title: t.title, subtitle: t.subtitle, sections };
}

export const imprintTitle = (lang) => (L[lang] || L.de).title;
