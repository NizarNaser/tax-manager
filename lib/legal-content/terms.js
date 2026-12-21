// Nutzungsbedingungen. German is binding; other languages are translations.
import { join } from "./pick";

const L = {
  de: (op) => ({
    title: "Nutzungsbedingungen",
    sections: [
      { h: "1. Anbieter", p: [`Anbieter von TaxManager ist ${op} (siehe Impressum).`] },
      { h: "2. Leistung: Hilfsmittel zur Buchführung, keine Steuerberatung", p: [
        "TaxManager ist ein Hilfsmittel zur Erstellung von Rechnungen, zur Erfassung von Einnahmen und Ausgaben und zur Vorbereitung von Auswertungen (z. B. Einnahmenüberschussrechnung, Umsatzsteuer-Voranmeldung als Vorschau). TaxManager erbringt **keine Steuerberatung** und keine Rechtsberatung. Angezeigte Zahlen und Schätzungen ersetzen nicht die Prüfung durch eine Steuerberaterin oder einen Steuerberater. Es werden keine Daten an ELSTER oder Finanzbehörden übermittelt.",
        "Die Verantwortung für eine ordnungsgemäße und vollständige Buchführung, die Einhaltung von Aufbewahrungsfristen und die Richtigkeit von Steuererklärungen liegt beim Unternehmer.",
      ] },
      { h: "3. Keine GoBD-Zertifizierung", p: ["TaxManager ist nach den Grundsätzen der GoBD gestaltet (Unveränderbarkeit ausgestellter Rechnungen, Storno statt Löschung, Änderungsprotokoll, Export für die Betriebsprüfung). Die Software ist jedoch **nicht zertifiziert**. Die GoBD-Konformität hängt auch von Ihrer eigenen Verfahrensdokumentation und Ihren internen Abläufen ab."] },
      { h: "4. Unterstützte Länder und Rechtsformen", p: ["Vollständige Regeln (Rechnungspflichtangaben, Umsatzsteuer, Auswertungen) gibt es derzeit nur für Unternehmen in Deutschland. Für eingetragene Vereine werden keine Steuerwerte berechnet. Unternehmen in anderen Ländern können TaxManager im freien Buchführungsmodus nutzen; dabei werden keine landesspezifischen Steuer- oder Rechnungsregeln geprüft."] },
      { h: "5. Ihre Daten", p: ["Sie können Ihre Daten jederzeit exportieren (CSV, DATEV-Format, JSON). Bitte sichern Sie Ihre Daten regelmäßig selbst. Einzelheiten zum Datenschutz finden Sie in der Datenschutzerklärung."] },
      { h: "6. Verfügbarkeit und Haftung", p: ["Wir bemühen uns um eine hohe Verfügbarkeit, schulden aber keine ununterbrochene Erreichbarkeit. Wir haften unbeschränkt bei Vorsatz, grober Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit haften wir nur für die Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren, vertragstypischen Schaden. Die Haftung nach dem Produkthaftungsgesetz bleibt unberührt."] },
    ],
  }),
  en: (op) => ({
    title: "Terms of use",
    sections: [
      { h: "1. Provider", p: [`TaxManager is provided by ${op} (see legal notice).`] },
      { h: "2. Service: a bookkeeping aid, not tax advice", p: [
        "TaxManager is a tool for creating invoices, recording income and expenses and preparing reports (e.g. cash-basis profit statement (EÜR), VAT return preview). TaxManager provides **no tax advice** and no legal advice. The figures and estimates shown do not replace a review by a tax advisor. No data is transmitted to ELSTER or to tax authorities.",
        "The business owner is responsible for proper and complete bookkeeping, compliance with retention periods and the correctness of tax returns.",
      ] },
      { h: "3. No GoBD certification", p: ["TaxManager is designed according to the GoBD principles (issued invoices cannot be changed, reversal instead of deletion, change log, export for tax audits). However, the software is **not certified**. GoBD compliance also depends on your own procedure documentation and internal processes."] },
      { h: "4. Supported countries and legal forms", p: ["Complete rules (mandatory invoice details, VAT, reports) currently exist only for businesses in Germany. No tax figures are calculated for registered associations (e.V.). Businesses in other countries can use TaxManager in free bookkeeping mode; country-specific tax or invoicing rules are not checked."] },
      { h: "5. Your data", p: ["You can export your data at any time (CSV, DATEV format, JSON). Please back up your data regularly yourself. Details on data protection can be found in the privacy policy."] },
      { h: "6. Availability and liability", p: ["We strive for high availability but do not guarantee uninterrupted access. We are liable without limitation for intent, gross negligence and injury to life, body or health. In cases of slight negligence we are only liable for breaches of essential contractual obligations, limited to the foreseeable damage typical for the contract. Liability under the German Product Liability Act remains unaffected."] },
    ],
  }),
  ar: (op) => ({
    title: "شروط الاستخدام",
    sections: [
      { h: "1. مقدّم الخدمة", p: [`مقدّم خدمة TaxManager هو ${op} (انظر بيانات الناشر).`] },
      { h: "2. الخدمة: أداة مساعدة لمسك الدفاتر وليست استشارة ضريبية", p: [
        "TaxManager أداة لإنشاء الفواتير وتسجيل الإيرادات والمصروفات وتحضير التقارير (مثل كشف الأرباح النقدي EÜR ومعاينة الإقرار المسبق لضريبة القيمة المضافة). لا يقدّم TaxManager **أي استشارة ضريبية** ولا قانونية. الأرقام والتقديرات المعروضة لا تغني عن مراجعة مستشار ضريبي. لا تُرسل أي بيانات إلى ELSTER أو إلى مصلحة الضرائب.",
        "صاحب المنشأة مسؤول عن مسك الدفاتر بشكل سليم وكامل، والالتزام بمدد الحفظ، وصحة الإقرارات الضريبية.",
      ] },
      { h: "3. لا توجد شهادة GoBD", p: ["صُمّم TaxManager وفق مبادئ GoBD (عدم إمكانية تعديل الفواتير الصادرة، القيد العكسي بدل الحذف، سجل التغييرات، التصدير للتدقيق الضريبي). لكن البرنامج **غير معتمد رسمياً**. يعتمد الالتزام بـ GoBD أيضاً على توثيق الإجراءات الخاص بك وعلى طريقة العمل داخل منشأتك."] },
      { h: "4. الدول والأشكال القانونية المدعومة", p: ["القواعد الكاملة (البيانات الإلزامية للفاتورة، ضريبة القيمة المضافة، التقارير) متوفرة حالياً للشركات في ألمانيا فقط. لا تُحسب أي قيم ضريبية للجمعيات المسجلة (e.V.). يمكن للشركات في الدول الأخرى استخدام TaxManager في وضع المحاسبة الحر، ولا تُفحص فيه القواعد الضريبية أو قواعد الفواتير الخاصة بكل بلد."] },
      { h: "5. بياناتك", p: ["يمكنك تصدير بياناتك في أي وقت (CSV، صيغة DATEV، JSON). يرجى أخذ نسخ احتياطية من بياناتك بانتظام بنفسك. تجد تفاصيل حماية البيانات في سياسة الخصوصية."] },
      { h: "6. التوفر والمسؤولية", p: ["نسعى إلى توفر عالٍ للخدمة، لكننا لا نضمن الوصول إليها دون انقطاع. نتحمّل المسؤولية كاملة في حالات القصد والإهمال الجسيم والإضرار بالحياة أو الجسد أو الصحة. في حالات الإهمال البسيط نتحمّل المسؤولية فقط عن الإخلال بالالتزامات التعاقدية الجوهرية، وفي حدود الضرر المتوقع المعتاد لهذا النوع من العقود. تبقى المسؤولية وفق قانون مسؤولية المنتجات الألماني دون تغيير."] },
    ],
  }),
  fr: (op) => ({
    title: "Conditions d'utilisation",
    sections: [
      { h: "1. Prestataire", p: [`TaxManager est proposé par ${op} (voir mentions légales).`] },
      { h: "2. Prestation : outil d'aide à la comptabilité, pas de conseil fiscal", p: [
        "TaxManager est un outil permettant d'établir des factures, d'enregistrer recettes et dépenses et de préparer des analyses (p. ex. compte de résultat simplifié EÜR, aperçu de la déclaration de TVA). TaxManager ne fournit **aucun conseil fiscal** ni juridique. Les chiffres et estimations affichés ne remplacent pas l'examen par un conseiller fiscal. Aucune donnée n'est transmise à ELSTER ou à l'administration fiscale.",
        "L'entrepreneur est responsable de la tenue régulière et complète de la comptabilité, du respect des délais de conservation et de l'exactitude des déclarations fiscales.",
      ] },
      { h: "3. Pas de certification GoBD", p: ["TaxManager est conçu selon les principes GoBD (factures émises non modifiables, extourne au lieu de suppression, journal des modifications, export pour le contrôle fiscal). Le logiciel n'est toutefois **pas certifié**. La conformité GoBD dépend aussi de votre propre documentation des procédures et de vos processus internes."] },
      { h: "4. Pays et formes juridiques pris en charge", p: ["Des règles complètes (mentions obligatoires des factures, TVA, analyses) n'existent actuellement que pour les entreprises en Allemagne. Aucune valeur fiscale n'est calculée pour les associations inscrites (e.V.). Les entreprises d'autres pays peuvent utiliser TaxManager en mode comptable libre ; les règles fiscales ou de facturation propres à chaque pays ne sont alors pas vérifiées."] },
      { h: "5. Vos données", p: ["Vous pouvez exporter vos données à tout moment (CSV, format DATEV, JSON). Veuillez sauvegarder régulièrement vos données vous-même. Les détails sur la protection des données figurent dans la politique de confidentialité."] },
      { h: "6. Disponibilité et responsabilité", p: ["Nous visons une haute disponibilité, sans garantir un accès ininterrompu. Notre responsabilité est illimitée en cas de faute intentionnelle, de négligence grave et d'atteinte à la vie, à l'intégrité physique ou à la santé. En cas de négligence légère, nous ne sommes responsables que de la violation d'obligations contractuelles essentielles, dans la limite du dommage prévisible et typique du contrat. La responsabilité au titre de la loi allemande sur la responsabilité du fait des produits n'est pas affectée."] },
    ],
  }),
  uk: (op) => ({
    title: "Умови використання",
    sections: [
      { h: "1. Постачальник", p: [`Постачальником TaxManager є ${op} (див. вихідні дані).`] },
      { h: "2. Послуга: допоміжний інструмент для бухгалтерії, не податкова консультація", p: [
        "TaxManager — інструмент для створення рахунків, обліку доходів і витрат та підготовки звітів (наприклад, звіт про доходи й витрати EÜR, попередній перегляд декларації з ПДВ). TaxManager **не надає податкових** і юридичних консультацій. Показані цифри та оцінки не замінюють перевірку податковим консультантом. Жодні дані не передаються до ELSTER чи податкових органів.",
        "Відповідальність за належний і повний облік, дотримання строків зберігання та правильність податкових декларацій несе підприємець.",
      ] },
      { h: "3. Без сертифікації GoBD", p: ["TaxManager створено за принципами GoBD (незмінність виставлених рахунків, сторно замість видалення, журнал змін, експорт для податкової перевірки). Проте програма **не сертифікована**. Відповідність GoBD також залежить від вашої власної документації процедур і внутрішніх процесів."] },
      { h: "4. Підтримувані країни та організаційно-правові форми", p: ["Повні правила (обов'язкові реквізити рахунків, ПДВ, звіти) наразі є лише для підприємств у Німеччині. Для зареєстрованих об'єднань (e.V.) податкові значення не розраховуються. Підприємства з інших країн можуть користуватися TaxManager у вільному режимі обліку; специфічні для країни податкові правила та правила рахунків при цьому не перевіряються."] },
      { h: "5. Ваші дані", p: ["Ви можете будь-коли експортувати свої дані (CSV, формат DATEV, JSON). Будь ласка, регулярно самостійно створюйте резервні копії. Подробиці про захист даних — у політиці конфіденційності."] },
      { h: "6. Доступність і відповідальність", p: ["Ми прагнемо високої доступності, але не гарантуємо безперервного доступу. Ми несемо необмежену відповідальність за умисел, грубу недбалість, а також за шкоду життю, тілу чи здоров'ю. У разі легкої недбалості ми відповідаємо лише за порушення істотних договірних обов'язків і в межах передбачуваної, типової для договору шкоди. Відповідальність за Законом Німеччини про відповідальність за продукцію залишається незмінною."] },
    ],
  }),
  ru: (op) => ({
    title: "Условия использования",
    sections: [
      { h: "1. Поставщик", p: [`Поставщиком TaxManager является ${op} (см. выходные данные).`] },
      { h: "2. Услуга: вспомогательный инструмент для бухгалтерии, не налоговая консультация", p: [
        "TaxManager — инструмент для создания счетов, учёта доходов и расходов и подготовки отчётов (например, отчёт о доходах и расходах EÜR, предварительный просмотр декларации по НДС). TaxManager **не оказывает налоговых** и юридических консультаций. Отображаемые цифры и оценки не заменяют проверку налоговым консультантом. Никакие данные не передаются в ELSTER или налоговые органы.",
        "Ответственность за надлежащий и полный учёт, соблюдение сроков хранения и правильность налоговых деклараций несёт предприниматель.",
      ] },
      { h: "3. Без сертификации GoBD", p: ["TaxManager создан по принципам GoBD (неизменность выставленных счетов, сторно вместо удаления, журнал изменений, экспорт для налоговой проверки). Однако программа **не сертифицирована**. Соответствие GoBD также зависит от вашей собственной документации процедур и внутренних процессов."] },
      { h: "4. Поддерживаемые страны и организационно-правовые формы", p: ["Полные правила (обязательные реквизиты счетов, НДС, отчёты) сейчас есть только для предприятий в Германии. Для зарегистрированных объединений (e.V.) налоговые значения не рассчитываются. Предприятия из других стран могут пользоваться TaxManager в свободном режиме учёта; специфические для страны налоговые правила и правила счетов при этом не проверяются."] },
      { h: "5. Ваши данные", p: ["Вы можете в любой момент экспортировать свои данные (CSV, формат DATEV, JSON). Пожалуйста, регулярно самостоятельно создавайте резервные копии. Подробности о защите данных — в политике конфиденциальности."] },
      { h: "6. Доступность и ответственность", p: ["Мы стремимся к высокой доступности, но не гарантируем непрерывного доступа. Мы несём неограниченную ответственность за умысел, грубую небрежность, а также за вред жизни, телу или здоровью. При лёгкой небрежности мы отвечаем только за нарушение существенных договорных обязательств и в пределах предвидимого, типичного для договора ущерба. Ответственность по Закону Германии об ответственности за продукцию остаётся незатронутой."] },
    ],
  }),
};

export function termsDoc(lang, v) {
  return (L[lang] || L.de)(join(v.OPERATOR_NAME, v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY));
}

export const termsTitle = (lang) => (L[lang] || L.de)("").title;
