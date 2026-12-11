"use client";

import {
  ArrowLeftRight,
  Captions,
  Crop,
  Download,
  Image,
  Layers,
  Music2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Type,
  Volume2,
  Gauge,
  type LucideIcon,
} from "lucide-react";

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
  "Volume",
  "Playback",
  "Mirror",
  "Potong",
] as const;

export type EditorToolLabel = (typeof EDITOR_TOOL_ORDER)[number];
export type PanelTarget =
  | "trim"
  | "audio"
  | "adjust"
  | "text"
  | "overlay"
  | "subtitle"
  | "export"
  | "resize"
  | "crop"
  | "animation"
  | "playback"
  | "mirror"
  | "background";

type Tool = {
  label: EditorToolLabel;
  icon: LucideIcon;
  target: PanelTarget;
};

const TOOLS: Tool[] = [
  { label: "Trim", icon: Scissors, target: "trim" },
  { label: "Musik", icon: Music2, target: "audio" },
  { label: "Filter", icon: SlidersHorizontal, target: "adjust" },
  { label: "Animasi", icon: Sparkles, target: "animation" },
  { label: "Teks", icon: Type, target: "text" },
  { label: "Overlay", icon: Layers, target: "overlay" },
  { label: "Kecepatan", icon: Gauge, target: "audio" },
  { label: "Subtitle", icon: Captions, target: "subtitle" },
  { label: "Peningkat HD", icon: Download, target: "export" },
  { label: "Latar belakang", icon: Image, target: "background" },
  { label: "Volume", icon: Volume2, target: "audio" },
  { label: "Playback", icon: RotateCcw, target: "playback" },
  { label: "Mirror", icon: ArrowLeftRight, target: "mirror" },
  { label: "Potong", icon: Crop, target: "crop" },
];

export default function EditorToolDock({
  enabled,
  activeLabel,
  onSelectAction,
}: {
  enabled: boolean;
  activeLabel: EditorToolLabel | null;
  onSelectAction: (target: PanelTarget, label: EditorToolLabel) => void;
}) {
  return (
    <nav aria-label="Menu editor video" className="bd-editor-dock" data-testid="editor-tool-dock">
      <div className="bd-editor-tool-list">
        {TOOLS.map(({ label, icon: Icon, target }) => (
          <button
            key={label}
            type="button"
            disabled={!enabled}
            aria-pressed={activeLabel === label}
            aria-label={label}
            onClick={() => onSelectAction(target, label)}
            className="bd-editor-tool"
            title={!enabled ? "Pilih video untuk mengaktifkan alat editor." : `Buka ${label}`}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>
      {!enabled && <p className="bd-editor-dock-hint">Pilih video untuk membuka alat editor.</p>}
      {enabled && <p className="bd-editor-dock-hint">Animasi hanya berlaku untuk klip video utama.</p>}
    </nav>
  );
}
