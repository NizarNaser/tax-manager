"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { dictionary } from "../utils/dictionary";
import { I18N, LANG_INDEX } from "../utils/i18n";
import { normalizeLang, langFromNavigator, dirFor, LANG_COOKIE } from "../lib/lang";

const LanguageContext = createContext();

function writeCookie(lang) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

function applyToDocument(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = dirFor(lang);
}

/**
 * initialLanguage comes from the server (cookie or the browser's Accept-Language),
 * so the first render is already in the user's language.
 */
export const LanguageProvider = ({ children, initialLanguage = "en" }) => {
  const router = useRouter();
  const [language, setLanguage] = useState(normalizeLang(initialLanguage) || "en");

  useEffect(() => {
    const hasCookie = document.cookie.split("; ").some((c) => c.startsWith(`${LANG_COOKIE}=`));
    // An explicit earlier choice (older versions kept it in localStorage) wins;
    // otherwise use the device language.
    const chosen = normalizeLang(localStorage.getItem("language")) || (!hasCookie && langFromNavigator(navigator)) || null;
    if (chosen && chosen !== language) {
      setLanguage(chosen);
      writeCookie(chosen);
      applyToDocument(chosen);
      router.refresh(); // re-render server pages (legal pages) in that language
    } else {
      if (!hasCookie) writeCookie(language);
      applyToDocument(language);
    }
    // run once on mount
  }, []);

  const changeLanguage = useCallback((lang) => {
    const l = normalizeLang(lang) || "en";
    setLanguage(l);
    localStorage.setItem("language", l);
    writeCookie(l);
    applyToDocument(l);
    router.refresh();
  }, [router]);

  // New keys live in utils/i18n (one array per key with all six languages);
  // older keys remain in utils/dictionary.js.
  const t = (key) => {
    const i = LANG_INDEX[language] ?? 0;
    return I18N[key]?.[i] || dictionary[language]?.[key] || I18N[key]?.[1] || dictionary.en?.[key] || dictionary.de[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
