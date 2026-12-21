"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { api } from "../lib/client";

const CompanyContext = createContext(null);
const PUBLIC = ["/", "/imprint", "/privacy", "/terms"];

export function CompanyProvider({ children }) {
  const { status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [me, setMe] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (status !== "authenticated") { setLoading(false); return; }
    try {
      const m = await api("/api/me");
      setMe(m);
      if (m.companies.length) setCompany(await api("/api/company"));
      else setCompany(null);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { refresh(); }, [refresh]);

  // Users without a company (or with a migrated company to review) go to onboarding.
  useEffect(() => {
    if (loading || status !== "authenticated" || !me) return;
    const isPublic = PUBLIC.includes(pathname) || pathname.startsWith("/print");
    if (!me.companies.length && pathname !== "/onboarding" && !isPublic) router.replace("/onboarding");
  }, [loading, status, me, pathname, router]);

  const selectCompany = async (id) => {
    await api("/api/companies/select", { method: "POST", body: { companyId: id } });
    await refresh();
    router.refresh();
  };

  return (
    <CompanyContext.Provider value={{ me, company, loading, refresh, selectCompany }}>
      {children}
    </CompanyContext.Provider>
  );
}

export const useCompany = () => useContext(CompanyContext);
