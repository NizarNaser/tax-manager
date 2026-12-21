"use client";

import { useEffect } from "react";
import { SessionProvider } from "next-auth/react";
import { LanguageProvider } from "./LanguageContext";
import { CompanyProvider } from "./CompanyContext";

export default function Providers({ children, initialLanguage }: { children: React.ReactNode; initialLanguage?: string }) {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.error("Service worker registration failed:", err);
      });
    }
  }, []);

  return (
    <SessionProvider>
      <LanguageProvider initialLanguage={initialLanguage}>
        <CompanyProvider>{children}</CompanyProvider>
      </LanguageProvider>
    </SessionProvider>
  );
}
