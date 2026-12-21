import { legalConfig } from "../../lib/legal";
import LegalIncomplete from "../../components/LegalIncomplete";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  const { complete } = legalConfig();
  return { title: "Impressum", description: "Impressum von TaxManager", robots: complete ? undefined : { index: false } };
}

export default function ImprintPage() {
  const { values: v, missing } = legalConfig();
  return (
    <div lang="de" className="max-w-3xl mx-auto glass rounded-[2rem] border border-white/5 p-8 sm:p-12 space-y-8 text-slate-300 leading-relaxed">
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">Impressum</h1>
        <p className="text-sm text-slate-500">Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)</p>
      </div>
      <LegalIncomplete missing={missing} />
      <Section title="Diensteanbieter">
        <p>
          {v.OPERATOR_NAME}{v.OPERATOR_LEGAL_FORM && <>, {v.OPERATOR_LEGAL_FORM}</>}
          {[v.OPERATOR_STREET, v.OPERATOR_ZIP_CITY, v.OPERATOR_COUNTRY].filter(Boolean).map((x) => <span key={x}><br />{x}</span>)}
        </p>
      </Section>
      <Section title="Kontakt">
        <p>{v.OPERATOR_PHONE && <>Telefon: {v.OPERATOR_PHONE}<br /></>}E-Mail: <a className="text-yellow-500" href={`mailto:${v.OPERATOR_EMAIL}`}>{v.OPERATOR_EMAIL}</a></p>
      </Section>
      {v.OPERATOR_REPRESENTATIVE && <Section title="Vertreten durch"><p>{v.OPERATOR_REPRESENTATIVE}</p></Section>}
      {v.OPERATOR_REGISTER && <Section title="Registereintrag"><p>{v.OPERATOR_REGISTER}</p></Section>}
      {v.OPERATOR_VAT_ID && <Section title="Umsatzsteuer-Identifikationsnummer"><p>gemäß § 27a Umsatzsteuergesetz: {v.OPERATOR_VAT_ID}</p></Section>}
      <Section title="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV"><p>{v.OPERATOR_CONTENT_RESPONSIBLE}</p></Section>
      <Section title="Verbraucherstreitbeilegung">
        <p>Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
      </Section>
      <Section title="Hinweis">
        <p>TaxManager ist ein Hilfsmittel zur Buchführung und keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer.</p>
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return <section className="space-y-2"><h2 className="text-xl font-bold text-white">{title}</h2>{children}</section>;
}
