"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, KeyRound, LogIn, MessageCircle, ShieldCheck } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { APP_VERSION } from "@/lib/appInfo";
import { logoutAccessSession, redeemAccessToken, restoreAccessSession, type AccessSession } from "@/lib/accessToken";

const TELEGRAM_URL = "https://t.me/bangdjack";

type AccessContextValue = { logout: () => void };
const AccessContext = createContext<AccessContextValue | null>(null);

export function useAccessAuth(): AccessContextValue {
  const context = useContext(AccessContext);
  if (!context) throw new Error("useAccessAuth must be used inside AccessGate");
  return context;
}

function isPublicPage(pathname: string): boolean {
  return pathname === "/privacy" || pathname === "/contact";
}

function formatReason(reason: string): string {
  switch (reason) {
    case "expired": return "Token akses di perangkat ini sudah tidak berlaku. Hubungi Developer Aplikasi melalui Telegram untuk meminta token baru.";
    case "future": return "Tanggal token belum berlaku. Periksa tanggal dan waktu perangkat.";
    case "used": return "Token ini sudah ditandai pernah digunakan di perangkat ini. Hubungi Developer Aplikasi melalui Telegram jika perlu token baru.";
    case "unconfigured": return "Verifikasi token belum dikonfigurasi. Hubungi Developer Aplikasi melalui Telegram.";
    case "unsupported": return "Perangkat ini tidak mendukung verifikasi tanda tangan Ed25519.";
    case "storage": return "Sesi tidak bisa disimpan. Aktifkan penyimpanan situs lalu coba lagi.";
    default: return "Token tidak valid. Periksa token lalu coba lagi.";
  }
}

export default function AccessGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<AccessSession | null>(null);
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expiredNotice, setExpiredNotice] = useState(false);
  const publicPage = isPublicPage(pathname);

  const logout = useCallback((expired = false) => {
    logoutAccessSession();
    setSession(null);
    setToken("");
    setExpiredNotice(expired);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void restoreAccessSession().then((restored) => {
      if (cancelled) return;
      setSession(restored);
      setReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!session) return;
    const check = () => {
      if (Date.now() >= session.expiresAt * 1000) logout(true);
    };
    const timer = window.setInterval(check, 15_000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session, logout]);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const result = await redeemAccessToken(token);
    if (result.ok) {
      setSession({ token: result.token, tokenHash: result.tokenHash, issuedAt: result.issuedAt, expiresAt: result.expiresAt });
      setToken("");
      setExpiredNotice(false);
    } else {
      setError(formatReason(result.reason));
    }
    setBusy(false);
  };

  const contextValue = useMemo(() => ({ logout: () => logout(false) }), [logout]);
  if (publicPage) return <>{children}</>;

  if (!ready) {
    return (
      <section className="bd-access-shell" aria-label="Memuat BD Studios">
        <div className="bd-access-card bd-access-loading"><BrandLogo size={84} /><p>Memeriksa sesi akses…</p></div>
      </section>
    );
  }

  if (session) {
    return <AccessContext.Provider value={contextValue}>{children}</AccessContext.Provider>;
  }

  return (
    <section className="bd-access-shell" aria-labelledby="access-title">
      <div className="bd-access-orbit bd-access-orbit-one" aria-hidden="true" />
      <div className="bd-access-orbit bd-access-orbit-two" aria-hidden="true" />
      <div className="bd-access-card">
        <div className="bd-access-brand"><BrandLogo size={104} className="bd-access-logo" /></div>
        <p className="bd-access-kicker">BD STUDIOS · v{APP_VERSION}</p>
        <h1 id="access-title">Selamat datang</h1>
        <p className="bd-access-intro">Masuk menggunakan token akses untuk membuka aplikasi.</p>

        <form className="bd-access-form" onSubmit={handleLogin}>
          <label htmlFor="access-token"><KeyRound size={17} aria-hidden="true" /> Masuk</label>
          <textarea
            id="access-token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="Tempel token akses BD- di sini"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            rows={3}
            required
            aria-describedby={error ? "access-error" : "access-expiry-note"}
          />
          {error && <p className="bd-access-error" id="access-error" role="alert">{error}</p>}
          {!error && expiredNotice && <p className="bd-access-error" role="status">Token akses di perangkat ini sudah tidak berlaku. Hubungi Developer Aplikasi melalui Telegram untuk meminta token baru.</p>}
          <button className="bd-access-primary" type="submit" disabled={busy || !token.trim()}>
            <LogIn size={18} aria-hidden="true" /> {busy ? "Memeriksa…" : "Masuk"} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>

        <div className="bd-access-divider"><span>belum punya token?</span></div>
        <a className="bd-access-register" href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={19} aria-hidden="true" />
          <span><strong>Daftar</strong><small>Hubungi Developer Aplikasi melalui Telegram untuk meminta token</small></span>
          <ArrowRight size={18} aria-hidden="true" />
        </a>

        <p className="bd-access-footnote" id="access-expiry-note">
          <ShieldCheck size={15} aria-hidden="true" /> Token sekali pakai di perangkat ini; catatan pemakaian tersimpan secara lokal. Keluar atau menghapus data aplikasi akan mengakhiri sesi. Untuk bantuan, hubungi Developer Aplikasi melalui Telegram.
        </p>
      </div>
      <p className="bd-access-copyright">© 2026 BD Studios Blitar</p>
    </section>
  );
}
