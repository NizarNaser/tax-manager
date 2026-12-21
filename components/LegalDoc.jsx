import Link from "next/link";
import LegalIncomplete from "./LegalIncomplete";
import { I18N, LANG_INDEX } from "../utils/i18n";
import { dirFor } from "../lib/lang";

// Renders "**bold**" segments inside plain strings.
function rich(text) {
  return String(text).split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part
  );
}

/**
 * doc: { title, subtitle?, intro?, sections: [{ h, p?: string[], ul?: string[], node? }] }
 * Legal texts are maintained in lib/legal-content/*. Only the German version is binding.
 */
export default function LegalDoc({ doc, lang, path, missing = [], wide = false, children }) {
  const i = LANG_INDEX[lang] ?? 1;
  return (
    <div lang={lang} dir={dirFor(lang)} className={`${wide ? "max-w-4xl" : "max-w-3xl"} mx-auto glass rounded-[2rem] border border-white/5 p-8 sm:p-12 space-y-8 text-slate-300 leading-relaxed`}>
      <div>
        <h1 className="text-3xl font-bold text-white mb-2">{doc.title}</h1>
        {doc.subtitle && <p className="text-sm text-slate-500">{doc.subtitle}</p>}
        {doc.intro && <p className="text-sm text-slate-400 mt-2">{rich(doc.intro)}</p>}
      </div>
      {lang !== "de" && (
        <p className="rounded-2xl border border-blue-500/20 bg-blue-500/5 p-4 text-sm text-blue-200">
          {I18N.binding_german[i]}{" "}
          <Link href={`${path}?orig=de`} className="underline" hrefLang="de">{I18N.show_german[i]}</Link>
        </p>
      )}
      <LegalIncomplete missing={missing} />
      {doc.sections.map((s, n) => (
        <section key={n} className="space-y-2">
          <h2 className="text-xl font-bold text-white">{s.h}</h2>
          {(s.p || []).map((p, k) => <p key={k}>{rich(p)}</p>)}
          {s.ul && <ul className="list-disc ps-6 space-y-1">{s.ul.map((li, k) => <li key={k}>{rich(li)}</li>)}</ul>}
          {s.node}
        </section>
      ))}
      {children}
    </div>
  );
}
