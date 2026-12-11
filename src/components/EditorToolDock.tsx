"use client";

import {
  Captions,
  Crop,
  Download,
  Layers,
  Music2,
  RotateCw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Type,
  Volume2,
  type LucideIcon,
} from "lucide-react";

export type PanelTarget = "trim" | "audio" | "adjust" | "text" | "overlay" | "subtitle" | "export" | "resize";

export const EDITOR_TOOL_ORDER = [
  "Trim",
  "Musik",
  "Filter",
  "Animasi",
  "Teks",
  "Overlay",
  "Kecepatan",
  "Subtitle",
  "Peningkat HD",
  "Latar belakang",
] as const;

type Tool = {
  label: (typeof EDITOR_TOOL_ORDER)[number];
  icon: LucideIcon;
  target: PanelTarget | null;
  unavailableHint?: string;
};

const TOOLS: Tool[] = [
  { label: "Trim", icon: Scissors, target: "trim" },
  { label: "Musik", icon: Music2, target: "audio" },
  { label: "Filter", icon: SlidersHorizontal, target: "adjust" },
  { label: "Animasi", icon: Sparkles, target: null, unavailableHint: "Animasi klip dan layer belum tersedia." },
  { label: "Teks", icon: Type, target: "text" },
  { label: "Overlay", icon: Layers, target: "overlay" },
  { label: "Kecepatan", icon: RotateCw, target: "audio" },
  { label: "Subtitle", icon: Captions, target: "subtitle" },
  { label: "Peningkat HD", icon: Download, target: "export" },
  { label: "Latar belakang", icon: Crop, target: "resize", unavailableHint: "Warna dan gambar latar belum tersedia; yang ada baru pengaturan ukuran/framing." },
];

export default function EditorToolDock({
  enabled,
  onSelectAction,
}: {
  enabled: boolean;
  onSelectAction: (target: PanelTarget) => void;
}) {
  return (
    <nav
      aria-label="Menu editor video"
      className="mb-6 border-y border-[var(--border)] py-3"
      data-testid="editor-tool-dock"
    >
      <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-0.5 pb-1 [scrollbar-width:thin]">
        {TOOLS.map(({ label, icon: Icon, target, unavailableHint }) => {
          const unavailable = !target;
          const disabled = !enabled || unavailable;
          return (
            <button
              key={label}
              type="button"
              disabled={disabled}
              title={unavailableHint ?? (enabled ? `Buka ${label}` : "Pilih media untuk mengaktifkan alat editor.")}
              aria-label={unavailableHint ? `${label}. ${unavailableHint}` : label}
              onClick={() => target && onSelectAction(target)}
              className="flex min-h-14 min-w-[74px] snap-start flex-col items-center justify-center gap-1.5 rounded-xl border border-transparent px-3 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--border)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon size={18} aria-hidden="true" />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>
      {!enabled && (
        <p className="mt-1 px-1 text-xs text-[var(--muted)]">
          Pilih video untuk membuka alat editor.
        </p>
      )}
      {enabled && (
        <p className="mt-1 px-1 text-xs text-[var(--muted)]">
          Animasi serta latar warna/gambar belum tersedia. Fitur tersebut tidak diaktifkan sebagai kontrol palsu.
        </p>
      )}
    </nav>
  );
}
