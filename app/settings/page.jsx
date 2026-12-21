"use client";

import { useCallback, useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import CompanyForm, { companyToForm } from "../../components/CompanyForm";
import CategoriesCard from "../../components/CategoriesCard";
import { Card, PageHeader, Field, inputCls, Button, Badge, ErrorBox, Notice, Spinner } from "../../components/ui";
import { api } from "../../lib/client";
import { fmtDateTime } from "../../lib/format";

const ROLES = ["owner", "bookkeeper", "tax_advisor", "viewer"];

export default function SettingsPage() {
  const { t, language } = useLanguage();
  const { company, me, refresh } = useCompany();
  const [members, setMembers] = useState([]);
  const [invite, setInvite] = useState({ email: "", role: "bookkeeper" });
  const [error, setError] = useState(null);
  const [audit, setAudit] = useState(null);
  const [confirmEmail, setConfirmEmail] = useState("");

  const isOwner = company?.role === "owner";
  const loadMembers = useCallback(() => api("/api/company/members").then(setMembers).catch(setError), []);
  useEffect(() => { if (company) loadMembers(); }, [company, loadMembers]);

  if (!company) return <Spinner />;

  const toggleArchive = async () => {
    const archive = !company.archived;
    if (archive && !confirm(t("confirm_archive_company"))) return;
    setError(null);
    try { await api("/api/company/archive", { method: "POST", body: { archive } }); await refresh(); } catch (e) { setError(e); }
  };

  const saveCompany = async (body) => {
    await api("/api/company", { method: "PUT", body });
    await refresh();
  };
  const uploadLogo = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try { await api("/api/company/logo", { method: "POST", form: fd }); await refresh(); } catch (e) { setError(e); }
  };
  const addMember = async (e) => {
    e.preventDefault();
    setError(null);
    try { await api("/api/company/members", { method: "POST", body: invite }); setInvite({ email: "", role: "bookkeeper" }); await loadMembers(); } catch (err) { setError(err); }
  };
  const removeMember = async (userId) => {
    if (!confirm(t("confirm_remove_member"))) return;
    try { await api("/api/company/members", { method: "DELETE", body: { userId } }); await loadMembers(); } catch (e) { setError(e); }
  };
  const changeRole = async (email, role) => {
    try { await api("/api/company/members", { method: "POST", body: { email, role } }); await loadMembers(); } catch (e) { setError(e); }
  };
  const deleteAccount = async () => {
    if (!confirm(t("confirm_delete_account"))) return;
    try {
      await api("/api/account", { method: "DELETE", body: { confirmEmail } });
      await signOut({ callbackUrl: "/" });
    } catch (e) { setError(e); }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <PageHeader title={t("settings")} subtitle={company.displayName}>
        <Badge color="blue">{t(`role_${company.role}`)}</Badge>
      </PageHeader>

      <Card>
        <h2 className="text-xl font-bold text-white mb-4">{t("company_logo")}</h2>
        <div className="flex items-center gap-6">
          {company.logoUrl && <img src={company.logoUrl} alt={t("company_logo")} className="w-24 h-24 object-contain bg-white rounded-xl" />}
          {isOwner && (
            <label className="cursor-pointer bg-white/5 border border-white/10 hover:border-yellow-500 text-white px-5 py-2.5 rounded-xl font-bold text-sm">
              {company.logoUrl ? t("change_logo") : t("upload_logo")}
              <input type="file" accept="image/png,image/jpeg" className="sr-only" onChange={(e) => uploadLogo(e.target.files[0])} />
            </label>
          )}
          <p className="text-xs text-slate-500">PNG/JPEG, max. 5 MB</p>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-white mb-6">{t("company_data")}</h2>
        {!isOwner && <div className="mb-4"><Notice color="blue">{t("only_owner_can_edit")}</Notice></div>}
        <CompanyForm key={company.id + company.updatedAt} initial={companyToForm(company)} onSubmit={saveCompany} disabled={!isOwner} />
      </Card>

      <CategoriesCard company={company} t={t} isOwner={isOwner && !company.archived} onChanged={refresh} />

      {isOwner && (
        <Card>
          <h2 className="text-xl font-bold text-white mb-2">{company.archived ? t("restore_company") : t("archive_company")}</h2>
          <p className="text-sm text-slate-400 mb-4">{t("archive_company_desc")}</p>
          <Button variant={company.archived ? "success" : "danger"} onClick={toggleArchive}>
            {company.archived ? t("restore_company") : t("archive_company")}
          </Button>
        </Card>
      )}

      <Card>
        <h2 className="text-xl font-bold text-white mb-2">{t("members")}</h2>
        <p className="text-sm text-slate-400 mb-4">{t("members_desc")}</p>
        <ul className="divide-y divide-white/5 mb-6">
          {members.map((mb) => (
            <li key={mb.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-white font-bold">{mb.name || mb.email}</p><p className="text-xs text-slate-500">{mb.email}</p></div>
              <div className="flex items-center gap-2">
                {isOwner ? (
                  <select aria-label={t("role")} className={`${inputCls} !py-2 w-44`} value={mb.role} onChange={(e) => changeRole(mb.email, e.target.value)}>
                    {ROLES.map((r) => <option key={r} value={r} className="bg-[#05070A]">{t(`role_${r}`)}</option>)}
                  </select>
                ) : <Badge>{t(`role_${mb.role}`)}</Badge>}
                {isOwner && mb.userId !== me?.user?.id && <Button variant="danger" className="!px-3 !py-2 text-xs" onClick={() => removeMember(mb.userId)}>{t("remove")}</Button>}
              </div>
            </li>
          ))}
        </ul>
        {isOwner && (
          <form onSubmit={addMember} className="grid md:grid-cols-[1fr_200px_auto] gap-3 items-end">
            <Field label={t("field_email")} htmlFor="inv-email"><input id="inv-email" type="email" required className={inputCls} value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
            <Field label={t("role")} htmlFor="inv-role">
              <select id="inv-role" className={inputCls} value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
                {ROLES.map((r) => <option key={r} value={r} className="bg-[#05070A]">{t(`role_${r}`)}</option>)}
              </select>
            </Field>
            <Button type="submit">{t("add_member")}</Button>
          </form>
        )}
        <ul className="mt-4 text-xs text-slate-500 space-y-1">{ROLES.map((r) => <li key={r}><b>{t(`role_${r}`)}</b>: {t(`role_desc_${r}`)}</li>)}</ul>
      </Card>

      {["owner", "bookkeeper", "tax_advisor"].includes(company.role) && (
        <Card>
          <h2 className="text-xl font-bold text-white mb-2">{t("audit_log")}</h2>
          <p className="text-sm text-slate-400 mb-4">{t("audit_log_desc")}</p>
          <Button variant="secondary" onClick={() => api("/api/audit?limit=50").then(setAudit).catch(setError)}>{t("show_audit_log")}</Button>
          {audit && (
            <div className="mt-4 space-y-3">
              <Notice color={audit.verification.ok ? "green" : "red"}>
                {audit.verification.ok ? t("audit_chain_ok").replace("{n}", audit.verification.count) : t("audit_chain_broken").replace("{id}", audit.verification.brokenAt)}
              </Notice>
              <ul className="text-xs text-slate-400 divide-y divide-white/5 max-h-80 overflow-y-auto">
                {audit.entries.map((e) => <li key={e.id} className="py-1.5">#{e.id} · {fmtDateTime(e.createdAt, language)} · {e.userEmail || "–"} · {e.entity} {e.entityId || ""} · <b>{e.action}</b></li>)}
              </ul>
            </div>
          )}
        </Card>
      )}

      <Card>
        <h2 className="text-xl font-bold text-white mb-2">{t("privacy_account")}</h2>
        <p className="text-sm text-slate-400 mb-4">{t("privacy_account_desc")}</p>
        <a href="/api/account/export" className="inline-block px-5 py-2.5 rounded-xl font-bold text-sm bg-white/5 text-white border border-white/10">{t("export_my_data")}</a>
        <div className="mt-8 border-t border-red-500/20 pt-6 space-y-3">
          <h3 className="font-bold text-red-400">{t("delete_account")}</h3>
          <p className="text-sm text-slate-400">{t("delete_account_desc")}</p>
          <Field label={t("type_email_to_confirm")} htmlFor="del-email">
            <input id="del-email" className={inputCls} value={confirmEmail} onChange={(e) => setConfirmEmail(e.target.value)} placeholder={me?.user?.email} />
          </Field>
          <Button variant="danger" disabled={confirmEmail.trim().toLowerCase() !== me?.user?.email} onClick={deleteAccount}>{t("delete_account")}</Button>
        </div>
      </Card>

      <ErrorBox error={error} />
    </div>
  );
}
