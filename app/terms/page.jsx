import { legalConfig } from "../../lib/legal";
import { getRequestLang } from "../../lib/serverLang";
import { legalLang } from "../../lib/legal-content/pick";
import { termsDoc, termsTitle } from "../../lib/legal-content/terms";
import LegalDoc from "../../components/LegalDoc";

export const dynamic = "force-dynamic";

export function generateMetadata({ searchParams }) {
  const lang = legalLang(getRequestLang(), searchParams);
  return { title: termsTitle(lang), description: `${termsTitle(lang)} – TaxManager` };
}

export default function TermsPage({ searchParams }) {
  const { values: v, missing } = legalConfig();
  const lang = legalLang(getRequestLang(), searchParams);
  return <LegalDoc doc={termsDoc(lang, v)} lang={lang} path="/terms" missing={missing} />;
}
