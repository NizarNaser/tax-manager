// Datenschutzerklärung (Art. 13 DSGVO). German is binding; other languages are translations.
import { join } from "./pick";

const google = "Google Ireland Limited, Gordon House, Barrow Street, Dublin 4";

const L = {
  de: (v, d) => ({
    title: "Datenschutzerklärung",
    subtitle: `Stand: ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. Verantwortlicher", p: [d.operator, `E-Mail: ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · Telefon: ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. Welche Daten wir verarbeiten", ul: [
        "**Kontodaten:** Name und E-Mail-Adresse aus der Anmeldung mit Google.",
        "**Unternehmensdaten:** Firmenname, Rechtsform, Anschrift, Steuernummer, USt-IdNr., Registerdaten, Bankverbindung, Logo.",
        "**Buchhaltungsdaten:** Rechnungen, Kunden (inkl. Name, Anschrift, E-Mail, USt-IdNr.), Einnahmen und Ausgaben, hochgeladene Belege.",
        "**Änderungsprotokoll:** wer wann welche Buchhaltungsdaten angelegt oder geändert hat (gesetzlich gebotene Nachvollziehbarkeit, GoBD).",
        "**Server-Logdaten:** IP-Adresse, Zeitpunkt, aufgerufene Adresse, Browserkennung.",
      ] },
      { h: "3. Zwecke und Rechtsgrundlagen", ul: [
        "Bereitstellung des Dienstes (Anmeldung, Speicherung und Auswertung Ihrer Buchhaltung): Art. 6 Abs. 1 lit. b DSGVO (Vertrag).",
        "Aufbewahrung von Buchungsbelegen und Protokollen: Art. 6 Abs. 1 lit. c DSGVO i. V. m. § 147 AO, § 257 HGB.",
        "Sicherheit und Missbrauchsabwehr (Server-Logs, Ratenbegrenzung): Art. 6 Abs. 1 lit. f DSGVO.",
      ] },
      { h: "4. Hosting", p: [`Die Anwendung und die Datenbank werden betrieben bei: ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` Serverstandort: ${v.HOSTING_LOCATION}.` : ""} Mit dem Hosting-Anbieter besteht ein Vertrag zur Auftragsverarbeitung (Art. 28 DSGVO).`] },
      { h: "5. Anmeldung mit Google", p: [`Für die Anmeldung nutzen wir Google Sign-In (${google}, Irland). Beim Klick auf „Mit Google anmelden“ werden Sie zu Google weitergeleitet; Google übermittelt uns danach Ihren Namen und Ihre E-Mail-Adresse. Eine Übermittlung in die USA ist möglich; Google ist unter dem EU-U.S. Data Privacy Framework zertifiziert (Art. 45 DSGVO). Ohne Klick auf die Anmeldung findet keine Verbindung zu Google statt.`] },
      { h: "6. Keine Drittanbieter beim Seitenaufruf, Cookies", p: ["Schriftarten und alle Inhalte werden von unserem eigenen Server geladen. Es gibt keine Analyse-, Tracking- oder Werbedienste. Wir setzen ausschließlich technisch notwendige Cookies (§ 25 Abs. 2 Nr. 2 TDDDG): das Sitzungs-Cookie der Anmeldung, ein CSRF-Schutz-Cookie, ein Cookie mit der zuletzt gewählten Firma und ein Cookie mit der gewählten Sprache. Ein Cookie-Banner ist daher nicht erforderlich."] },
      { h: "7. Kontaktformular und WhatsApp", p: [
        `Wenn Sie uns über das Kontaktformular schreiben, verarbeiten wir Name, E-Mail-Adresse, Betreff und Nachricht, um Ihre Anfrage zu beantworten (Art. 6 Abs. 1 lit. a und lit. b DSGVO). Ihre IP-Adresse wird dabei nicht gespeichert. Die Nachricht wird in unserer Datenbank gespeichert und per E-Mail an uns weitergeleitet${v.MAIL_PROVIDER ? ` (E-Mail-Versand über ${v.MAIL_PROVIDER})` : ""}. Sie können Ihre Einwilligung jederzeit per E-Mail widerrufen. Nachrichten werden nach 12 Monaten automatisch gelöscht.`,
        "Der WhatsApp-Button ist ein einfacher Link. Erst wenn Sie ihn anklicken, werden Sie zu WhatsApp (WhatsApp Ireland Ltd., Meta) weitergeleitet; dort gelten die Datenschutzbestimmungen von WhatsApp. Beim bloßen Aufruf unserer Seite werden keine Daten an WhatsApp übertragen.",
      ] },
      { h: "8. Speicherdauer", ul: [
        "Kontodaten: bis zur Löschung Ihres Kontos.",
        "Buchungsbelege, Rechnungen und Buchungen: 8 Jahre; Handels- und Geschäftsbriefe: 6 Jahre; Bücher und Abschlüsse: 10 Jahre (§ 147 AO). Die Frist beginnt mit dem Schluss des Kalenderjahres der Entstehung.",
        "Änderungsprotokoll: so lange wie die zugehörigen Buchhaltungsdaten.",
        "Nachrichten aus dem Kontaktformular: 12 Monate.",
        `Server-Logs: ${d.logDays} Tage.`,
      ] },
      { h: "9. Ihre Rechte", p: [
        "Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch (Art. 21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO).",
        "In den Einstellungen können Sie Ihre Daten jederzeit selbst **exportieren** („Meine Daten exportieren“, JSON) und Ihr **Konto löschen**. Bei der Löschung werden Ihre Profildaten anonymisiert. Buchhaltungsdaten, die einer gesetzlichen Aufbewahrungspflicht unterliegen, werden bis zum Ablauf der Frist gesperrt aufbewahrt (Art. 17 Abs. 3 lit. b DSGVO) und danach gelöscht. Bitte exportieren Sie Ihre Daten vor der Löschung, da Sie als Unternehmer selbst zur Aufbewahrung verpflichtet sind.",
      ] },
    ],
  }),

  en: (v, d) => ({
    title: "Privacy policy",
    subtitle: `Last updated: ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. Controller", p: [d.operator, `Email: ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · Phone: ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. What data we process", ul: [
        "**Account data:** name and email address from signing in with Google.",
        "**Company data:** company name, legal form, address, tax number, VAT ID, register details, bank details, logo.",
        "**Accounting data:** invoices, customers (incl. name, address, email, VAT ID), income and expenses, uploaded receipts.",
        "**Change log:** who created or changed which accounting data and when (traceability required by law, GoBD).",
        "**Server log data:** IP address, time, requested address, browser identifier.",
      ] },
      { h: "3. Purposes and legal bases", ul: [
        "Providing the service (sign-in, storing and evaluating your bookkeeping): Art. 6(1)(b) GDPR (contract).",
        "Retention of accounting records and logs: Art. 6(1)(c) GDPR in conjunction with § 147 AO, § 257 HGB.",
        "Security and abuse prevention (server logs, rate limiting): Art. 6(1)(f) GDPR.",
      ] },
      { h: "4. Hosting", p: [`The application and the database are operated by: ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` Server location: ${v.HOSTING_LOCATION}.` : ""} A data processing agreement (Art. 28 GDPR) is in place with the hosting provider.`] },
      { h: "5. Sign-in with Google", p: [`We use Google Sign-In (${google}, Ireland). When you click “Sign in with Google” you are redirected to Google; Google then sends us your name and email address. A transfer to the USA is possible; Google is certified under the EU-U.S. Data Privacy Framework (Art. 45 GDPR). Without clicking the sign-in button, no connection to Google is made.`] },
      { h: "6. No third parties when visiting the site, cookies", p: ["Fonts and all content are loaded from our own server. There are no analytics, tracking or advertising services. We only use technically necessary cookies (§ 25(2) no. 2 TDDDG): the sign-in session cookie, a CSRF protection cookie, a cookie with the last selected company and a cookie with the selected language. A cookie banner is therefore not required."] },
      { h: "7. Contact form and WhatsApp", p: [
        `If you write to us using the contact form, we process your name, email address, subject and message in order to answer your request (Art. 6(1)(a) and (b) GDPR). Your IP address is not stored. The message is stored in our database and forwarded to us by email${v.MAIL_PROVIDER ? ` (email delivery via ${v.MAIL_PROVIDER})` : ""}. You can withdraw your consent at any time by email. Messages are deleted automatically after 12 months.`,
        "The WhatsApp button is a plain link. Only when you click it are you redirected to WhatsApp (WhatsApp Ireland Ltd., Meta), where WhatsApp's privacy policy applies. Merely visiting our site transfers no data to WhatsApp.",
      ] },
      { h: "8. Storage period", ul: [
        "Account data: until your account is deleted.",
        "Accounting records, invoices and bookings: 8 years; commercial and business letters: 6 years; books and financial statements: 10 years (§ 147 AO). The period starts at the end of the calendar year in which the record was created.",
        "Change log: as long as the related accounting data.",
        "Contact form messages: 12 months.",
        `Server logs: ${d.logDays} days.`,
      ] },
      { h: "9. Your rights", p: [
        "You have the right of access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction (Art. 18), data portability (Art. 20) and objection (Art. 21 GDPR), as well as the right to lodge a complaint with a data protection supervisory authority (Art. 77 GDPR).",
        "In the settings you can **export** your data at any time (“Export my data”, JSON) and **delete your account**. On deletion your profile data is anonymised. Accounting data subject to a statutory retention obligation is kept blocked until the period expires (Art. 17(3)(b) GDPR) and deleted afterwards. Please export your data before deleting your account, as you as a business owner are obliged to keep it yourself.",
      ] },
    ],
  }),

  ar: (v, d) => ({
    title: "سياسة الخصوصية",
    subtitle: `آخر تحديث: ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. الجهة المسؤولة", p: [d.operator, `البريد الإلكتروني: ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · الهاتف: ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. البيانات التي نعالجها", ul: [
        "**بيانات الحساب:** الاسم والبريد الإلكتروني من تسجيل الدخول عبر Google.",
        "**بيانات الشركة:** اسم الشركة، الشكل القانوني، العنوان، الرقم الضريبي، رقم ضريبة القيمة المضافة، بيانات السجل التجاري، الحساب البنكي، الشعار.",
        "**البيانات المحاسبية:** الفواتير، العملاء (بما في ذلك الاسم والعنوان والبريد ورقم ضريبة القيمة المضافة)، الإيرادات والمصروفات، الإيصالات المرفوعة.",
        "**سجل التغييرات:** من أنشأ أو عدّل أي بيانات محاسبية ومتى (إمكانية التتبع التي يفرضها القانون، GoBD).",
        "**سجلات الخادم:** عنوان IP، الوقت، العنوان المطلوب، معرّف المتصفح.",
      ] },
      { h: "3. الأغراض والأسس القانونية", ul: [
        "تقديم الخدمة (تسجيل الدخول، حفظ محاسبتك وتحليلها): المادة 6 (1) (ب) من اللائحة العامة لحماية البيانات (العقد).",
        "حفظ المستندات المحاسبية والسجلات: المادة 6 (1) (ج) من اللائحة بالاقتران مع § 147 AO و§ 257 HGB.",
        "الأمان ومنع إساءة الاستخدام (سجلات الخادم، تحديد عدد الطلبات): المادة 6 (1) (و) من اللائحة.",
      ] },
      { h: "4. الاستضافة", p: [`يُشغَّل التطبيق وقاعدة البيانات لدى: ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` موقع الخادم: ${v.HOSTING_LOCATION}.` : ""} يوجد مع مزوّد الاستضافة عقد لمعالجة البيانات بالنيابة (المادة 28 من اللائحة).`] },
      { h: "5. تسجيل الدخول عبر Google", p: [`نستخدم تسجيل الدخول عبر Google (${google}، أيرلندا). عند الضغط على "تسجيل الدخول عبر Google" تنتقل إلى Google، ثم يرسل لنا Google اسمك وبريدك الإلكتروني. قد تُنقل البيانات إلى الولايات المتحدة؛ وGoogle معتمد ضمن إطار خصوصية البيانات بين الاتحاد الأوروبي والولايات المتحدة (المادة 45 من اللائحة). دون الضغط على زر الدخول لا يحدث أي اتصال بـ Google.`] },
      { h: "6. لا جهات خارجية عند تصفح الموقع، ملفات تعريف الارتباط", p: ["الخطوط وكل المحتوى تُحمَّل من خادمنا الخاص. لا توجد خدمات تحليل أو تتبع أو إعلانات. نستخدم فقط ملفات تعريف الارتباط الضرورية تقنياً (§ 25 الفقرة 2 رقم 2 TDDDG): ملف جلسة تسجيل الدخول، وملف للحماية من CSRF، وملف بآخر شركة مختارة، وملف باللغة المختارة. لذلك لا حاجة إلى نافذة موافقة على ملفات تعريف الارتباط."] },
      { h: "7. نموذج الاتصال وواتساب", p: [
        `عندما تراسلنا عبر نموذج الاتصال نعالج اسمك وبريدك الإلكتروني والموضوع والرسالة للرد على طلبك (المادة 6 (1) (أ) و(ب) من اللائحة). لا يُحفظ عنوان IP الخاص بك. تُحفظ الرسالة في قاعدة بياناتنا وتُرسل إلينا بالبريد الإلكتروني${v.MAIL_PROVIDER ? ` (الإرسال عبر ${v.MAIL_PROVIDER})` : ""}. يمكنك سحب موافقتك في أي وقت عبر البريد الإلكتروني. تُحذف الرسائل تلقائياً بعد 12 شهراً.`,
        "زر واتساب رابط عادي. فقط عند الضغط عليه تنتقل إلى واتساب (WhatsApp Ireland Ltd.، Meta)، وتسري هناك سياسة الخصوصية الخاصة بواتساب. مجرد زيارة موقعنا لا ينقل أي بيانات إلى واتساب.",
      ] },
      { h: "8. مدة الحفظ", ul: [
        "بيانات الحساب: حتى حذف حسابك.",
        "المستندات المحاسبية والفواتير والقيود: 8 سنوات؛ المراسلات التجارية: 6 سنوات؛ الدفاتر والقوائم الختامية: 10 سنوات (§ 147 AO). تبدأ المدة من نهاية السنة الميلادية التي أُنشئ فيها المستند.",
        "سجل التغييرات: طوال مدة حفظ البيانات المحاسبية المرتبطة به.",
        "رسائل نموذج الاتصال: 12 شهراً.",
        `سجلات الخادم: ${d.logDays} يوماً.`,
      ] },
      { h: "9. حقوقك", p: [
        "لك الحق في الاطلاع (المادة 15)، والتصحيح (المادة 16)، والحذف (المادة 17)، وتقييد المعالجة (المادة 18)، ونقل البيانات (المادة 20)، والاعتراض (المادة 21 من اللائحة)، وكذلك الحق في تقديم شكوى إلى هيئة رقابية لحماية البيانات (المادة 77 من اللائحة).",
        "من الإعدادات يمكنك في أي وقت **تصدير** بياناتك (\"تصدير بياناتي\"، JSON) و**حذف حسابك**. عند الحذف تُجهَّل بياناتك الشخصية. البيانات المحاسبية الخاضعة لالتزام قانوني بالحفظ تبقى محجوبة حتى انتهاء المدة (المادة 17 (3) (ب) من اللائحة) ثم تُحذف. يرجى تصدير بياناتك قبل الحذف، لأنك بصفتك صاحب منشأة ملزم بحفظها بنفسك.",
      ] },
    ],
  }),

  fr: (v, d) => ({
    title: "Politique de confidentialité",
    subtitle: `Mise à jour : ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. Responsable du traitement", p: [d.operator, `E-mail : ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · Téléphone : ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. Données traitées", ul: [
        "**Données du compte :** nom et adresse e-mail issus de la connexion avec Google.",
        "**Données de l'entreprise :** raison sociale, forme juridique, adresse, numéro fiscal, numéro de TVA, données d'immatriculation, coordonnées bancaires, logo.",
        "**Données comptables :** factures, clients (nom, adresse, e-mail, numéro de TVA), recettes et dépenses, justificatifs téléversés.",
        "**Journal des modifications :** qui a créé ou modifié quelles données comptables et quand (traçabilité exigée par la loi, GoBD).",
        "**Journaux du serveur :** adresse IP, heure, adresse consultée, identifiant du navigateur.",
      ] },
      { h: "3. Finalités et bases juridiques", ul: [
        "Fourniture du service (connexion, enregistrement et analyse de votre comptabilité) : art. 6, par. 1, point b RGPD (contrat).",
        "Conservation des pièces comptables et des journaux : art. 6, par. 1, point c RGPD en lien avec le § 147 AO et le § 257 HGB.",
        "Sécurité et prévention des abus (journaux du serveur, limitation du débit) : art. 6, par. 1, point f RGPD.",
      ] },
      { h: "4. Hébergement", p: [`L'application et la base de données sont exploitées chez : ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` Emplacement du serveur : ${v.HOSTING_LOCATION}.` : ""} Un contrat de sous-traitance (art. 28 RGPD) a été conclu avec l'hébergeur.`] },
      { h: "5. Connexion avec Google", p: [`Nous utilisons Google Sign-In (${google}, Irlande). En cliquant sur « Se connecter avec Google », vous êtes redirigé vers Google, qui nous transmet ensuite votre nom et votre adresse e-mail. Un transfert vers les États-Unis est possible ; Google est certifié dans le cadre du EU-U.S. Data Privacy Framework (art. 45 RGPD). Sans clic sur la connexion, aucune liaison avec Google n'est établie.`] },
      { h: "6. Aucun tiers lors de la visite, cookies", p: ["Les polices et tous les contenus sont chargés depuis notre propre serveur. Il n'y a aucun service d'analyse, de suivi ou de publicité. Nous utilisons uniquement des cookies techniquement nécessaires (§ 25, al. 2, n° 2 TDDDG) : le cookie de session de connexion, un cookie de protection CSRF, un cookie mémorisant la dernière entreprise choisie et un cookie mémorisant la langue choisie. Un bandeau cookies n'est donc pas nécessaire."] },
      { h: "7. Formulaire de contact et WhatsApp", p: [
        `Lorsque vous nous écrivez via le formulaire de contact, nous traitons votre nom, votre adresse e-mail, l'objet et le message afin de répondre à votre demande (art. 6, par. 1, points a et b RGPD). Votre adresse IP n'est pas enregistrée. Le message est enregistré dans notre base de données et nous est transmis par e-mail${v.MAIL_PROVIDER ? ` (envoi via ${v.MAIL_PROVIDER})` : ""}. Vous pouvez retirer votre consentement à tout moment par e-mail. Les messages sont supprimés automatiquement après 12 mois.`,
        "Le bouton WhatsApp est un simple lien. Ce n'est qu'en cliquant dessus que vous êtes redirigé vers WhatsApp (WhatsApp Ireland Ltd., Meta), où s'applique la politique de confidentialité de WhatsApp. La simple visite de notre site ne transmet aucune donnée à WhatsApp.",
      ] },
      { h: "8. Durée de conservation", ul: [
        "Données du compte : jusqu'à la suppression de votre compte.",
        "Pièces comptables, factures et écritures : 8 ans ; correspondance commerciale : 6 ans ; livres et comptes annuels : 10 ans (§ 147 AO). Le délai court à partir de la fin de l'année civile de création.",
        "Journal des modifications : aussi longtemps que les données comptables correspondantes.",
        "Messages du formulaire de contact : 12 mois.",
        `Journaux du serveur : ${d.logDays} jours.`,
      ] },
      { h: "9. Vos droits", p: [
        "Vous disposez d'un droit d'accès (art. 15), de rectification (art. 16), d'effacement (art. 17), de limitation (art. 18), de portabilité (art. 20) et d'opposition (art. 21 RGPD), ainsi que du droit d'introduire une réclamation auprès d'une autorité de contrôle (art. 77 RGPD).",
        "Dans les paramètres, vous pouvez à tout moment **exporter** vos données (« Exporter mes données », JSON) et **supprimer votre compte**. Lors de la suppression, vos données de profil sont anonymisées. Les données comptables soumises à une obligation légale de conservation sont bloquées jusqu'à l'expiration du délai (art. 17, par. 3, point b RGPD), puis supprimées. Veuillez exporter vos données avant la suppression, car en tant qu'entrepreneur vous êtes vous-même tenu de les conserver.",
      ] },
    ],
  }),

  uk: (v, d) => ({
    title: "Політика конфіденційності",
    subtitle: `Станом на: ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. Відповідальна особа", p: [d.operator, `E-mail: ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · Телефон: ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. Які дані ми обробляємо", ul: [
        "**Дані акаунта:** ім'я та адреса e-mail із входу через Google.",
        "**Дані компанії:** назва, організаційно-правова форма, адреса, податковий номер, номер платника ПДВ, реєстраційні дані, банківські реквізити, логотип.",
        "**Бухгалтерські дані:** рахунки, клієнти (ім'я, адреса, e-mail, номер ПДВ), доходи та витрати, завантажені документи.",
        "**Журнал змін:** хто і коли створив або змінив бухгалтерські дані (простежуваність, що вимагається законом, GoBD).",
        "**Журнали сервера:** IP-адреса, час, запитана адреса, ідентифікатор браузера.",
      ] },
      { h: "3. Цілі та правові підстави", ul: [
        "Надання сервісу (вхід, зберігання та аналіз вашого обліку): ст. 6 абз. 1 літ. b GDPR (договір).",
        "Зберігання бухгалтерських документів і журналів: ст. 6 абз. 1 літ. c GDPR у поєднанні з § 147 AO, § 257 HGB.",
        "Безпека та запобігання зловживанням (журнали сервера, обмеження запитів): ст. 6 абз. 1 літ. f GDPR.",
      ] },
      { h: "4. Хостинг", p: [`Застосунок і база даних працюють у: ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` Розташування сервера: ${v.HOSTING_LOCATION}.` : ""} З хостинг-провайдером укладено договір про обробку даних (ст. 28 GDPR).`] },
      { h: "5. Вхід через Google", p: [`Для входу ми використовуємо Google Sign-In (${google}, Ірландія). Після натискання «Увійти через Google» вас буде переспрямовано до Google; потім Google передає нам ваше ім'я та адресу e-mail. Можлива передача даних до США; Google сертифіковано за EU-U.S. Data Privacy Framework (ст. 45 GDPR). Без натискання кнопки входу з'єднання з Google не відбувається.`] },
      { h: "6. Жодних третіх сторін під час відвідування, файли cookie", p: ["Шрифти та весь вміст завантажуються з нашого власного сервера. Немає сервісів аналітики, відстеження чи реклами. Ми використовуємо лише технічно необхідні cookie (§ 25 абз. 2 № 2 TDDDG): cookie сесії входу, cookie захисту від CSRF, cookie з останньою вибраною компанією та cookie з вибраною мовою. Тому банер cookie не потрібен."] },
      { h: "7. Контактна форма і WhatsApp", p: [
        `Коли ви пишете нам через контактну форму, ми обробляємо ім'я, адресу e-mail, тему та повідомлення, щоб відповісти на ваш запит (ст. 6 абз. 1 літ. a і b GDPR). Ваша IP-адреса не зберігається. Повідомлення зберігається в нашій базі даних і пересилається нам електронною поштою${v.MAIL_PROVIDER ? ` (надсилання через ${v.MAIL_PROVIDER})` : ""}. Ви можете будь-коли відкликати згоду електронною поштою. Повідомлення автоматично видаляються через 12 місяців.`,
        "Кнопка WhatsApp — це звичайне посилання. Лише після натискання вас буде переспрямовано до WhatsApp (WhatsApp Ireland Ltd., Meta), де діє політика конфіденційності WhatsApp. Саме відвідування нашого сайту не передає жодних даних до WhatsApp.",
      ] },
      { h: "8. Строк зберігання", ul: [
        "Дані акаунта: до видалення акаунта.",
        "Бухгалтерські документи, рахунки та проведення: 8 років; ділове листування: 6 років; книги та звітність: 10 років (§ 147 AO). Строк починається з кінця календарного року створення.",
        "Журнал змін: стільки ж, скільки відповідні бухгалтерські дані.",
        "Повідомлення з контактної форми: 12 місяців.",
        `Журнали сервера: ${d.logDays} днів.`,
      ] },
      { h: "9. Ваші права", p: [
        "Ви маєте право на доступ (ст. 15), виправлення (ст. 16), видалення (ст. 17), обмеження (ст. 18), перенесення даних (ст. 20) і заперечення (ст. 21 GDPR), а також право подати скаргу до наглядового органу із захисту даних (ст. 77 GDPR).",
        "У налаштуваннях ви можете будь-коли **експортувати** свої дані («Експортувати мої дані», JSON) і **видалити акаунт**. Під час видалення ваші дані профілю анонімізуються. Бухгалтерські дані, що підлягають обов'язковому зберіганню за законом, блокуються до закінчення строку (ст. 17 абз. 3 літ. b GDPR), а потім видаляються. Будь ласка, експортуйте дані перед видаленням, оскільки ви як підприємець самі зобов'язані їх зберігати.",
      ] },
    ],
  }),

  ru: (v, d) => ({
    title: "Политика конфиденциальности",
    subtitle: `По состоянию на: ${v.PRIVACY_UPDATED}`,
    sections: [
      { h: "1. Ответственное лицо", p: [d.operator, `E-mail: ${v.OPERATOR_EMAIL}${v.OPERATOR_PHONE ? ` · Телефон: ${v.OPERATOR_PHONE}` : ""}`] },
      { h: "2. Какие данные мы обрабатываем", ul: [
        "**Данные аккаунта:** имя и адрес e-mail из входа через Google.",
        "**Данные компании:** название, организационно-правовая форма, адрес, налоговый номер, номер плательщика НДС, регистрационные данные, банковские реквизиты, логотип.",
        "**Бухгалтерские данные:** счета, клиенты (имя, адрес, e-mail, номер НДС), доходы и расходы, загруженные документы.",
        "**Журнал изменений:** кто и когда создал или изменил бухгалтерские данные (прослеживаемость, требуемая законом, GoBD).",
        "**Журналы сервера:** IP-адрес, время, запрошенный адрес, идентификатор браузера.",
      ] },
      { h: "3. Цели и правовые основания", ul: [
        "Предоставление сервиса (вход, хранение и анализ вашего учёта): ст. 6 абз. 1 лит. b GDPR (договор).",
        "Хранение бухгалтерских документов и журналов: ст. 6 абз. 1 лит. c GDPR в сочетании с § 147 AO, § 257 HGB.",
        "Безопасность и предотвращение злоупотреблений (журналы сервера, ограничение запросов): ст. 6 абз. 1 лит. f GDPR.",
      ] },
      { h: "4. Хостинг", p: [`Приложение и база данных размещены у: ${v.HOSTING_PROVIDER}.${v.HOSTING_LOCATION ? ` Расположение сервера: ${v.HOSTING_LOCATION}.` : ""} С хостинг-провайдером заключён договор об обработке данных (ст. 28 GDPR).`] },
      { h: "5. Вход через Google", p: [`Для входа мы используем Google Sign-In (${google}, Ирландия). После нажатия «Войти через Google» вы будете перенаправлены в Google; затем Google передаёт нам ваше имя и адрес e-mail. Возможна передача данных в США; Google сертифицирован по EU-U.S. Data Privacy Framework (ст. 45 GDPR). Без нажатия кнопки входа соединение с Google не устанавливается.`] },
      { h: "6. Никаких третьих сторон при посещении, файлы cookie", p: ["Шрифты и весь контент загружаются с нашего собственного сервера. Нет сервисов аналитики, отслеживания или рекламы. Мы используем только технически необходимые cookie (§ 25 абз. 2 № 2 TDDDG): cookie сессии входа, cookie защиты от CSRF, cookie с последней выбранной компанией и cookie с выбранным языком. Поэтому баннер cookie не требуется."] },
      { h: "7. Контактная форма и WhatsApp", p: [
        `Когда вы пишете нам через контактную форму, мы обрабатываем имя, адрес e-mail, тему и сообщение, чтобы ответить на ваш запрос (ст. 6 абз. 1 лит. a и b GDPR). Ваш IP-адрес не сохраняется. Сообщение сохраняется в нашей базе данных и пересылается нам по электронной почте${v.MAIL_PROVIDER ? ` (отправка через ${v.MAIL_PROVIDER})` : ""}. Вы можете в любой момент отозвать согласие по электронной почте. Сообщения автоматически удаляются через 12 месяцев.`,
        "Кнопка WhatsApp — это обычная ссылка. Только после нажатия вы будете перенаправлены в WhatsApp (WhatsApp Ireland Ltd., Meta), где действует политика конфиденциальности WhatsApp. Простое посещение нашего сайта не передаёт никаких данных в WhatsApp.",
      ] },
      { h: "8. Срок хранения", ul: [
        "Данные аккаунта: до удаления аккаунта.",
        "Бухгалтерские документы, счета и проводки: 8 лет; деловая переписка: 6 лет; книги и отчётность: 10 лет (§ 147 AO). Срок начинается с конца календарного года создания.",
        "Журнал изменений: столько же, сколько соответствующие бухгалтерские данные.",
        "Сообщения из контактной формы: 12 месяцев.",
        `Журналы сервера: ${d.logDays} дней.`,
      ] },
      { h: "9. Ваши права", p: [
        "Вы имеете право на доступ (ст. 15), исправление (ст. 16), удаление (ст. 17), ограничение (ст. 18), переносимость данных (ст. 20) и возражение (ст. 21 GDPR), а также право подать жалобу в надзорный орган по защите данных (ст. 77 GDPR).",
        "В настройках вы можете в любой момент **экспортировать** свои данные («Экспортировать мои данные», JSON) и **удалить аккаунт**. При удалении данные профиля анонимизируются. Бухгалтерские данные, подлежащие обязательному хранению по закону, блокируются до истечения срока (ст. 17 абз. 3 лит. b GDPR), а затем удаляются. Пожалуйста, экспортируйте данные перед удалением, так как вы как предприниматель сами обязаны их хранить.",
      ] },
    ],
  }),
};

export function privacyDoc(lang, v) {
  const d = {
    operator: join(v.OPERATOR_NAME + (v.OPERATOR_LEGAL_FORM ? `, ${v.OPERATOR_LEGAL_FORM}` : ""), v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY, v.OPERATOR_COUNTRY),
    logDays: v.LOG_RETENTION_DAYS || "14",
  };
  return (L[lang] || L.de)(v, d);
}

export const privacyTitle = (lang) => privacyDoc(lang, {}).title;
