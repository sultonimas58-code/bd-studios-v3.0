"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { LanguageToggle } from "./LanguageToggle";
import { ThemeToggle, ContrastToggle } from "./ThemeToggle";

interface HeaderState {
  editing: boolean;
  onBack: (() => void) | null;
}

interface HeaderContextValue {
  setWorkspace: (editing: boolean, onBack?: (() => void) | null) => void;
}

const HeaderContext = createContext<HeaderContextValue | null>(null);

export function AppHeaderProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HeaderState>({ editing: false, onBack: null });
  const setWorkspace = useCallback((editing: boolean, onBack: (() => void) | null = null) => {
    setState({ editing, onBack });
  }, []);

  return (
    <HeaderContext.Provider value={{ setWorkspace }}>
      <header className="bd-header" role="banner">
        <div className="bd-header-inner">
          <div className="bd-header-brand">
            {state.editing && (
              <button
                type="button"
                className="bd-icon-button"
                aria-label="Kembali ke beranda"
                title="Kembali ke beranda"
                onClick={() => state.onBack?.()}
              >
                <ArrowLeft size={19} aria-hidden="true" />
              </button>
            )}
            <Link href="/" className="bd-brand-link" aria-label="Beranda BD Cut 3">
              <BrandLogo size={38} className="bd-brand-logo" />
              <span className="bd-brand-name">BD <strong>STUDIOS</strong><small>APPS</small></span>
            </Link>
          </div>

          <div className="bd-header-actions" aria-label="Pengaturan aplikasi">
            <Link href="/settings" className="bd-icon-button" aria-label="Buka pengaturan" title="Pengaturan">
              <Settings size={19} aria-hidden="true" />
            </Link>
            <LanguageToggle />
            <ThemeToggle />
            <span className="hidden sm:inline-flex"><ContrastToggle /></span>
          </div>
        </div>
      </header>
      {children}
    </HeaderContext.Provider>
  );
}

export function useAppHeader(): HeaderContextValue {
  const context = useContext(HeaderContext);
  if (!context) throw new Error("useAppHeader must be used inside AppHeaderProvider");
  return context;
}
