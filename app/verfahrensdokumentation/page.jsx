import { GOBD_TABLES } from "../../lib/exports";

export const metadata = { title: "Verfahrensdokumentation (Vorlage)", description: "Beschreibung der Arbeitsweise von TaxManager für die Verfahrensdokumentation nach GoBD." };

export default function VerfahrensdokumentationPage() {
  return (
    <div lang="de" className="max-w-4xl mx-auto glass rounded-[2rem] border border-white/5 p-8 sm:p-12 space-y-8 text-slate-300 leading-relaxed">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Verfahrensdokumentation – Vorlage</h1>
        <p className="text-sm text-slate-400">Diese Seite beschreibt, wie TaxManager arbeitet (technischer Teil). Ergänzen Sie den organisatorischen Teil
          (wer erfasst wann welche Belege, wie werden Papierbelege gescannt, wer prüft) für Ihr Unternehmen und bewahren Sie die Dokumentation auf.</p>
      </div>

      <Section title="1. Allgemeine Beschreibung">
        <ul className="list-disc ps-6 space-y-1">
          <li>Software: TaxManager (Webanwendung), Datenhaltung in einer MySQL-Datenbank auf dem Server des Betreibers, Belegdateien im Dateisystem des Servers.</li>
          <li>Mandantenfähigkeit: Jede Firma ist ein eigener Mandant. Alle Daten sind einer Firma zugeordnet; Zugriff nur für Mitglieder dieser Firma.</li>
          <li>Rollen: Inhaber (alles inkl. Firmendaten und Mitglieder), Buchhaltung (erfassen und ändern), Steuerberatung (lesen und exportieren), Leser (nur lesen).</li>
          <li>Anmeldung: über Google-Konto (E-Mail-Adresse = Benutzerkennung).</li>
        </ul>
      </Section>

      <Section title="2. Belegerfassung (Einnahmen und Ausgaben)">
        <ul className="list-disc ps-6 space-y-1">
          <li>Jede Buchung erhält eine fortlaufende interne ID, Belegdatum, optional Zahlungsdatum, Betrag (brutto/netto), Steuersatz und Kategorie.</li>
          <li>Belegdateien (JPEG, PNG, PDF, E-Rechnung XML) werden beim Hochladen geprüft (Dateisignatur, max. 5 MB); Bilder werden neu kodiert, Metadaten entfernt.
            Für jede Datei wird ein SHA-256-Hashwert gespeichert.</li>
          <li>Beträge werden als ganze Zahlen in der kleinsten Währungseinheit gespeichert (keine Rundungsfehler).</li>
          <li>Nicht festgeschriebene Buchungen können korrigiert werden; jede Änderung wird mit altem und neuem Wert protokolliert.</li>
          <li>Festschreibung: Über „Festschreiben bis“ werden alle Buchungen bis zu einem Datum gesperrt. Danach ist nur noch eine Stornobuchung möglich.</li>
          <li>Löschen ist nicht möglich. Korrekturen erfolgen durch Storno (Gegenbuchung mit negativem Betrag und Verweis auf das Original).</li>
        </ul>
      </Section>

      <Section title="3. Ausgangsrechnungen">
        <ul className="list-disc ps-6 space-y-1">
          <li>Rechnungen werden zunächst als Entwurf erstellt (änderbar, ohne Nummer).</li>
          <li>Beim Ausstellen werden die Pflichtangaben nach § 14 UStG geprüft und eine fortlaufende, lückenlose Nummer je Firma und Geschäftsjahr vergeben.
            Die Vergabe erfolgt in einer Datenbanktransaktion mit Sperre; eine Nummer wird nie doppelt vergeben.</li>
          <li>Verkäufer- und Kundendaten werden zum Ausstellungszeitpunkt eingefroren (Snapshot). Über den Inhalt wird ein SHA-256-Hash gebildet und gespeichert.</li>
          <li>Ausgestellte Rechnungen können weder geändert noch gelöscht werden. Korrektur nur über eine Stornorechnung mit eigener Nummer und Verweis auf das Original.</li>
          <li>Zahlungseingänge werden mit Datum erfasst und erzeugen automatisch die Einnahmebuchung (Zuflussprinzip).</li>
          <li>Export als XRechnung (UBL, EN 16931) ist möglich.</li>
        </ul>
      </Section>

      <Section title="4. Änderungsprotokoll">
        <p>Alle Anlagen, Änderungen, Stornierungen, Exporte und Rechteänderungen werden in einem nur fortschreibbaren Protokoll gespeichert
          (Zeitpunkt, Benutzer, Objekt, Aktion, Änderungen). Jeder Eintrag enthält den Hash des vorherigen Eintrags (Hash-Kette). Die Integrität der Kette
          kann in den Einstellungen geprüft werden.</p>
      </Section>

      <Section title="5. Auswertungen">
        <p>EÜR nach Zahlungsdatum, Vorschau der Umsatzsteuer-Voranmeldung (Soll- oder Ist-Versteuerung), Journal. Für bilanzierende Rechtsformen
          (OHG, KG, GmbH, UG) dienen die Auswertungen nur der Vorerfassung; der Abschluss erfolgt durch die Steuerberatung. Es erfolgt keine Übermittlung an ELSTER.</p>
      </Section>

      <Section title="6. Datensicherung und Aufbewahrung">
        <p>Organisatorisch zu ergänzen: Häufigkeit der Datenbank- und Dateisicherung durch den Betreiber, eigene regelmäßige Exporte durch den Unternehmer.
          Aufbewahrungsfristen: Buchungsbelege 8 Jahre, Handels- und Geschäftsbriefe 6 Jahre, Bücher und Abschlüsse 10 Jahre (§ 147 AO).</p>
      </Section>

      <Section title="7. Datenexport für die Betriebsprüfung (Datenträgerüberlassung)">
        <p className="mb-4">Format: CSV, UTF-8 mit BOM, Trennzeichen Semikolon, Textbegrenzer Anführungszeichen, Dezimaltrennzeichen Punkt, Datum JJJJ-MM-TT.</p>
        {Object.entries(GOBD_TABLES).map(([key, tbl]) => (
          <div key={key} className="mb-6">
            <h3 className="font-bold text-white">{tbl.title} (<code>{key}</code>)</h3>
            <table className="w-full text-sm mt-2">
              <thead><tr className="text-slate-400"><th className="text-start p-1">Spalte</th><th className="text-start p-1">Bedeutung</th></tr></thead>
              <tbody>{tbl.columns.map(([c, d]) => <tr key={c} className="border-t border-white/5"><td className="p-1 font-mono text-yellow-500">{c}</td><td className="p-1">{d}</td></tr>)}</tbody>
            </table>
          </div>
        ))}
        <p>Zusätzlich: DATEV-Buchungsstapel (EXTF, reduzierter Spaltensatz, Kontenvorschläge SKR03/SKR04) – vor dem Import durch die Steuerberatung zu prüfen.</p>
      </Section>

      <Section title="8. Organisatorischer Teil (vom Unternehmen auszufüllen)">
        <ul className="list-disc ps-6 space-y-1">
          <li>Verantwortliche Personen für Belegerfassung und Kontrolle: ______________________</li>
          <li>Umgang mit Papierbelegen (ersetzendes Scannen ja/nein, Ablauf): ______________________</li>
          <li>Zeitpunkt der Festschreibung (z. B. monatlich mit der Voranmeldung): ______________________</li>
          <li>Eigene Datensicherung (Häufigkeit, Speicherort): ______________________</li>
        </ul>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return <section className="space-y-2"><h2 className="text-xl font-bold text-white">{title}</h2>{children}</section>;
}
