"use client";

import { Captions, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { useSubtitles } from "@/hooks/useSubtitles";
import { isSubtitle } from "@/lib/ai/subtitles";
import { WHISPER_LANGUAGES } from "@/lib/ai/whisper";
import type { EditRecipe, TextOverlay } from "@/lib/types";

interface Props {
  studio: ReturnType<typeof useSubtitles>;
  recipe: EditRecipe;
  onChange: (patch: Partial<EditRecipe>) => void;
  onSeek: (time: number) => void;
}

/** Automatic subtitles: settings, progress and an editable cue list. */
export default function SubtitleStudio({ studio, recipe, onChange, onSeek }: Props) {
  const { text } = useLanguage();
  const cues = recipe.textOverlays.filter(isSubtitle).sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  const { progress, style } = studio;

  const update = (id: string, patch: Partial<TextOverlay>) =>
    onChange({ textOverlays: recipe.textOverlays.map((o) => (o.id === id ? { ...o, ...patch } : o)) });

  const stage = progress && {
    model: text("Memuat model suara…", "Loading the speech model…"),
    audio: text("Mengambil audio…", "Reading the audio…"),
    transcribe: text("Mengubah suara menjadi teks…", "Turning speech into text…"),
  }[progress.stage];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 text-xs">
        <label className="space-y-1">
          <span>{text("Bahasa ucapan", "Spoken language")}</span>
          <select className="bd-ai-input" value={studio.language} onChange={(e) => studio.setLanguage(e.target.value)} disabled={!!progress}>
            {WHISPER_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
        <label className="space-y-1">
          <span>{text("Panjang baris", "Line length")}</span>
          <select className="bd-ai-input" value={style.maxChars} onChange={(e) => studio.restyle({ maxChars: Number(e.target.value) })}>
            <option value={18}>{text("Pendek", "Short")}</option>
            <option value={28}>{text("Sedang", "Medium")}</option>
            <option value={42}>{text("Panjang", "Long")}</option>
          </select>
        </label>
        <label className="space-y-1">
          <span>{text("Posisi", "Position")}</span>
          <input type="range" className="w-full" min={10} max={92} value={style.y} onChange={(e) => studio.restyle({ y: Number(e.target.value) })} />
        </label>
        <label className="space-y-1">
          <span>{text("Ukuran", "Size")}</span>
          <input type="range" className="w-full" min={0.6} max={1.8} step={0.1} value={style.size} onChange={(e) => studio.restyle({ size: Number(e.target.value) })} />
        </label>
        <label className="flex items-center gap-2">
          <span>{text("Warna", "Color")}</span>
          <input type="color" value={style.color} onChange={(e) => studio.restyle({ color: e.target.value })} />
        </label>
      </div>

      {progress ? (
        <div role="status" className="space-y-2 text-xs">
          <p>{stage} {Math.round(progress.fraction * 100)}%</p>
          <progress className="w-full" value={progress.fraction} max={1} />
          <button type="button" className="btn btn-ghost btn-sm" onClick={studio.cancel}>
            <X size={14} aria-hidden="true" /> {text("Batalkan", "Cancel")}
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary btn-sm w-full" onClick={() => void studio.start()}>
          <Captions size={14} aria-hidden="true" />
          {cues.length ? text("Buat ulang subtitle", "Create subtitles again") : text("Buat subtitle otomatis", "Create subtitles")}
        </button>
      )}
      {studio.notice && (
        <p role="status" className={`text-xs ${studio.notice.error ? "text-[var(--error)]" : "text-[var(--success)]"}`}>
          {text(studio.notice.id, studio.notice.en)}
        </p>
      )}

      {cues.length > 0 && (
        <>
          <ol className="bd-ai-cues">
            {cues.map((cue) => (
              <li key={cue.id}>
                <div className="flex items-center gap-2 text-xs">
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSeek(cue.start ?? 0)} aria-label={text("Lompat ke teks ini", "Jump to this line")}>▶</button>
                  {(["start", "end"] as const).map((edge) => (
                    <input
                      key={edge}
                      type="number"
                      step="0.1"
                      min={0}
                      className="bd-ai-input bd-ai-time"
                      aria-label={edge === "start" ? text("Mulai (detik)", "Start (seconds)") : text("Selesai (detik)", "End (seconds)")}
                      value={cue[edge] ?? 0}
                      onChange={(e) => {
                        const value = Number(e.target.value);
                        if (e.target.value !== "" && value >= 0) update(cue.id, { [edge]: value });
                      }}
                    />
                  ))}
                  <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => onChange({ textOverlays: recipe.textOverlays.filter((o) => o.id !== cue.id) })} aria-label={text("Hapus", "Delete")}>
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
                <textarea className="bd-ai-input" rows={2} maxLength={500} value={cue.text} aria-label={text("Teks subtitle", "Subtitle text")} onChange={(e) => update(cue.id, { text: e.target.value })} />
              </li>
            ))}
          </ol>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange({ textOverlays: recipe.textOverlays.filter((o) => !isSubtitle(o)) })}>
            <Trash2 size={14} aria-hidden="true" /> {text("Hapus semua subtitle", "Delete all subtitles")}
          </button>
        </>
      )}
    </div>
  );
}
