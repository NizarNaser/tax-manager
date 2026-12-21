import { legalConfig } from "../../lib/legal";
import ContactForm from "../../components/ContactForm";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Kontakt",
  description: "Kontakt zu TaxManager: Nachricht über das Formular oder per WhatsApp.",
};

export default function ContactPage() {
  const { values: v } = legalConfig();
  const whatsapp = (process.env.OPERATOR_WHATSAPP || v.OPERATOR_PHONE || "").replace(/\D/g, "");
  return <ContactForm email={v.OPERATOR_EMAIL} phone={v.OPERATOR_PHONE} whatsapp={whatsapp} />;
}
