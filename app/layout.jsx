
import { Cairo, Inter } from 'next/font/google';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import Providers from '../components/Providers';
import './globals.css';
import { getRequestLang } from '../lib/serverLang';
import { dirFor } from '../lib/lang';
import { I18N, LANG_INDEX } from '../utils/i18n';

// next/font downloads the fonts at build time and serves them from our own
// domain: no request to fonts.googleapis.com / fonts.gstatic.com at runtime.
const cairo = Cairo({ subsets: ['arabic', 'latin'], variable: '--font-cairo', display: 'swap' });
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-inter', display: 'swap' });

const siteUrl = process.env.NEXTAUTH_URL || "https://tax-manager.lughaty.cloud";
const description =
    "TaxManager: bookkeeping aid for companies in Germany and worldwide. Invoices per § 14 UStG, receipts, EÜR and UStVA previews, GoBD and DATEV exports. No tax advice.";

export const metadata = {
    metadataBase: new URL(siteUrl),
    title: {
        default: "TaxManager — Invoicing & Tax Management",
        template: "%s · TaxManager",
    },
    description,
    applicationName: "TaxManager",
    manifest: "/site.webmanifest",
    icons: {
        icon: [
            { url: "/favicon.ico" },
            { url: "/icon0.svg", type: "image/svg+xml" },
            { url: "/icon1.png", type: "image/png" },
        ],
        apple: "/apple-icon.png",
    },
    openGraph: {
        type: "website",
        url: siteUrl,
        siteName: "TaxManager",
        title: "TaxManager — Invoicing & Tax Management",
        description,
        images: [{ url: "/web-app-manifest-512x512.png", width: 512, height: 512 }],
    },
    twitter: {
        card: "summary",
        title: "TaxManager — Invoicing & Tax Management",
        description,
    },
    robots: {
        index: true,
        follow: true,
    },
};


const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "TaxManager",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any (Web)",
    description,
    url: siteUrl,
};

export default function RootLayout({ children }) {
    const lang = getRequestLang();
    return (
        <html lang={lang} dir={dirFor(lang)} className={`${cairo.variable} ${inter.variable}`}>
            <head>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
                />
            </head>
            <body className="font-[family-name:var(--font-cairo)] bg-[#05070A] text-slate-100 antialiased min-h-screen flex flex-col relative overflow-x-hidden">
                <a
                    href="#main-content"
                    className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:bg-yellow-500 focus:text-black focus:font-bold focus:px-4 focus:py-2 focus:rounded-xl"
                >
                    {I18N.skip_to_content[LANG_INDEX[lang]]}
                </a>
                <Providers initialLanguage={lang}>
                    <Navbar />
                    <div role="note" className="relative z-20 bg-yellow-500/15 border-b border-yellow-500/30 px-4 py-2 text-center text-xs sm:text-sm text-yellow-200 print:hidden">
                        {I18N.beta_notice[LANG_INDEX[lang]]}
                    </div>
                    <main id="main-content" className="flex-grow container mx-auto px-4 py-8 sm:px-6 lg:px-8 relative z-10">
                        {children}
                    </main>
                    <Footer />
                </Providers>
            </body>
        </html>
    );
}
