"use client";

import { useLanguage } from "./LanguageContext";

export const inputCls =
  "w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:ring-2 focus:ring-yellow-500 outline-none transition-all placeholder-slate-600 disabled:opacity-50";
export const labelCls = "block text-sm font-bold text-slate-300 mb-1.5";

export function Card({ children, className = "" }) {
  return <div className={`glass rounded-3xl border border-white/5 p-6 md:p-8 ${className}`}>{children}</div>;
}

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-3xl md:text-4xl font-black text-white tracking-tight">{title}</h1>
        {subtitle && <p className="text-slate-400 mt-2">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, children, hint, required, className = "" }) {
  return (
    <div className={className}>
      {label && (
        <label htmlFor={htmlFor} className={labelCls}>
          {label} {required && <span className="text-yellow-500" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
    </div>
  );
}

export function Button({ children, variant = "primary", className = "", ...props }) {
  const styles = {
    primary: "bg-[#F2B824] hover:bg-yellow-500 text-black",
    secondary: "bg-white/5 hover:bg-white/10 text-white border border-white/10",
    danger: "bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/20",
    success: "bg-green-500/10 hover:bg-green-500 text-green-400 hover:text-black border border-green-500/20",
  };
  return (
    <button
      type="button"
      {...props}
      className={`px-5 py-2.5 rounded-xl font-bold text-sm transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

export function Badge({ children, color = "slate" }) {
  const c = {
    slate: "bg-white/5 text-slate-300 border-white/10",
    green: "bg-green-500/10 text-green-400 border-green-500/20",
    red: "bg-red-500/10 text-red-400 border-red-500/20",
    yellow: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  }[color];
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border ${c}`}>{children}</span>;
}

export function Notice({ children, color = "yellow" }) {
  const c = {
    yellow: "border-yellow-500/20 bg-yellow-500/5 text-yellow-200",
    red: "border-red-500/20 bg-red-500/5 text-red-200",
    blue: "border-blue-500/20 bg-blue-500/5 text-blue-200",
    green: "border-green-500/20 bg-green-500/5 text-green-200",
  }[color];
  return <div role="status" className={`rounded-2xl border p-4 text-sm ${c}`}>{children}</div>;
}

/** Translates API error codes and validation details. */
export function ErrorBox({ error }) {
  const { t } = useLanguage();
  if (!error) return null;
  const tr = (code) => {
    const v = t(`err_${code}`);
    return v === `err_${code}` ? code : v;
  };
  const details = Array.isArray(error.details) ? error.details : error.details?.missing ? error.details.missing.map((m) => ({ path: m, message: "missing" })) : [];
  return (
    <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-200 space-y-1">
      <p className="font-bold">{tr(error.code || error.message)}</p>
      {details.length > 0 && (
        <ul className="list-disc ps-5">
          {details.map((d, i) => (
            <li key={i}>
              {d.path ? <span className="font-mono text-red-300">{t(`field_${d.path.split(".").pop()}`) === `field_${d.path.split(".").pop()}` ? d.path : t(`field_${d.path.split(".").pop()}`)}</span> : null}
              {d.message && d.message !== "missing" ? `: ${tr(d.message)}` : d.message === "missing" ? `: ${t("err_missing")}` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EmptyState({ children }) {
  return <div className="text-center p-12 glass rounded-3xl border border-white/5 text-slate-500">{children}</div>;
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16" aria-busy="true">
      <div className="w-10 h-10 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
