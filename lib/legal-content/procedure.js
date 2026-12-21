// Verfahrensdokumentation (GoBD), technical part. German is binding; other languages are translations.
// The export column descriptions (lib/exports.js) stay German: they document the files handed to the German tax audit.

const blank = "______________________";

const L = {
  de: {
    title: "Verfahrensdokumentation – Vorlage",
    intro: "Diese Seite beschreibt, wie TaxManager arbeitet (technischer Teil). Ergänzen Sie den organisatorischen Teil (wer erfasst wann welche Belege, wie werden Papierbelege gescannt, wer prüft) für Ihr Unternehmen und bewahren Sie die Dokumentation auf.",
    s: [
      ["1. Allgemeine Beschreibung", [
        "Software: TaxManager (Webanwendung), Datenhaltung in einer MySQL-Datenbank auf dem Server des Betreibers, Belegdateien im Dateisystem des Servers.",
        "Mandantenfähigkeit: Jede Firma ist ein eigener Mandant. Alle Daten sind einer Firma zugeordnet; Zugriff nur für Mitglieder dieser Firma.",
        "Rollen: Inhaber (alles inkl. Firmendaten und Mitglieder), Buchhaltung (erfassen und ändern), Steuerberatung (lesen und exportieren), Leser (nur lesen).",
        "Anmeldung: über Google-Konto (E-Mail-Adresse = Benutzerkennung).",
      ]],
      ["2. Belegerfassung (Einnahmen und Ausgaben)", [
        "Jede Buchung erhält eine fortlaufende interne ID, Belegdatum, optional Zahlungsdatum, Betrag (brutto/netto), Steuersatz und Kategorie.",
        "Belegdateien (JPEG, PNG, PDF, E-Rechnung XML) werden beim Hochladen geprüft (Dateisignatur, max. 5 MB); Bilder werden neu kodiert, Metadaten entfernt. Für jede Datei wird ein SHA-256-Hashwert gespeichert.",
        "Beträge werden als ganze Zahlen in der kleinsten Währungseinheit gespeichert (keine Rundungsfehler).",
        "Nicht festgeschriebene Buchungen können korrigiert werden; jede Änderung wird mit altem und neuem Wert protokolliert.",
        "Festschreibung: Über „Festschreiben bis“ werden alle Buchungen bis zu einem Datum gesperrt. Danach ist nur noch eine Stornobuchung möglich.",
        "Löschen ist nicht möglich. Korrekturen erfolgen durch Storno (Gegenbuchung mit negativem Betrag und Verweis auf das Original).",
      ]],
      ["3. Ausgangsrechnungen", [
        "Rechnungen werden zunächst als Entwurf erstellt (änderbar, ohne Nummer).",
        "Beim Ausstellen werden die Pflichtangaben nach § 14 UStG geprüft und eine fortlaufende, lückenlose Nummer je Firma und Geschäftsjahr vergeben. Die Vergabe erfolgt in einer Datenbanktransaktion mit Sperre; eine Nummer wird nie doppelt vergeben.",
        "Verkäufer- und Kundendaten werden zum Ausstellungszeitpunkt eingefroren (Snapshot). Über den Inhalt wird ein SHA-256-Hash gebildet und gespeichert.",
        "Ausgestellte Rechnungen können weder geändert noch gelöscht werden. Korrektur nur über eine Stornorechnung mit eigener Nummer und Verweis auf das Original.",
        "Zahlungseingänge werden mit Datum erfasst und erzeugen automatisch die Einnahmebuchung (Zuflussprinzip).",
        "Export als XRechnung (UBL, EN 16931) ist möglich.",
      ]],
      ["4. Änderungsprotokoll", null, "Alle Anlagen, Änderungen, Stornierungen, Exporte und Rechteänderungen werden in einem nur fortschreibbaren Protokoll gespeichert (Zeitpunkt, Benutzer, Objekt, Aktion, Änderungen). Jeder Eintrag enthält den Hash des vorherigen Eintrags (Hash-Kette). Die Integrität der Kette kann in den Einstellungen geprüft werden."],
      ["5. Auswertungen", null, "EÜR nach Zahlungsdatum, Vorschau der Umsatzsteuer-Voranmeldung (Soll- oder Ist-Versteuerung), Journal. Für bilanzierende Rechtsformen (OHG, KG, GmbH, UG) dienen die Auswertungen nur der Vorerfassung; der Abschluss erfolgt durch die Steuerberatung. Es erfolgt keine Übermittlung an ELSTER."],
      ["6. Datensicherung und Aufbewahrung", null, "Organisatorisch zu ergänzen: Häufigkeit der Datenbank- und Dateisicherung durch den Betreiber, eigene regelmäßige Exporte durch den Unternehmer. Aufbewahrungsfristen: Buchungsbelege 8 Jahre, Handels- und Geschäftsbriefe 6 Jahre, Bücher und Abschlüsse 10 Jahre (§ 147 AO)."],
    ],
    exportTitle: "7. Datenexport für die Betriebsprüfung (Datenträgerüberlassung)",
    exportFormat: "Format: CSV, UTF-8 mit BOM, Trennzeichen Semikolon, Textbegrenzer Anführungszeichen, Dezimaltrennzeichen Punkt, Datum JJJJ-MM-TT.",
    column: "Spalte", meaning: "Bedeutung", columnsNote: "",
    datev: "Zusätzlich: DATEV-Buchungsstapel (EXTF, reduzierter Spaltensatz, Kontenvorschläge SKR03/SKR04) – vor dem Import durch die Steuerberatung zu prüfen.",
    orgTitle: "8. Organisatorischer Teil (vom Unternehmen auszufüllen)",
    org: ["Verantwortliche Personen für Belegerfassung und Kontrolle", "Umgang mit Papierbelegen (ersetzendes Scannen ja/nein, Ablauf)", "Zeitpunkt der Festschreibung (z. B. monatlich mit der Voranmeldung)", "Eigene Datensicherung (Häufigkeit, Speicherort)"],
  },
  en: {
    title: "Procedure documentation – template",
    intro: "This page describes how TaxManager works (technical part). Add the organisational part for your business (who records which receipts and when, how paper receipts are scanned, who checks) and keep the documentation.",
    s: [
      ["1. General description", [
        "Software: TaxManager (web application); data is stored in a MySQL database on the operator's server, receipt files in the server's file system.",
        "Multi-tenancy: each company is a separate tenant. All data belongs to one company; only members of that company have access.",
        "Roles: owner (everything incl. company data and members), bookkeeper (record and change), tax advisor (read and export), viewer (read only).",
        "Sign-in: via Google account (email address = user ID).",
      ]],
      ["2. Recording receipts (income and expenses)", [
        "Each booking receives a sequential internal ID, document date, optional payment date, amount (gross/net), tax rate and category.",
        "Receipt files (JPEG, PNG, PDF, e-invoice XML) are checked on upload (file signature, max. 5 MB); images are re-encoded and metadata removed. A SHA-256 hash is stored for each file.",
        "Amounts are stored as integers in the smallest currency unit (no rounding errors).",
        "Bookings that are not locked can be corrected; every change is logged with old and new value.",
        "Locking: “Lock until” locks all bookings up to a date. After that only a reversal booking is possible.",
        "Deletion is not possible. Corrections are made by reversal (counter-booking with a negative amount referring to the original).",
      ]],
      ["3. Outgoing invoices", [
        "Invoices are first created as drafts (editable, without a number).",
        "On issuing, the mandatory details under § 14 UStG are checked and a sequential, gapless number per company and fiscal year is assigned. The assignment takes place in a locked database transaction; a number is never assigned twice.",
        "Seller and customer data are frozen at the time of issue (snapshot). A SHA-256 hash of the content is calculated and stored.",
        "Issued invoices can be neither changed nor deleted. Corrections only via a cancellation invoice with its own number referring to the original.",
        "Payments received are recorded with their date and automatically create the income booking (cash principle).",
        "Export as XRechnung (UBL, EN 16931) is possible.",
      ]],
      ["4. Change log", null, "All creations, changes, cancellations, exports and permission changes are stored in an append-only log (time, user, object, action, changes). Each entry contains the hash of the previous entry (hash chain). The integrity of the chain can be checked in the settings."],
      ["5. Reports", null, "EÜR by payment date, VAT return preview (accrual or cash basis), journal. For legal forms that prepare balance sheets (OHG, KG, GmbH, UG) the reports serve only as preliminary records; the annual accounts are prepared by the tax advisor. Nothing is transmitted to ELSTER."],
      ["6. Backup and retention", null, "To be added organisationally: how often the operator backs up the database and files, and the business owner's own regular exports. Retention periods: accounting records 8 years, commercial and business letters 6 years, books and financial statements 10 years (§ 147 AO)."],
    ],
    exportTitle: "7. Data export for tax audits (data carrier provision)",
    exportFormat: "Format: CSV, UTF-8 with BOM, semicolon separator, double quotes as text delimiter, dot as decimal separator, dates YYYY-MM-DD.",
    column: "Column", meaning: "Meaning", columnsNote: "The column descriptions are in German because the export is intended for the German tax audit.",
    datev: "Additionally: DATEV booking batch (EXTF, reduced column set, suggested SKR03/SKR04 accounts) – to be checked by the tax advisor before import.",
    orgTitle: "8. Organisational part (to be completed by the business)",
    org: ["Persons responsible for recording and checking receipts", "Handling of paper receipts (substitute scanning yes/no, process)", "When bookings are locked (e.g. monthly with the VAT return)", "Own backups (frequency, storage location)"],
  },
  ar: {
    title: "توثيق الإجراءات – نموذج",
    intro: "تصف هذه الصفحة طريقة عمل TaxManager (الجزء التقني). أكمل الجزء التنظيمي الخاص بمنشأتك (من يسجّل أي مستندات ومتى، كيف تُمسح المستندات الورقية ضوئياً، من يراجع) واحتفظ بهذا التوثيق.",
    s: [
      ["1. وصف عام", [
        "البرنامج: TaxManager (تطبيق ويب)، تُحفظ البيانات في قاعدة بيانات MySQL على خادم المشغّل، وملفات المستندات في نظام ملفات الخادم.",
        "تعدد الجهات: كل شركة جهة مستقلة. كل البيانات تابعة لشركة واحدة، ولا يصل إليها إلا أعضاء تلك الشركة.",
        "الأدوار: المالك (كل شيء بما في ذلك بيانات الشركة والأعضاء)، المحاسب (التسجيل والتعديل)، المستشار الضريبي (القراءة والتصدير)، المشاهد (القراءة فقط).",
        "تسجيل الدخول: عبر حساب Google (البريد الإلكتروني = معرّف المستخدم).",
      ]],
      ["2. تسجيل المستندات (الإيرادات والمصروفات)", [
        "يحصل كل قيد على رقم داخلي متسلسل، وتاريخ المستند، وتاريخ الدفع اختيارياً، والمبلغ (الإجمالي/الصافي)، ونسبة الضريبة، والفئة.",
        "تُفحص ملفات المستندات (JPEG وPNG وPDF والفاتورة الإلكترونية XML) عند رفعها (توقيع الملف، 5 ميغابايت كحد أقصى)؛ تُعاد معالجة الصور وتُحذف بياناتها الوصفية. ويُحفظ لكل ملف هاش SHA-256.",
        "تُحفظ المبالغ كأعداد صحيحة بأصغر وحدة للعملة (دون أخطاء تقريب).",
        "القيود غير المقفلة يمكن تصحيحها، ويُسجَّل كل تعديل مع القيمة القديمة والجديدة.",
        "القفل: عبر \"قفل حتى تاريخ\" تُقفل كل القيود حتى ذلك التاريخ، وبعدها لا يمكن إلا إجراء قيد عكسي.",
        "الحذف غير ممكن. التصحيح يتم بقيد عكسي (قيد مقابل بمبلغ سالب مع إشارة إلى القيد الأصلي).",
      ]],
      ["3. الفواتير الصادرة", [
        "تُنشأ الفواتير أولاً كمسودة (قابلة للتعديل، بلا رقم).",
        "عند الإصدار تُفحص البيانات الإلزامية وفق § 14 UStG، ويُعطى رقم متسلسل بلا فجوات لكل شركة ولكل سنة مالية. يتم ذلك داخل معاملة قاعدة بيانات مع قفل، فلا يتكرر أي رقم أبداً.",
        "تُجمَّد بيانات البائع والعميل لحظة الإصدار (نسخة ثابتة)، ويُحسب للمحتوى هاش SHA-256 ويُحفظ.",
        "الفواتير الصادرة لا يمكن تعديلها ولا حذفها. التصحيح فقط عبر فاتورة إلغاء برقم خاص بها وإشارة إلى الفاتورة الأصلية.",
        "تُسجَّل المدفوعات الواردة بتاريخها، وتُنشئ قيد الإيراد تلقائياً (مبدأ التدفق النقدي).",
        "يمكن التصدير بصيغة XRechnung (UBL، EN 16931).",
      ]],
      ["4. سجل التغييرات", null, "كل عمليات الإنشاء والتعديل والإلغاء والتصدير وتغيير الصلاحيات تُحفظ في سجل لا يقبل إلا الإضافة (الوقت، المستخدم، العنصر، العملية، التغييرات). يحتوي كل سطر على هاش السطر السابق (سلسلة هاش). يمكن فحص سلامة السلسلة من الإعدادات."],
      ["5. التقارير", null, "كشف الأرباح EÜR حسب تاريخ الدفع، ومعاينة الإقرار المسبق لضريبة القيمة المضافة (على أساس الاستحقاق أو التحصيل)، ودفتر اليومية. للأشكال القانونية الملزمة بالميزانية (OHG وKG وGmbH وUG) تُستخدم التقارير للتسجيل الأولي فقط، ويُعدّ المستشار الضريبي الحسابات الختامية. لا يُرسل أي شيء إلى ELSTER."],
      ["6. النسخ الاحتياطي والحفظ", null, "يُستكمل تنظيمياً: عدد مرات النسخ الاحتياطي لقاعدة البيانات والملفات من قبل المشغّل، والتصدير المنتظم من قبل صاحب المنشأة نفسه. مدد الحفظ: المستندات المحاسبية 8 سنوات، المراسلات التجارية 6 سنوات، الدفاتر والقوائم الختامية 10 سنوات (§ 147 AO)."],
    ],
    exportTitle: "7. تصدير البيانات للتدقيق الضريبي",
    exportFormat: "الصيغة: CSV بترميز UTF-8 مع BOM، الفاصل فاصلة منقوطة، النصوص بين علامتي تنصيص، الفاصل العشري نقطة، التاريخ YYYY-MM-DD.",
    column: "العمود", meaning: "المعنى", columnsNote: "وصف الأعمدة بالألمانية لأن هذا التصدير مخصص للتدقيق الضريبي الألماني.",
    datev: "إضافة إلى ذلك: دفعة قيود DATEV (EXTF، مجموعة أعمدة مختصرة، حسابات مقترحة SKR03/SKR04)، ويجب أن يراجعها المستشار الضريبي قبل الاستيراد.",
    orgTitle: "8. الجزء التنظيمي (تملؤه المنشأة)",
    org: ["الأشخاص المسؤولون عن تسجيل المستندات ومراجعتها", "التعامل مع المستندات الورقية (المسح الضوئي البديل نعم/لا، طريقة العمل)", "موعد القفل (مثلاً شهرياً مع الإقرار المسبق)", "النسخ الاحتياطي الخاص (عدد المرات، مكان الحفظ)"],
  },
  fr: {
    title: "Documentation des procédures – modèle",
    intro: "Cette page décrit le fonctionnement de TaxManager (partie technique). Complétez la partie organisationnelle pour votre entreprise (qui saisit quels justificatifs et quand, comment les pièces papier sont numérisées, qui contrôle) et conservez la documentation.",
    s: [
      ["1. Description générale", [
        "Logiciel : TaxManager (application web), données stockées dans une base MySQL sur le serveur de l'exploitant, fichiers justificatifs dans le système de fichiers du serveur.",
        "Multi-entreprises : chaque entreprise est un mandant distinct. Toutes les données sont rattachées à une entreprise ; seuls ses membres y ont accès.",
        "Rôles : propriétaire (tout, y compris données de l'entreprise et membres), comptable (saisir et modifier), conseiller fiscal (lire et exporter), lecteur (lecture seule).",
        "Connexion : via un compte Google (adresse e-mail = identifiant).",
      ]],
      ["2. Saisie des justificatifs (recettes et dépenses)", [
        "Chaque écriture reçoit un identifiant interne séquentiel, une date de pièce, une date de paiement facultative, un montant (brut/net), un taux de TVA et une catégorie.",
        "Les fichiers (JPEG, PNG, PDF, facture électronique XML) sont contrôlés au téléversement (signature du fichier, 5 Mo max.) ; les images sont réencodées et leurs métadonnées supprimées. Une empreinte SHA-256 est enregistrée pour chaque fichier.",
        "Les montants sont enregistrés en nombres entiers dans la plus petite unité monétaire (aucune erreur d'arrondi).",
        "Les écritures non verrouillées peuvent être corrigées ; chaque modification est journalisée avec l'ancienne et la nouvelle valeur.",
        "Verrouillage : « Verrouiller jusqu'au » bloque toutes les écritures jusqu'à une date. Ensuite, seule une extourne est possible.",
        "La suppression est impossible. Les corrections se font par extourne (contre-écriture d'un montant négatif renvoyant à l'original).",
      ]],
      ["3. Factures émises", [
        "Les factures sont d'abord créées comme brouillons (modifiables, sans numéro).",
        "À l'émission, les mentions obligatoires selon le § 14 UStG sont vérifiées et un numéro séquentiel sans trou est attribué par entreprise et par exercice. L'attribution a lieu dans une transaction verrouillée ; un numéro n'est jamais attribué deux fois.",
        "Les données du vendeur et du client sont figées au moment de l'émission (instantané). Une empreinte SHA-256 du contenu est calculée et enregistrée.",
        "Les factures émises ne peuvent être ni modifiées ni supprimées. Correction uniquement par une facture d'annulation avec son propre numéro renvoyant à l'original.",
        "Les encaissements sont saisis avec leur date et créent automatiquement l'écriture de recette (principe d'encaissement).",
        "L'export au format XRechnung (UBL, EN 16931) est possible.",
      ]],
      ["4. Journal des modifications", null, "Toutes les créations, modifications, annulations, exports et changements de droits sont enregistrés dans un journal en ajout seul (heure, utilisateur, objet, action, modifications). Chaque entrée contient l'empreinte de l'entrée précédente (chaîne de hachage). L'intégrité de la chaîne peut être vérifiée dans les paramètres."],
      ["5. Analyses", null, "EÜR selon la date de paiement, aperçu de la déclaration de TVA (régime des débits ou des encaissements), journal. Pour les formes juridiques tenues au bilan (OHG, KG, GmbH, UG), les analyses ne servent qu'à la pré-saisie ; les comptes annuels sont établis par le conseiller fiscal. Aucune transmission à ELSTER."],
      ["6. Sauvegarde et conservation", null, "À compléter sur le plan organisationnel : fréquence des sauvegardes de la base et des fichiers par l'exploitant, exports réguliers par l'entrepreneur lui-même. Délais de conservation : pièces comptables 8 ans, correspondance commerciale 6 ans, livres et comptes annuels 10 ans (§ 147 AO)."],
    ],
    exportTitle: "7. Export de données pour le contrôle fiscal",
    exportFormat: "Format : CSV, UTF-8 avec BOM, séparateur point-virgule, délimiteur de texte guillemets, séparateur décimal point, dates AAAA-MM-JJ.",
    column: "Colonne", meaning: "Signification", columnsNote: "Les descriptions des colonnes sont en allemand car l'export est destiné au contrôle fiscal allemand.",
    datev: "En outre : lot d'écritures DATEV (EXTF, jeu de colonnes réduit, comptes SKR03/SKR04 suggérés) – à vérifier par le conseiller fiscal avant l'import.",
    orgTitle: "8. Partie organisationnelle (à compléter par l'entreprise)",
    org: ["Personnes responsables de la saisie et du contrôle des justificatifs", "Traitement des pièces papier (numérisation substitutive oui/non, procédure)", "Moment du verrouillage (p. ex. mensuellement avec la déclaration de TVA)", "Sauvegardes propres (fréquence, lieu de stockage)"],
  },
  uk: {
    title: "Документація процедур – шаблон",
    intro: "Ця сторінка описує, як працює TaxManager (технічна частина). Доповніть організаційну частину для свого підприємства (хто і коли вносить які документи, як скануються паперові документи, хто перевіряє) і зберігайте документацію.",
    s: [
      ["1. Загальний опис", [
        "Програма: TaxManager (вебзастосунок), дані зберігаються в базі MySQL на сервері оператора, файли документів — у файловій системі сервера.",
        "Багатокористувацький режим: кожна компанія — окремий клієнт. Усі дані належать одній компанії; доступ мають лише її учасники.",
        "Ролі: власник (усе, включно з даними компанії та учасниками), бухгалтер (вносити та змінювати), податковий консультант (читати та експортувати), глядач (лише читання).",
        "Вхід: через акаунт Google (адреса e-mail = ідентифікатор користувача).",
      ]],
      ["2. Внесення документів (доходи й витрати)", [
        "Кожне проведення отримує послідовний внутрішній ID, дату документа, необов'язкову дату оплати, суму (брутто/нетто), ставку податку та категорію.",
        "Файли документів (JPEG, PNG, PDF, електронний рахунок XML) перевіряються під час завантаження (сигнатура файлу, макс. 5 МБ); зображення перекодовуються, метадані видаляються. Для кожного файлу зберігається хеш SHA-256.",
        "Суми зберігаються як цілі числа в найменшій грошовій одиниці (без помилок округлення).",
        "Незаблоковані проведення можна виправити; кожна зміна протоколюється зі старим і новим значенням.",
        "Блокування: «Заблокувати до» блокує всі проведення до певної дати. Після цього можливе лише сторно.",
        "Видалення неможливе. Виправлення — через сторно (зустрічне проведення з від'ємною сумою та посиланням на оригінал).",
      ]],
      ["3. Вихідні рахунки", [
        "Рахунки спочатку створюються як чернетки (можна змінювати, без номера).",
        "Під час виставлення перевіряються обов'язкові реквізити за § 14 UStG і присвоюється послідовний номер без пропусків для кожної компанії та фінансового року. Присвоєння відбувається в заблокованій транзакції бази даних; номер ніколи не повторюється.",
        "Дані продавця та клієнта фіксуються на момент виставлення (знімок). Від вмісту обчислюється і зберігається хеш SHA-256.",
        "Виставлені рахунки не можна ні змінити, ні видалити. Виправлення лише через рахунок-сторно з власним номером і посиланням на оригінал.",
        "Надходження оплат вносяться з датою і автоматично створюють проведення доходу (касовий принцип).",
        "Можливий експорт у форматі XRechnung (UBL, EN 16931).",
      ]],
      ["4. Журнал змін", null, "Усі створення, зміни, сторнування, експорти та зміни прав зберігаються в журналі лише для дописування (час, користувач, об'єкт, дія, зміни). Кожен запис містить хеш попереднього (хеш-ланцюжок). Цілісність ланцюжка можна перевірити в налаштуваннях."],
      ["5. Звіти", null, "EÜR за датою оплати, попередній перегляд декларації з ПДВ (за нарахуванням або за оплатою), журнал. Для форм, що складають баланс (OHG, KG, GmbH, UG), звіти слугують лише попереднім обліком; річну звітність складає податковий консультант. До ELSTER нічого не передається."],
      ["6. Резервне копіювання та зберігання", null, "Доповнити організаційно: частота резервного копіювання бази даних і файлів оператором, власні регулярні експорти підприємця. Строки зберігання: бухгалтерські документи 8 років, ділове листування 6 років, книги та звітність 10 років (§ 147 AO)."],
    ],
    exportTitle: "7. Експорт даних для податкової перевірки",
    exportFormat: "Формат: CSV, UTF-8 з BOM, роздільник крапка з комою, текст у лапках, десятковий роздільник крапка, дата РРРР-ММ-ДД.",
    column: "Стовпець", meaning: "Значення", columnsNote: "Опис стовпців німецькою, оскільки експорт призначений для німецької податкової перевірки.",
    datev: "Додатково: пакет проведень DATEV (EXTF, скорочений набір стовпців, запропоновані рахунки SKR03/SKR04) — перед імпортом має перевірити податковий консультант.",
    orgTitle: "8. Організаційна частина (заповнює підприємство)",
    org: ["Відповідальні за внесення та перевірку документів", "Робота з паперовими документами (замінне сканування так/ні, порядок)", "Момент блокування (наприклад, щомісяця разом із декларацією)", "Власне резервне копіювання (частота, місце зберігання)"],
  },
  ru: {
    title: "Документация процедур – шаблон",
    intro: "Эта страница описывает, как работает TaxManager (техническая часть). Дополните организационную часть для своего предприятия (кто и когда вносит какие документы, как сканируются бумажные документы, кто проверяет) и храните документацию.",
    s: [
      ["1. Общее описание", [
        "Программа: TaxManager (веб-приложение), данные хранятся в базе MySQL на сервере оператора, файлы документов — в файловой системе сервера.",
        "Многоклиентский режим: каждая компания — отдельный клиент. Все данные принадлежат одной компании; доступ есть только у её участников.",
        "Роли: владелец (всё, включая данные компании и участников), бухгалтер (вносить и изменять), налоговый консультант (читать и экспортировать), наблюдатель (только чтение).",
        "Вход: через аккаунт Google (адрес e-mail = идентификатор пользователя).",
      ]],
      ["2. Внесение документов (доходы и расходы)", [
        "Каждая проводка получает последовательный внутренний ID, дату документа, необязательную дату оплаты, сумму (брутто/нетто), ставку налога и категорию.",
        "Файлы документов (JPEG, PNG, PDF, электронный счёт XML) проверяются при загрузке (сигнатура файла, макс. 5 МБ); изображения перекодируются, метаданные удаляются. Для каждого файла сохраняется хеш SHA-256.",
        "Суммы хранятся как целые числа в наименьшей денежной единице (без ошибок округления).",
        "Незаблокированные проводки можно исправить; каждое изменение протоколируется со старым и новым значением.",
        "Блокировка: «Заблокировать до» блокирует все проводки до определённой даты. После этого возможно только сторно.",
        "Удаление невозможно. Исправления — через сторно (встречная проводка с отрицательной суммой и ссылкой на оригинал).",
      ]],
      ["3. Исходящие счета", [
        "Счета сначала создаются как черновики (можно изменять, без номера).",
        "При выставлении проверяются обязательные реквизиты по § 14 UStG и присваивается последовательный номер без пропусков для каждой компании и финансового года. Присвоение происходит в заблокированной транзакции базы данных; номер никогда не повторяется.",
        "Данные продавца и клиента фиксируются на момент выставления (снимок). От содержимого вычисляется и сохраняется хеш SHA-256.",
        "Выставленные счета нельзя ни изменить, ни удалить. Исправление только через счёт-сторно с собственным номером и ссылкой на оригинал.",
        "Поступления оплат вносятся с датой и автоматически создают проводку дохода (кассовый принцип).",
        "Возможен экспорт в формате XRechnung (UBL, EN 16931).",
      ]],
      ["4. Журнал изменений", null, "Все создания, изменения, сторнирования, экспорты и изменения прав сохраняются в журнале только для дописывания (время, пользователь, объект, действие, изменения). Каждая запись содержит хеш предыдущей (хеш-цепочка). Целостность цепочки можно проверить в настройках."],
      ["5. Отчёты", null, "EÜR по дате оплаты, предварительный просмотр декларации по НДС (по начислению или по оплате), журнал. Для форм, составляющих баланс (OHG, KG, GmbH, UG), отчёты служат лишь предварительному учёту; годовую отчётность составляет налоговый консультант. В ELSTER ничего не передаётся."],
      ["6. Резервное копирование и хранение", null, "Дополнить организационно: частота резервного копирования базы данных и файлов оператором, собственные регулярные экспорты предпринимателя. Сроки хранения: бухгалтерские документы 8 лет, деловая переписка 6 лет, книги и отчётность 10 лет (§ 147 AO)."],
    ],
    exportTitle: "7. Экспорт данных для налоговой проверки",
    exportFormat: "Формат: CSV, UTF-8 с BOM, разделитель точка с запятой, текст в кавычках, десятичный разделитель точка, дата ГГГГ-ММ-ДД.",
    column: "Столбец", meaning: "Значение", columnsNote: "Описание столбцов на немецком, так как экспорт предназначен для немецкой налоговой проверки.",
    datev: "Дополнительно: пакет проводок DATEV (EXTF, сокращённый набор столбцов, предлагаемые счета SKR03/SKR04) — перед импортом должен проверить налоговый консультант.",
    orgTitle: "8. Организационная часть (заполняет предприятие)",
    org: ["Ответственные за внесение и проверку документов", "Работа с бумажными документами (заменяющее сканирование да/нет, порядок)", "Момент блокировки (например, ежемесячно вместе с декларацией)", "Собственное резервное копирование (частота, место хранения)"],
  },
};

export function procedureText(lang) {
  return L[lang] || L.de;
}

export function procedureDoc(lang) {
  const t = procedureText(lang);
  return {
    title: t.title,
    intro: t.intro,
    sections: t.s.map(([h, ul, p]) => (ul ? { h, ul } : { h, p: [p] })),
  };
}

export const procedureOrg = (lang) => procedureText(lang).org.map((x) => `${x}: ${blank}`);
