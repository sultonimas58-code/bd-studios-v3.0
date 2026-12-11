import Image from "next/image";
import Link from "next/link";
import { ArrowDown, Clapperboard, Film, Sparkles } from "lucide-react";

export default function HomeScreenIntro() {
  return (
    <section className="mx-auto w-full max-w-7xl px-4 pb-8 pt-7 sm:px-6 lg:px-8" aria-labelledby="home-title">
      <div className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-8 shadow-[var(--shadow)] sm:px-10 sm:py-10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_15%_5%,rgba(124,58,237,.18),transparent_42%),radial-gradient(ellipse_at_90%_85%,rgba(34,211,238,.12),transparent_38%)]" aria-hidden="true" />
        <div className="relative grid items-center gap-8 md:grid-cols-[1.1fr_.9fr]">
          <div>
            <div className="mb-5 flex items-center gap-3">
              <Image src="/brand/bd-studios-logo.png" width={56} height={56} alt="Logo BD Studios" className="size-12 rounded-xl object-cover sm:size-14" priority />
              <div className="text-xs font-bold uppercase tracking-[.22em] text-[var(--text-secondary)]">BD Studios Apps</div>
            </div>
            <p className="text-xs font-semibold uppercase tracking-[.2em] text-[var(--accent-text)]">Editor video lokal</p>
            <h1 id="home-title" className="mt-2 text-4xl font-black tracking-tight text-[var(--text)] sm:text-5xl">BD Cut 3</h1>
            <p className="mt-3 max-w-xl text-base leading-7 text-[var(--text-secondary)]">Ruang kerja untuk merapikan video, menambahkan musik dan teks, lalu mengekspor hasil langsung di perangkat Anda.</p>
            <Link href="#video-editor" className="btn btn-primary btn-lg mt-6 inline-flex min-w-52 justify-center gap-2 rounded-full">
              <span className="text-xl leading-none" aria-hidden="true">+</span> Mulai mengedit <ArrowDown size={16} aria-hidden="true" />
            </Link>
            <p className="mt-3 text-xs text-[var(--muted)]">Media diproses lokal dan tidak disimpan di server.</p>
          </div>
          <div className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center" aria-hidden="true">
            <div className="absolute inset-[8%] rounded-[2.5rem] bg-gradient-to-br from-violet-600 via-purple-700 to-indigo-950 shadow-2xl shadow-violet-950/30" />
            <div className="absolute inset-[13%] rounded-[2rem] border border-white/20 bg-gradient-to-br from-white/10 to-transparent" />
            <div className="relative flex aspect-[1.18] w-[76%] items-center justify-center rounded-3xl border border-white/25 bg-slate-950/80 shadow-xl">
              <Film className="absolute -left-5 -top-6 size-16 -rotate-12 text-violet-200 drop-shadow-lg" strokeWidth={1.5} />
              <Clapperboard className="size-28 text-cyan-300 drop-shadow-[0_8px_20px_rgba(34,211,238,.3)]" strokeWidth={1.2} />
              <span className="absolute grid size-14 place-items-center rounded-full border border-white/30 bg-violet-600 text-white shadow-lg"><Sparkles size={23} /></span>
            </div>
            <div className="absolute bottom-[8%] right-[5%] rounded-2xl border border-white/15 bg-black/70 px-4 py-2 text-xs font-semibold text-white backdrop-blur">Trim · Musik · Teks · HD</div>
          </div>
        </div>
      </div>
    </section>
  );
}
