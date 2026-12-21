"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLanguage } from "../../components/LanguageContext";
import { useCompany } from "../../components/CompanyContext";
import CompanyForm, { emptyCompany, companyToForm } from "../../components/CompanyForm";
import { Card, PageHeader, Button, Notice, Spinner } from "../../components/ui";
import { api } from "../../lib/client";

function Onboarding() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const { me, company, loading, refresh } = useCompany();
  const [created, setCreated] = useState(null);

  if (loading) return <Spinner />;
  const isNew = params.get("new") === "1" || !me?.companies?.length;
  const reviewing = !isNew && company?.needsReview;

  const submit = async (body) => {
    const result = isNew
      ? await api("/api/companies", { method: "POST", body })
      : await api("/api/company", { method: "PUT", body });
    await refresh();
    setCreated(result);
  };

  if (created) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <PageHeader title={t("onboarding_done")} subtitle={created.displayName} />
        <Card>
          <h2 className="text-xl font-bold text-white mb-4">{t("your_obligations")}</h2>
          <ul className="space-y-3">
            {created.obligations.map((o) => (
              <li key={o} className="flex gap-3 text-slate-300"><span className="text-yellow-500" aria-hidden="true">✓</span>{t(o)}</li>
            ))}
          </ul>
          {created.missingFields.length > 0 && (
            <div className="mt-6"><Notice>{t("missing_fields_before_invoicing")}: {created.missingFields.map((f) => t(`field_${f}`)).join(", ")}</Notice></div>
          )}
          <p className="text-xs text-slate-500 mt-6" lang="de">Keine Steuerberatung. Die Verantwortung für korrekte Buchführung liegt beim Unternehmer.</p>
          <Button className="mt-6" onClick={() => router.push("/dashboard")}>{t("go_to_dashboard")}</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <PageHeader title={reviewing ? t("review_company") : t("onboarding_title")} subtitle={reviewing ? t("review_company_desc") : t("onboarding_desc")} />
      <Card>
        <CompanyForm
          initial={reviewing ? companyToForm(company) : emptyCompany("DE")}
          onSubmit={submit}
          submitLabel={reviewing ? t("confirm_and_save") : t("create_company")}
        />
      </Card>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Spinner />}><Onboarding /></Suspense>;
}
