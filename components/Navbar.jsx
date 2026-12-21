"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useLanguage } from "./LanguageContext";
import { useCompany } from "./CompanyContext";

const LANGS = [
  ["de", "DE"], ["en", "EN"], ["ar", "AR"], ["fr", "FR"], ["uk", "UK"], ["ru", "RU"],
];

const LINKS = [
  ["/dashboard", "dashboard"],
  ["/invoices", "invoices"],
  ["/bookings", "bookings"],
  ["/customers", "customers"],
  ["/reports", "reports"],
  ["/settings", "settings"],
];

export default function Navbar() {
  const { data: session } = useSession();
  const { me, company, selectCompany } = useCompany() || {};
  const [open, setOpen] = useState(false);
  const { t, language, changeLanguage } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const isRTL = language === "ar";

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  if (!session || pathname.startsWith("/print")) return null;
  // modules depend on the legal form / tax mode (rules registry: features)
  const ownerMode = company?.profile?.features?.owner_accounts;
  const f = company?.profile?.features || {};
  const links = LINKS.flatMap((l) => {
    if (l[0] === "/bookings" && ownerMode) return [l, ["/owner", `nav_owner_${ownerMode}`]];
    if (l[0] === "/customers" && f.supplier_invoices) return [l, ["/suppliers", "suppliers"]];
    return [l];
  });

  const onCompanyChange = async (value) => {
    if (value === "new") { router.push("/onboarding?new=1"); return; }
    await selectCompany(Number(value));
  };

  const CompanySwitcher = ({ id }) =>
    me?.companies?.length ? (
      <select
        id={id}
        aria-label={t("company")}
        value={company?.id || ""}
        onChange={(e) => onCompanyChange(e.target.value)}
        className="max-w-[220px] truncate bg-white/5 border border-white/10 text-white text-sm rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-yellow-500/50"
      >
        {me.companies.filter((c) => !c.archived || c.id === company?.id).map((c) => (
          <option key={c.id} value={c.id} className="bg-[#05070A]">
            {c.isTest ? "[TEST] " : ""}{c.name || `#${c.id}`} · {t(`role_${c.role}`)}{c.archived ? ` · ${t("archived")}` : ""}
          </option>
        ))}
        <option value="new" className="bg-[#05070A]">+ {t("new_company")}</option>
      </select>
    ) : null;

  const LangSelect = ({ id }) => (
    <select
      id={id}
      aria-label={t("language")}
      value={language}
      onChange={(e) => changeLanguage(e.target.value)}
      className="bg-white/5 border border-white/10 text-white text-sm rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-yellow-500/50"
    >
      {LANGS.map(([v, l]) => <option key={v} value={v} className="bg-[#05070A]">{l}</option>)}
    </select>
  );

  return (
    <>
      <nav className="bg-[#05070A]/90 backdrop-blur-xl border-b border-white/5 fixed top-0 left-0 right-0 z-50 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 gap-4">
            <Link href="/dashboard" className="flex items-center gap-3 shrink-0">
              <span className="w-9 h-9 bg-gradient-to-br from-[#F2B824] to-[#B48A1B] rounded-xl flex items-center justify-center text-black font-bold">T</span>
              <span className="text-xl font-bold text-white hidden sm:inline">TaxManager</span>
            </Link>

            <div className="hidden lg:flex gap-6 items-center">
              {links.map(([href, key]) => (
                <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined}
                  className={`text-sm font-bold transition-colors ${pathname.startsWith(href) ? "text-yellow-500" : "text-slate-400 hover:text-white"}`}>
                  {t(key)}
                </Link>
              ))}
            </div>

            <div className="hidden lg:flex items-center gap-3">
              <CompanySwitcher id="company-switcher" />
              <LangSelect id="lang-select" />
              <button onClick={() => signOut({ callbackUrl: "/" })} className="text-red-400 hover:text-red-300 text-sm font-bold px-3 py-2">
                {t("logout")}
              </button>
            </div>

            <button
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? t("close_menu") : t("open_menu")}
              className="lg:hidden text-slate-300 hover:text-white p-2"
            >
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                {open ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /> : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
              </svg>
            </button>
          </div>
        </div>
      </nav>

      <div
        id="mobile-menu"
        className={`lg:hidden fixed top-16 ${isRTL ? "right-0" : "left-0"} h-[calc(100dvh-64px)] w-full bg-[#05070A] overflow-y-auto transform transition-transform duration-300 z-40 ${open ? "translate-x-0" : isRTL ? "translate-x-full pointer-events-none" : "-translate-x-full pointer-events-none"}`}
        {...(!open && { inert: "" })}
      >
        <div className="p-6 flex flex-col gap-2">
          {links.map(([href, key]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="block px-4 py-3 text-slate-200 hover:bg-white/5 rounded-xl font-bold text-lg">
              {t(key)}
            </Link>
          ))}
          <div className="h-px bg-white/5 my-4" />
          <div className="flex flex-col gap-3 px-4">
            <CompanySwitcher id="company-switcher-mobile" />
            <LangSelect id="lang-select-mobile" />
            <p className="text-sm text-slate-500">{session.user.email}</p>
            <button onClick={() => signOut({ callbackUrl: "/" })} className="w-full bg-red-500/10 text-red-400 py-3 rounded-xl font-bold border border-red-500/20">
              {t("logout")}
            </button>
          </div>
        </div>
      </div>
      <div className="h-16 print:hidden" aria-hidden="true" />
      {company?.isTest && (
        <div role="note" className="bg-purple-500/20 border-b border-purple-500/40 px-4 py-2 text-center text-sm font-bold text-purple-100 print:hidden">
          {t("test_company_banner")}
        </div>
      )}
      {company?.archived && (
        <div role="note" className="bg-slate-500/20 border-b border-slate-500/40 px-4 py-2 text-center text-sm text-slate-200 print:hidden">
          {t("archived_company_banner")}
        </div>
      )}
    </>
  );
}
