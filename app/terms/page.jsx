import { legalConfig } from "../../lib/legal";
import LegalIncomplete from "../../components/LegalIncomplete";

export const dynamic = "force-dynamic";
export const metadata = { title: "Nutzungsbedingungen", description: "Nutzungsbedingungen von TaxManager" };

export default function TermsPage() {
  const { values: v, missing } = legalConfig();
  return (
    <div lang="de" className="max-w-3xl mx-auto glass rounded-[2rem] border border-white/5 p-8 sm:p-12 space-y-8 text-slate-300 leading-relaxed">
      <h1 className="text-3xl font-bold text-white">Nutzungsbedingungen</h1>
      <LegalIncomplete missing={missing} />
      <Section title="1. Anbieter">
        <p>Anbieter von TaxManager ist {[v.OPERATOR_NAME, v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY].filter(Boolean).join(", ")} (siehe Impressum).</p>
      </Section>
      <Section title="2. Leistung: Hilfsmittel zur Buchführung, keine Steuerberatung">
        <p>TaxManager ist ein Hilfsmittel zur Erstellung von Rechnungen, zur Erfassung von Einnahmen und Ausgaben und zur Vorbereitung von Auswertungen
          (z. B. Einnahmenüberschussrechnung, Umsatzsteuer-Voranmeldung als Vorschau). TaxManager erbringt <b>keine Steuerberatung</b> und keine
          Rechtsberatung. Angezeigte Zahlen und Schätzungen ersetzen nicht die Prüfung durch eine Steuerberaterin oder einen Steuerberater.
          Es werden keine Daten an ELSTER oder Finanzbehörden übermittelt.</p>
        <p>Die Verantwortung für eine ordnungsgemäße und vollständige Buchführung, die Einhaltung von Aufbewahrungsfristen und die Richtigkeit von
          Steuererklärungen liegt beim Unternehmer.</p>
      </Section>
      <Section title="3. Keine GoBD-Zertifizierung">
        <p>TaxManager ist nach den Grundsätzen der GoBD gestaltet (Unveränderbarkeit ausgestellter Rechnungen, Storno statt Löschung, Änderungsprotokoll,
          Export für die Betriebsprüfung). Die Software ist jedoch <b>nicht zertifiziert</b>. Die GoBD-Konformität hängt auch von Ihrer eigenen
          Verfahrensdokumentation und Ihren internen Abläufen ab.</p>
      </Section>
      <Section title="4. Unterstützte Länder und Rechtsformen">
        <p>Vollständige Regeln (Rechnungspflichtangaben, Umsatzsteuer, Auswertungen) gibt es derzeit nur für Unternehmen in Deutschland. Für eingetragene
          Vereine werden keine Steuerwerte berechnet. Unternehmen in anderen Ländern können TaxManager im freien Buchführungsmodus nutzen; dabei werden
          keine landesspezifischen Steuer- oder Rechnungsregeln geprüft.</p>
      </Section>
      <Section title="5. Ihre Daten">
        <p>Sie können Ihre Daten jederzeit exportieren (CSV, DATEV-Format, JSON). Bitte sichern Sie Ihre Daten regelmäßig selbst. Einzelheiten zum
          Datenschutz finden Sie in der Datenschutzerklärung.</p>
      </Section>
      <Section title="6. Verfügbarkeit und Haftung">
        <p>Wir bemühen uns um eine hohe Verfügbarkeit, schulden aber keine ununterbrochene Erreichbarkeit. Wir haften unbeschränkt bei Vorsatz, grober
          Fahrlässigkeit sowie bei Verletzung von Leben, Körper oder Gesundheit. Bei leichter Fahrlässigkeit haften wir nur für die Verletzung wesentlicher
          Vertragspflichten und begrenzt auf den vorhersehbaren, vertragstypischen Schaden. Die Haftung nach dem Produkthaftungsgesetz bleibt unberührt.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return <section className="space-y-2"><h2 className="text-xl font-bold text-white">{title}</h2>{children}</section>;
}
