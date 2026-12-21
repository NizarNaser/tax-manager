"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { dictionary } from "../utils/dictionary";
import { I18N, LANG_INDEX } from "../utils/i18n";

const LanguageContext = createContext();

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState("de");

  useEffect(() => {
    const savedLang = localStorage.getItem("language");
    if (savedLang && dictionary[savedLang]) {
      setLanguage(savedLang);
    }
    
    // Setup dir for arabic
    document.documentElement.dir = (savedLang === 'ar' || language === 'ar') ? 'rtl' : 'ltr';
    document.documentElement.lang = savedLang || language;
  }, [language]);

  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem("language", lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  // New keys live in utils/i18n (one array per key with all six languages);
  // older keys remain in utils/dictionary.js.
  const t = (key) => {
    const i = LANG_INDEX[language] ?? 0;
    return I18N[key]?.[i] || dictionary[language]?.[key] || I18N[key]?.[0] || dictionary.de[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
