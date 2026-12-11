import type { Metadata } from "next";
import type { ReactNode } from "react";
import ErrorBoundary from "@/components/ErrorBoundary";
import DatadogInit from "@/components/DatadogInit";
import { ThemeProvider } from "@/components/ThemeProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { AppHeaderProvider } from "@/components/AppHeader";
import ScrollToTop from "@/components/ScrollToTop";
import "./globals.css";
import localFont from "next/font/local";

const cormorant = localFont({
  src: "./fonts/cormorant-garamond-upright-400-500.woff2",
  weight: "400 500",
  style: "normal",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  variable: "--font-cormorant",
});
const cormorantItalic = localFont({
  src: "./fonts/cormorant-garamond-italic-400.woff2",
  weight: "400",
  style: "italic",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  variable: "--font-cormorant-italic",
});

const configuredSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_ENV === "production"
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    : process.env.VERCEL_URL) ||
  "http://localhost:3000";
const metadataBase = new URL(/^https?:\/\//i.test(configuredSiteUrl) ? configuredSiteUrl : `https://${configuredSiteUrl}`);

export const metadata: Metadata = {
  metadataBase,
  title: "BD Cut 3 — Video Editor",
  description: "Editor video BD Cut 3: susun, edit, jernihkan, dan ekspor media langsung di perangkat.",
  keywords: ["BD Cut 3", "video editor", "editor video lokal", "BD Studios Blitar"],
  authors: [{ name: "Bang D'Jack (Muhammad Zakqria Sultoni)" }],
  openGraph: {
    title: "BD Cut 3 — Video Editor",
    description: "Editor video lokal BD Studios Blitar. File diproses di perangkat dan tidak disimpan di server.",
    type: "website",
    images: ["/brand/bd-studios-logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "BD Cut 3 — Video Editor",
    description: "Editor video lokal BD Studios Blitar.",
    images: ["/brand/bd-studios-logo.png"],
  },
  other: { "reframe-build": process.env.NEXT_PUBLIC_RELEASE ?? "dev" },
  icons: {
    icon: [{ url: "/icons/bd-cut3-192.png", type: "image/png" }],
    shortcut: "/icons/bd-cut3-192.png",
    apple: "/icons/bd-cut3-512.png",
  },
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning className={`${cormorant.variable} ${cormorantItalic.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;var theme=localStorage.getItem('theme');if(theme==='light'){d.classList.remove('dark')}else{d.classList.add('dark')}var contrast=localStorage.getItem('contrast');if(contrast==='more'){d.dataset.theme='high-contrast'}var until=Number(localStorage.getItem('reframe_privacy_banner_dismissed_until'));if(until&&Date.now()<until){d.setAttribute('data-privacy-dismissed','')}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-[var(--bg)] text-[var(--text)] antialiased">
        <DatadogInit />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-control focus:border focus:border-[var(--border)] focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:text-[var(--text)]"
        >
          Lewati ke konten utama
        </a>
        <LanguageProvider>
          <ThemeProvider>
            <AppHeaderProvider>
              <ErrorBoundary>
                <main id="main-content" tabIndex={-1}>
                  {children}
                </main>
                <ScrollToTop />
              </ErrorBoundary>
            </AppHeaderProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
