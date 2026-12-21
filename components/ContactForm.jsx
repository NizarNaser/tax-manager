"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "./LanguageContext";
import { api } from "../lib/client";
import { Card, PageHeader, Field, Button, Notice, ErrorBox, inputCls } from "./ui";

const empty = { name: "", email: "", subject: "", message: "", consent: false, website: "" };

export default function ContactForm({ email, phone, whatsapp }) {
  const { t, language } = useLanguage();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/contact", { method: "POST", body: { ...form, language } });
      setSent(true);
      setForm(empty);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  const waLink = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(t("whatsapp_greeting"))}` : null;

  return (
    <div className="max-w-5xl mx-auto">
      <PageHeader title={t("contact")} subtitle={t("contact_desc")} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="text-xl font-bold text-white mb-6">{t("contact_form")}</h2>
          {sent ? (
            <Notice color="green">{t("contact_sent")}</Notice>
          ) : (
            <form onSubmit={submit} className="space-y-5" noValidate>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label={t("field_name")} htmlFor="c-name" required>
                  <input id="c-name" className={inputCls} value={form.name} onChange={set("name")} maxLength={100} required autoComplete="name" />
                </Field>
                <Field label={t("field_email")} htmlFor="c-email" required>
                  <input id="c-email" type="email" className={inputCls} value={form.email} onChange={set("email")} maxLength={200} required autoComplete="email" dir="ltr" />
                </Field>
              </div>
              <Field label={t("field_subject")} htmlFor="c-subject">
                <input id="c-subject" className={inputCls} value={form.subject} onChange={set("subject")} maxLength={150} />
              </Field>
              <Field label={t("field_message")} htmlFor="c-message" required>
                <textarea id="c-message" className={`${inputCls} min-h-[160px]`} value={form.message} onChange={set("message")} maxLength={5000} required />
              </Field>
              {/* Honeypot against spam bots: hidden from people and screen readers */}
              <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                <label htmlFor="c-website">Website</label>
                <input id="c-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
              </div>
              <label className="flex items-start gap-3 text-sm text-slate-300">
                <input type="checkbox" className="mt-1 h-4 w-4 accent-yellow-500" checked={form.consent} onChange={set("consent")} required />
                <span>
                  {t("contact_consent")} <Link href="/privacy" className="text-yellow-500 hover:underline">{t("privacy_policy")}</Link>.
                </span>
              </label>
              <ErrorBox error={error} />
              <Button type="submit" disabled={busy}>{busy ? t("sending") : t("send")}</Button>
            </form>
          )}
        </Card>

        <div className="space-y-6">
          {waLink && (
            <Card>
              <h2 className="text-xl font-bold text-white mb-2">{t("whatsapp")}</h2>
              <p className="text-sm text-slate-400 mb-4">{t("whatsapp_desc")}</p>
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-[#25D366] hover:bg-[#1ebe5a] text-black transition-all"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current">
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3z" />
                </svg>
                {t("whatsapp_open")}
              </a>
              <p className="text-xs text-slate-500 mt-3">{t("whatsapp_note")}</p>
            </Card>
          )}
          {(email || phone) && (
            <Card>
              <h2 className="text-xl font-bold text-white mb-3">{t("contact_other")}</h2>
              <ul className="space-y-2 text-sm text-slate-300" dir="ltr">
                {email && <li><a className="text-yellow-500 hover:underline" href={`mailto:${email}`}>{email}</a></li>}
                {phone && <li><a className="hover:underline" href={`tel:${phone.replace(/\s/g, "")}`}>{phone}</a></li>}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
