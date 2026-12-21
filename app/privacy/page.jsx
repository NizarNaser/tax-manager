import { legalConfig } from "../../lib/legal";
import { getRequestLang } from "../../lib/serverLang";
import { legalLang } from "../../lib/legal-content/pick";
import { privacyDoc, privacyTitle } from "../../lib/legal-content/privacy";
import LegalDoc from "../../components/LegalDoc";

export const dynamic = "force-dynamic";

export function generateMetadata({ searchParams }) {
  const { complete } = legalConfig();
  const lang = legalLang(getRequestLang(), searchParams);
  return { title: privacyTitle(lang), description: `${privacyTitle(lang)} – TaxManager`, robots: complete ? undefined : { index: false } };
}

export default function PrivacyPage({ searchParams }) {
  const { values: v, missing } = legalConfig();
  const lang = legalLang(getRequestLang(), searchParams);
  return <LegalDoc doc={privacyDoc(lang, v)} lang={lang} path="/privacy" missing={missing} />;
}
