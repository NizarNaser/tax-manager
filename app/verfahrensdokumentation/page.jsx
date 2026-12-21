import { GOBD_TABLES } from "../../lib/exports";
import { getRequestLang } from "../../lib/serverLang";
import { legalLang } from "../../lib/legal-content/pick";
import { procedureDoc, procedureText, procedureOrg } from "../../lib/legal-content/procedure";
import LegalDoc from "../../components/LegalDoc";

export const dynamic = "force-dynamic";

export function generateMetadata({ searchParams }) {
  const t = procedureText(legalLang(getRequestLang(), searchParams));
  return { title: t.title, description: t.intro.slice(0, 150) };
}

export default function VerfahrensdokumentationPage({ searchParams }) {
  const lang = legalLang(getRequestLang(), searchParams);
  const t = procedureText(lang);
  const doc = procedureDoc(lang);
  doc.sections.push(
    {
      h: t.exportTitle,
      p: [t.exportFormat, t.columnsNote].filter(Boolean),
      node: (
        <>
          {Object.entries(GOBD_TABLES).map(([key, tbl]) => (
            <div key={key} className="mb-6">
              <h3 className="font-bold text-white">{tbl.title} (<code>{key}</code>)</h3>
              <table className="w-full text-sm mt-2">
                <thead><tr className="text-slate-400"><th className="text-start p-1">{t.column}</th><th className="text-start p-1">{t.meaning}</th></tr></thead>
                <tbody>{tbl.columns.map(([c, d]) => <tr key={c} className="border-t border-white/5"><td className="p-1 font-mono text-yellow-500" dir="ltr">{c}</td><td className="p-1" lang="de">{d}</td></tr>)}</tbody>
              </table>
            </div>
          ))}
          <p>{t.datev}</p>
        </>
      ),
    },
    { h: t.orgTitle, ul: procedureOrg(lang) },
  );
  return <LegalDoc doc={doc} lang={lang} path="/verfahrensdokumentation" wide />;
}
