"use client";

import Link from "next/link";
import { ArrowRight, LogOut, Settings } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { useLanguage } from "./LanguageProvider";
import { useAccessAuth } from "./AccessGate";
import { APP_VERSION } from "@/lib/appInfo";

export default function HomeScreenIntro() {
  const { text } = useLanguage();
  const { logout } = useAccessAuth();

  return (
    <div className="bd-home-shell">
      <header className="bd-home-header" role="banner">
        <div className="bd-home-brand" aria-label="BD Studios Apps">
          <BrandLogo size={48} className="bd-home-logo" />
          <span className="bd-home-brand-copy">
            <strong>BD STUDIOS</strong>
            <span>APPS <small>v{APP_VERSION}</small></span>
          </span>
        </div>
        <div className="bd-home-header-actions">
          <Link href="/setting" className="bd-home-settings" aria-label={text("Pengaturan", "Settings")} title={text("Pengaturan", "Settings")}>
            <Settings size={21} aria-hidden="true" />
          </Link>
          <button type="button" className="bd-home-settings bd-home-exit" onClick={logout} aria-label={text("Keluar", "Log out")} title={text("Keluar", "Log out")}>
            <LogOut size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="bd-home-simple" aria-labelledby="home-title">
        <h1 id="home-title" className="sr-only">BD Studios Apps</h1>
        <Link href="/editor" className="bd-start-button bd-home-start">
          {text("Memulai", "Start")} <ArrowRight size={19} aria-hidden="true" />
        </Link>
      </main>
    </div>
  );
}
