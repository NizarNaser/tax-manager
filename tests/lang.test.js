import { describe, it, expect } from "vitest";
import { resolveLang, langFromAcceptLanguage, langFromNavigator, dirFor } from "../lib/lang";
import { imprintDoc } from "../lib/legal-content/imprint";
import { privacyDoc } from "../lib/legal-content/privacy";
import { termsDoc } from "../lib/legal-content/terms";
import { procedureDoc } from "../lib/legal-content/procedure";
import { SUPPORTED_LANGS } from "../lib/lang";

describe("language detection", () => {
  it("uses the browser language when nothing was chosen", () => {
    expect(langFromAcceptLanguage("ar-SY,ar;q=0.9,en;q=0.8")).toBe("ar");
    expect(langFromAcceptLanguage("es-ES,es;q=0.9,fr;q=0.7,de;q=0.5")).toBe("fr");
    expect(langFromAcceptLanguage("de;q=0.4,ru;q=0.9")).toBe("ru");
    expect(langFromAcceptLanguage("uk-UA")).toBe("uk");
  });
  it("an explicit choice (cookie) wins; unsupported languages fall back to English", () => {
    expect(resolveLang({ cookie: "de", acceptLanguage: "ar" })).toBe("de");
    expect(resolveLang({ cookie: "xx", acceptLanguage: "fr-CA" })).toBe("fr");
    expect(resolveLang({ cookie: undefined, acceptLanguage: "es,it;q=0.5" })).toBe("en");
    expect(resolveLang({})).toBe("en");
  });
  it("reads navigator.languages on the client", () => {
    expect(langFromNavigator({ languages: ["es-MX", "ru-RU"] })).toBe("ru");
    expect(langFromNavigator({ language: "ar-EG" })).toBe("ar");
    expect(langFromNavigator({ languages: ["zh"] })).toBe(null);
  });
  it("Arabic is right-to-left", () => {
    expect(dirFor("ar")).toBe("rtl");
    expect(dirFor("de")).toBe("ltr");
  });
});

describe("legal pages exist in all languages", () => {
  const v = { OPERATOR_NAME: "Max", OPERATOR_EMAIL: "m@x.de", OPERATOR_STREET: "Weg 1", OPERATOR_ZIP_CITY: "1 Stadt", OPERATOR_CONTENT_RESPONSIBLE: "Max", HOSTING_PROVIDER: "Host", PRIVACY_UPDATED: "1.1.2027" };
  for (const lang of SUPPORTED_LANGS) {
    it(lang, () => {
      const docs = [imprintDoc(lang, v, () => null), privacyDoc(lang, v), termsDoc(lang, v), procedureDoc(lang)];
      const de = [imprintDoc("de", v, () => null), privacyDoc("de", v), termsDoc("de", v), procedureDoc("de")];
      docs.forEach((d, i) => {
        expect(d.title).toBeTruthy();
        expect(d.sections.length).toBe(de[i].sections.length);
        for (const s of d.sections) expect(s.h).toBeTruthy();
        if (lang !== "de") expect(d.title).not.toBe(de[i].title);
      });
      expect(JSON.stringify(privacyDoc(lang, v))).toContain("m@x.de");
    });
  }
});
