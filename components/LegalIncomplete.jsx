import { LEGAL_FIELDS } from "../lib/legal";

export default function LegalIncomplete({ missing }) {
  if (!missing.length) return null;
  return (
    <div role="alert" className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
      <p className="font-bold">Diese Seite ist unvollständig und darf so nicht veröffentlicht werden.</p>
      <p className="mt-1">Der Betreiber muss folgende Angaben in der Server-Konfiguration (.env) ergänzen:</p>
      <ul className="list-disc ps-5 mt-2">{missing.map((k) => <li key={k}>{LEGAL_FIELDS[k].label} (<code>{k}</code>)</li>)}</ul>
    </div>
  );
}
