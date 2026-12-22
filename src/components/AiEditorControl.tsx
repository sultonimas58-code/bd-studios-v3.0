"use client";

import { Captions, ChevronLeft, Film, PersonStanding, ScanFace, ScanSearch, Scissors, Sparkles } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { createAiLayer, AI_LAYER_DESCRIPTIONS, type AiLayer, type AiLayerKind } from "@/lib/ai/aiLayers";
import type { EditRecipe } from "@/lib/types";

interface Props {
  recipe: EditRecipe;
  onChange: (patch: Partial<EditRecipe>) => void;
  /** The subtitle submenu (Whisper). */
  subtitles: ReactNode;
}

const ICONS: Record<AiLayerKind, typeof Captions> = {
  whisper: Captions,
  face: ScanFace,
  yolo: ScanSearch,
  pose: PersonStanding,
  modnet: Scissors,
  realesrgan: Sparkles,
  rife: Film,
};

const ORDER: AiLayerKind[] = ["whisper", "rife", "face", "yolo", "pose", "modnet", "realesrgan"];

/** One menu per AI tool, each with its own settings underneath. */
export default function AiEditorControl({ recipe, onChange, subtitles }: Props) {
  const { text } = useLanguage();
  const [open, setOpen] = useState<AiLayerKind | null>(null);
  const layers = recipe.aiLayers ?? [];
  const layer = layers.find((item) => item.kind === open);
  const info = AI_LAYER_DESCRIPTIONS.find((item) => item.kind === open);

  const save = (next: AiLayer) => onChange({ aiLayers: [...layers.filter((item) => item.kind !== next.kind), next] });
  const param = (key: string, value: string | number | boolean) => layer && save({ ...layer, params: { ...layer.params, [key]: value } });

  if (!open || !info) {
    return (
      <div className="bd-ai-grid">
        {ORDER.map((kind) => {
          const Icon = ICONS[kind];
          const on = kind === "realesrgan" ? recipe.upscaleEnhancement : layers.some((item) => item.kind === kind && item.enabled);
          return (
            <button key={kind} type="button" className={on ? "bd-ai-card is-on" : "bd-ai-card"} onClick={() => setOpen(kind)}>
              <Icon size={20} aria-hidden="true" />
              <span>{kind === "whisper" ? text("Subtitle AI", "AI subtitles") : AI_LAYER_DESCRIPTIONS.find((item) => item.kind === kind)!.name}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const vision = open === "face" || open === "yolo" || open === "pose" || open === "modnet";
  return (
    <div className="space-y-3">
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(null)}>
        <ChevronLeft size={14} aria-hidden="true" /> {text("Semua alat AI", "All AI tools")}
      </button>
      <div>
        <strong className="block text-sm">{info.name}</strong>
        <p className="text-xs text-[var(--muted)]">{info.function}</p>
      </div>

      {open === "whisper" && subtitles}

      {open === "realesrgan" && (
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={recipe.upscaleEnhancement} onChange={(e) => onChange({ upscaleEnhancement: e.target.checked, ...(e.target.checked ? { sharpness: 0 } : {}) })} />
          {text("Pakai kejernihan AI saat ekspor (hasil terlihat pada video hasil ekspor, bukan di preview)", "Use AI clarity on export (visible in the exported video, not in the preview)")}
        </label>
      )}

      {open === "rife" && (
        <>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={!!layer?.enabled} onChange={(e) => save({ ...(layer ?? createAiLayer("rife")), enabled: e.target.checked })} />
            {text("Tampilkan frame antara RIFE di preview", "Show RIFE interpolated frames in preview")}
          </label>
          {layer?.enabled && (
            <div className="space-y-2 text-xs">
              <label className="block">
                {text("Kekuatan frame antara", "Interpolated-frame strength")} {Number(layer.params.strength ?? 70)}%
                <input type="range" className="w-full" min={10} max={100} step={5} value={Number(layer.params.strength ?? 70)} onChange={(e) => param("strength", Number(e.target.value))} />
              </label>
              <label className="block">
                {text("Frame tambahan", "Extra frames")} {Number(layer.params.frames ?? 1)}
                <input type="range" className="w-full" min={1} max={2} step={1} value={Number(layer.params.frames ?? 1)} onChange={(e) => param("frames", Number(e.target.value))} />
              </label>
            </div>
          )}
          <p className="text-[11px] text-[var(--muted)]">{text("Model RIFE MIT dibundel langsung di aplikasi. Preview menggunakan pasangan frame yang berurutan; ekspor FFmpeg tetap memakai video asli.", "The MIT RIFE model is bundled in the app. Preview uses adjacent frame pairs; FFmpeg export still uses the original video.")}</p>
        </>
      )}

      {vision && (
        <>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={!!layer?.enabled} onChange={(e) => save({ ...(layer ?? createAiLayer(open)), enabled: e.target.checked })} />
            {text("Tampilkan di preview", "Show in the preview")}
          </label>
          {layer?.enabled && (
            <div className="space-y-2 text-xs">
              <label className="block">
                {text("Kepekatan", "Opacity")} {layer.opacity}%
                <input type="range" className="w-full" min={0} max={100} value={layer.opacity} onChange={(e) => save({ ...layer, opacity: Number(e.target.value) })} />
              </label>
              {open !== "modnet" && (
                <label className="block">
                  {text("Ambang keyakinan", "Confidence threshold")} {Math.round(Number(layer.params.confidence ?? (open === "face" ? 0.6 : 0.35)) * 100)}%
                  <input type="range" className="w-full" min={0.1} max={0.9} step={0.05} value={Number(layer.params.confidence ?? (open === "face" ? 0.6 : 0.35))} onChange={(e) => param("confidence", Number(e.target.value))} />
                </label>
              )}
              {open === "face" && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={layer.params.blur === true} onChange={(e) => param("blur", e.target.checked)} />
                  {text("Buramkan wajah", "Blur faces")}
                </label>
              )}
              {open === "yolo" && (
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={layer.params.labels !== false} onChange={(e) => param("labels", e.target.checked)} />
                  {text("Tampilkan nama objek", "Show object names")}
                </label>
              )}
              {open === "modnet" && (
                <label className="flex items-center gap-2">
                  {text("Warna latar baru", "New background color")}
                  <input type="color" value={String(layer.params.background ?? "#00b140")} onChange={(e) => param("background", e.target.value)} />
                </label>
              )}
            </div>
          )}
          <p className="text-[11px] text-[var(--muted)]">
            {open === "modnet"
              ? text("Ganti latar tampil saat video dijeda. Belum ikut ke file ekspor.", "The new background shows while the video is paused. It is not part of the export yet.")
              : text("Hanya tampil di preview; belum ikut ke file ekspor.", "Preview only; it is not part of the export yet.")}
          </p>
        </>
      )}
    </div>
  );
}
