import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Globe2, SunMoon } from "lucide-react";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeToggle } from "@/components/ThemeToggle";

export const metadata: Metadata = { title: "Pengaturan — BD Cut 3" };

export default function SettingsPage() {
  return (
    <section className="mx-auto min-h-[70vh] w-full max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/" className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm text-[var(--text-secondary)] hover:bg-[var(--surface-2)]">
        <ArrowLeft size={18} aria-hidden="true" /> Kembali
      </Link>
      <div className="mt-5 overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
        <div className="bg-gradient-to-r from-violet-700 to-purple-600 px-6 py-7 text-white sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-[.2em] text-white/75">BD Studios Apps</p>
          <h1 className="mt-2 text-3xl font-bold">Pengaturan</h1>
          <p className="mt-1 text-sm text-white/80">Atur tampilan dan bahasa editor.</p>
        </div>
        <div className="divide-y divide-[var(--border)]">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-8">
            <div className="flex items-center gap-3"><SunMoon size={21} className="text-[var(--accent-text)]" /><div><h2 className="font-semibold">Tampilan</h2><p className="text-sm text-[var(--muted)]">Pilih mode terang atau gelap.</p></div></div>
            <ThemeToggle />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-8">
            <div className="flex items-center gap-3"><Globe2 size={21} className="text-[var(--accent-text)]" /><div><h2 className="font-semibold">Bahasa</h2><p className="text-sm text-[var(--muted)]">Bahasa Indonesia atau English.</p></div></div>
            <LanguageToggle />
          </div>
          <div className="p-5 text-sm leading-6 text-[var(--text-secondary)] sm:px-8">
            <h2 className="font-semibold text-[var(--text)]">Privasi media</h2>
            <p className="mt-1">Video dan audio diproses di browser. BD Cut 3 tidak mengunggah atau menyimpan media Anda di server.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
