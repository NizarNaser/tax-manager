import { legalConfig } from "../../lib/legal";
import { getRequestLang } from "../../lib/serverLang";
import { legalLang } from "../../lib/legal-content/pick";
import { imprintDoc, imprintTitle } from "../../lib/legal-content/imprint";
import LegalDoc from "../../components/LegalDoc";

export const dynamic = "force-dynamic";

export function generateMetadata({ searchParams }) {
  const { complete } = legalConfig();
  const lang = legalLang(getRequestLang(), searchParams);
  return { title: imprintTitle(lang), description: `${imprintTitle(lang)} – TaxManager`, robots: complete ? undefined : { index: false } };
}

export default function ImprintPage({ searchParams }) {
  const { values: v, missing } = legalConfig();
  const lang = legalLang(getRequestLang(), searchParams);
  const emailLink = (label) => (
    <p>{label}: <a className="text-yellow-500" href={`mailto:${v.OPERATOR_EMAIL}`} dir="ltr">{v.OPERATOR_EMAIL}</a></p>
  );
  return <LegalDoc doc={imprintDoc(lang, v, emailLink)} lang={lang} path="/imprint" missing={missing} />;
}
