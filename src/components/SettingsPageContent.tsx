"use client";

import Link from "next/link";
import { ArrowLeft, Globe2, Moon, ShieldCheck, Sun, WandSparkles } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useTheme } from "@/components/ThemeProvider";

const APP_VERSION = "3.3.0";

export default function SettingsPageContent() {
  const { language, setLanguage } = useLanguage();
  const { theme, setTheme } = useTheme();
  const en = language === "en";

  return (
    <div className="bd-settings-page">
      <Link href="/index.html" className="bd-back-link">
        <ArrowLeft size={19} aria-hidden="true" /> {en ? "Back to home" : "Kembali ke Beranda"}
      </Link>

      <section className="bd-settings-card" aria-labelledby="settings-title">
        <header className="bd-settings-hero">
          <p>BD STUDIOS APPS · v{APP_VERSION}</p>
          <h1 id="settings-title">{en ? "Settings" : "Pengaturan"}</h1>
          <span>{en ? "Choose how BD Studios Apps works for you." : "Atur bahasa dan tampilan BD Studios Apps."}</span>
        </header>

        <div className="bd-settings-option">
          <div className="bd-settings-label">
            <Sun size={20} aria-hidden="true" />
            <div>
              <h2>{en ? "Appearance" : "Tampilan"}</h2>
              <p>{en ? "Choose light or dark mode." : "Pilih mode terang atau gelap."}</p>
            </div>
          </div>
          <div className="bd-segmented" role="group" aria-label={en ? "Appearance" : "Tampilan"}>
            <button type="button" aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
              <Sun size={16} aria-hidden="true" /> {en ? "Light" : "Terang"}
            </button>
            <button type="button" aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
              <Moon size={16} aria-hidden="true" /> {en ? "Dark" : "Gelap"}
            </button>
          </div>
        </div>

        <div className="bd-settings-option bd-language-option">
          <div className="bd-settings-label">
            <Globe2 size={20} aria-hidden="true" />
            <div>
              <h2>{en ? "Language" : "Bahasa"}</h2>
              <p>{en ? "Choose the interface language." : "Pilih bahasa antarmuka."}</p>
            </div>
          </div>
          <label className="bd-language-select">
            <span className="sr-only">{en ? "Language" : "Bahasa"}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value as "id" | "en")}>
              <option value="id">Bahasa Indonesia</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>

        <div className="bd-about-app">
          <h2>{en ? "About the app" : "Tentang Aplikasi"}</h2>
          <p>
            {en
              ? "BD Studios Apps is a browser-based video editor. You can trim clips, adjust color, add text and overlays, set output size, and export a video up to 1080p."
              : "BD Studios Apps adalah editor video berbasis browser. Anda dapat memotong klip, mengatur warna, menambahkan teks dan overlay, memilih ukuran keluaran, lalu mengekspor video hingga 1080p."}
          </p>

          <div className="bd-about-detail">
            <WandSparkles size={20} aria-hidden="true" />
            <div>
              <h3>{en ? "AI and processing" : "AI dan pemrosesan"}</h3>
              <p>
                {en
                  ? "Optional Real-ESRGAN AI clarity enhancement runs frame by frame in your browser using locally bundled model/runtime files. Noise reduction and sharpening are applied during export. AI processing can take much longer and depends on browser/device support."
                  : "Peningkatan kejernihan AI Real-ESRGAN bersifat opsional dan memproses video per bingkai di browser menggunakan model serta runtime lokal. Pengurangan noise dan penajaman diterapkan saat ekspor. Proses AI dapat memakan waktu lebih lama dan bergantung pada dukungan browser/perangkat."}
              </p>
            </div>
          </div>

          <div className="bd-about-detail">
            <ShieldCheck size={20} aria-hidden="true" />
            <div>
              <h3>{en ? "Privacy and system" : "Privasi dan sistem"}</h3>
              <p>
                {en
                  ? "Video and audio are processed locally in your browser with FFmpeg.wasm. BD Studios Apps does not upload or store your media on its server. Exported files are temporary browser downloads—download the result promptly and keep the screen on while rendering."
                  : "Video dan audio diproses secara lokal di browser menggunakan FFmpeg.wasm. BD Studios Apps tidak mengunggah atau menyimpan media Anda di server. Hasil ekspor adalah unduhan sementara dari browser—segera unduh hasilnya dan biarkan layar tetap menyala selama proses render."}
              </p>
            </div>
          </div>

          <div className="bd-creator-credit">
            <span>{en ? "Creator" : "Pencipta"}</span>
            <strong>Bang D’Jack</strong>
            <small>Muhammad Zakqria Sultoni</small>
          </div>
          <p className="bd-version-note">BD Studios Blitar · © 2026 · v{APP_VERSION}</p>
        </div>
      </section>
    </div>
  );
}
