"use client";

import Link from "next/link";
import { useLanguage } from "./LanguageContext";

export default function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="py-6 text-center text-slate-500 text-sm border-t border-white/5 bg-black/20 backdrop-blur-sm space-y-3 print:hidden">
      <p className="px-4 text-xs text-slate-400 max-w-3xl mx-auto" lang="de">
        Keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer.
        {t("disclaimer") !== "Keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer." && (
          <span className="block mt-1" lang="">{t("disclaimer")}</span>
        )}
      </p>
      <div className="flex items-center justify-center gap-4 flex-wrap px-4">
        <Link href="/contact" className="hover:text-slate-300">{t("contact")}</Link>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-slate-300">{t("privacy")}</Link>
        <span aria-hidden="true">·</span>
        <Link href="/terms" className="hover:text-slate-300">{t("terms")}</Link>
        <span aria-hidden="true">·</span>
        <Link href="/imprint" className="hover:text-slate-300">{t("imprint")}</Link>
        <span aria-hidden="true">·</span>
        <Link href="/verfahrensdokumentation" className="hover:text-slate-300">{t("procedure_doc")}</Link>
      </div>
      <p>&copy; {new Date().getFullYear()} TaxManager</p>
    </footer>
  );
}
