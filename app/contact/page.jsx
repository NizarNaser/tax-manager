import { legalConfig } from "../../lib/legal";
import ContactForm from "../../components/ContactForm";
import { getRequestLang } from "../../lib/serverLang";
import { I18N, LANG_INDEX } from "../../utils/i18n";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  const i = LANG_INDEX[getRequestLang()] ?? 1;
  return { title: I18N.contact[i], description: I18N.contact_desc[i] };
}

export default function ContactPage() {
  const { values: v } = legalConfig();
  const whatsapp = (process.env.OPERATOR_WHATSAPP || v.OPERATOR_PHONE || "").replace(/\D/g, "");
  return <ContactForm email={v.OPERATOR_EMAIL} phone={v.OPERATOR_PHONE} whatsapp={whatsapp} />;
}
