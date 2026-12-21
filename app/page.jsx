"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { useLanguage } from "../components/LanguageContext";
import InstallPrompt from "../components/InstallPrompt";

export default function Home() {
  const { data: session, status } = useSession();
  const { t } = useLanguage();
  const router = useRouter();

  // Signed-in users go straight to the dashboard with their real numbers.
  useEffect(() => {
    if (session) router.replace("/dashboard");
  }, [session, router]);

  if (status === "loading") {
    return (
      <div className="min-h-[80vh] flex items-center justify-center">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 border-4 border-yellow-500/20 rounded-full"></div>
          <div className="absolute inset-0 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh]">
      <InstallPrompt />
      {!session ? (
        <div className="w-full max-w-5xl flex flex-col md:flex-row items-center gap-12 py-12">
          {/* Hero Section */}
          <div className="flex-1 text-center md:text-left space-y-6">
            <h1 className="text-5xl md:text-7xl font-extrabold text-white leading-tight">
              {t("manage_taxes")} <br />
              <span className="text-yellow-500 animate-glow">{t("taxes_quality")}</span>
            </h1>
            <p className="text-slate-400 text-xl max-w-md mr-auto">
              {t("system_desc")}
            </p>
            <div className="flex flex-col sm:flex-row justify-start gap-4 pt-4">
              <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                <span className="text-sm text-slate-300">{t("very_fast")}</span>
              </div>
              <div className="flex items-center gap-3 bg-white/5 px-4 py-2 rounded-full border border-white/5">
                <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>
                <span className="text-sm text-slate-300">{t("secure")}</span>
              </div>
            </div>
          </div>

          {/* Login Card */}
          <div className="w-full max-w-md glass p-10 rounded-[2.5rem] shadow-2xl relative group overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-500/10 blur-[50px] -z-10 group-hover:bg-yellow-500/20 transition-all duration-700"></div>

            <div className="w-20 h-20 bg-gradient-to-br from-yellow-500 to-yellow-700 rounded-2xl flex items-center justify-center text-black text-3xl font-bold mx-auto mb-8 shadow-[0_0_30px_rgba(242,184,36,0.3)] animate-float">
              T
            </div>

            <h2 className="text-3xl font-bold text-white mb-2 text-center">{t("welcome")}</h2>
            <p className="text-slate-400 mb-10 text-center text-sm">{t("login_prompt")}</p>

            <button
              onClick={() => signIn("google")}
              className="w-full bg-white hover:bg-slate-100 text-[#05070A] font-bold py-4 px-6 rounded-2xl transition-all flex items-center justify-center gap-4 group active:scale-95 shadow-[0_20px_40px_rgba(255,255,255,0.1)]"
            >
              <svg className="w-6 h-6" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              {t("login_google")}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-slate-400">{t("processing")}</p>
      )}
    </div>
  );
}
