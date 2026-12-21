import { legalConfig } from "../../lib/legal";
import LegalIncomplete from "../../components/LegalIncomplete";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  const { complete } = legalConfig();
  return { title: "Datenschutzerklärung", description: "Datenschutzerklärung von TaxManager", robots: complete ? undefined : { index: false } };
}

export default function PrivacyPage() {
  const { values: v, missing } = legalConfig();
  const logDays = v.LOG_RETENTION_DAYS || "14";
  return (
    <div lang="de" className="max-w-3xl mx-auto glass rounded-[2rem] border border-white/5 p-8 sm:p-12 space-y-8 text-slate-300 leading-relaxed">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Datenschutzerklärung</h1>
        <p className="text-sm text-slate-500">Stand: {v.PRIVACY_UPDATED}</p>
      </div>
      <LegalIncomplete missing={missing} />

      <Section title="1. Verantwortlicher">
        <p>{[v.OPERATOR_NAME + (v.OPERATOR_LEGAL_FORM ? `, ${v.OPERATOR_LEGAL_FORM}` : ""), v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY, v.OPERATOR_COUNTRY].filter(Boolean).join(", ")}<br />
          E-Mail: {v.OPERATOR_EMAIL}{v.OPERATOR_PHONE && ` · Telefon: ${v.OPERATOR_PHONE}`}</p>
      </Section>

      <Section title="2. Welche Daten wir verarbeiten">
        <ul className="list-disc ps-6 space-y-1">
          <li><b>Kontodaten:</b> Name und E-Mail-Adresse aus der Anmeldung mit Google.</li>
          <li><b>Unternehmensdaten:</b> Firmenname, Rechtsform, Anschrift, Steuernummer, USt-IdNr., Registerdaten, Bankverbindung, Logo.</li>
          <li><b>Buchhaltungsdaten:</b> Rechnungen, Kunden (inkl. Name, Anschrift, E-Mail, USt-IdNr.), Einnahmen und Ausgaben, hochgeladene Belege.</li>
          <li><b>Änderungsprotokoll:</b> wer wann welche Buchhaltungsdaten angelegt oder geändert hat (gesetzlich gebotene Nachvollziehbarkeit, GoBD).</li>
          <li><b>Server-Logdaten:</b> IP-Adresse, Zeitpunkt, aufgerufene Adresse, Browserkennung.</li>
        </ul>
      </Section>

      <Section title="3. Zwecke und Rechtsgrundlagen">
        <ul className="list-disc ps-6 space-y-1">
          <li>Bereitstellung des Dienstes (Anmeldung, Speicherung und Auswertung Ihrer Buchhaltung): Art. 6 Abs. 1 lit. b DSGVO (Vertrag).</li>
          <li>Aufbewahrung von Buchungsbelegen und Protokollen: Art. 6 Abs. 1 lit. c DSGVO i. V. m. § 147 AO, § 257 HGB.</li>
          <li>Sicherheit und Missbrauchsabwehr (Server-Logs, Ratenbegrenzung): Art. 6 Abs. 1 lit. f DSGVO.</li>
        </ul>
      </Section>

      <Section title="4. Hosting">
        <p>Die Anwendung und die Datenbank werden betrieben bei: {v.HOSTING_PROVIDER}. {v.HOSTING_LOCATION && <>Serverstandort: {v.HOSTING_LOCATION}.</>}
          Mit dem Hosting-Anbieter besteht ein Vertrag zur Auftragsverarbeitung (Art. 28 DSGVO).</p>
      </Section>

      <Section title="5. Anmeldung mit Google">
        <p>Für die Anmeldung nutzen wir Google Sign-In (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland).
          Beim Klick auf „Mit Google anmelden“ werden Sie zu Google weitergeleitet; Google übermittelt uns danach Ihren Namen und Ihre E-Mail-Adresse.
          Eine Übermittlung in die USA ist möglich; Google ist unter dem EU-U.S. Data Privacy Framework zertifiziert (Art. 45 DSGVO).
          Ohne Klick auf die Anmeldung findet keine Verbindung zu Google statt.</p>
      </Section>

      <Section title="6. Keine Drittanbieter beim Seitenaufruf, Cookies">
        <p>Schriftarten und alle Inhalte werden von unserem eigenen Server geladen. Es gibt keine Analyse-, Tracking- oder Werbedienste.
          Wir setzen ausschließlich technisch notwendige Cookies (§ 25 Abs. 2 Nr. 2 TDDDG): das Sitzungs-Cookie der Anmeldung, ein CSRF-Schutz-Cookie
          und ein Cookie mit der zuletzt gewählten Firma. Die gewählte Sprache wird lokal in Ihrem Browser gespeichert. Ein Cookie-Banner ist daher nicht erforderlich.</p>
      </Section>

      <Section title="7. Kontaktformular und WhatsApp">
        <p>Wenn Sie uns über das Kontaktformular schreiben, verarbeiten wir Name, E-Mail-Adresse, Betreff und Nachricht, um Ihre Anfrage zu beantworten
          (Art. 6 Abs. 1 lit. a und lit. b DSGVO). Ihre IP-Adresse wird dabei nicht gespeichert. Die Nachricht wird in unserer Datenbank gespeichert und
          per E-Mail an uns weitergeleitet{v.MAIL_PROVIDER ? <> (E-Mail-Versand über {v.MAIL_PROVIDER})</> : null}. Sie können Ihre Einwilligung jederzeit
          per E-Mail widerrufen. Nachrichten werden nach 12 Monaten automatisch gelöscht.</p>
        <p>Der WhatsApp-Button ist ein einfacher Link. Erst wenn Sie ihn anklicken, werden Sie zu WhatsApp (WhatsApp Ireland Ltd., Meta) weitergeleitet;
          dort gelten die Datenschutzbestimmungen von WhatsApp. Beim bloßen Aufruf unserer Seite werden keine Daten an WhatsApp übertragen.</p>
      </Section>

      <Section title="8. Speicherdauer">
        <ul className="list-disc ps-6 space-y-1">
          <li>Kontodaten: bis zur Löschung Ihres Kontos.</li>
          <li>Buchungsbelege, Rechnungen und Buchungen: 8 Jahre; Handels- und Geschäftsbriefe: 6 Jahre; Bücher und Abschlüsse: 10 Jahre (§ 147 AO).
            Die Frist beginnt mit dem Schluss des Kalenderjahres der Entstehung.</li>
          <li>Änderungsprotokoll: so lange wie die zugehörigen Buchhaltungsdaten.</li>
          <li>Nachrichten aus dem Kontaktformular: 12 Monate.</li>
          <li>Server-Logs: {logDays} Tage.</li>
        </ul>
      </Section>

      <Section title="9. Ihre Rechte">
        <p>Sie haben das Recht auf Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung (Art. 18), Datenübertragbarkeit (Art. 20)
          und Widerspruch (Art. 21 DSGVO) sowie das Recht auf Beschwerde bei einer Datenschutz-Aufsichtsbehörde (Art. 77 DSGVO).</p>
        <p>In den Einstellungen können Sie Ihre Daten jederzeit selbst <b>exportieren</b> („Meine Daten exportieren“, JSON) und Ihr <b>Konto löschen</b>.
          Bei der Löschung werden Ihre Profildaten anonymisiert. Buchhaltungsdaten, die einer gesetzlichen Aufbewahrungspflicht unterliegen, werden bis zum
          Ablauf der Frist gesperrt aufbewahrt (Art. 17 Abs. 3 lit. b DSGVO) und danach gelöscht. Bitte exportieren Sie Ihre Daten vor der Löschung, da Sie als
          Unternehmer selbst zur Aufbewahrung verpflichtet sind.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return <section className="space-y-2"><h2 className="text-xl font-bold text-white">{title}</h2>{children}</section>;
}
