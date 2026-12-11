"use client";

import { useRef, useState } from "react";
import { Captions, FileUp, Trash2 } from "lucide-react";
import type { EditRecipe } from "@/lib/types";
import { parseCaptions, captionOverlays, MAX_CAPTION_FILE_BYTES } from "@/lib/captions";
import { MAX_TEXT_OVERLAYS } from "@/lib/project";

interface Props {
  recipe: EditRecipe;
  onChange: (patch: Partial<EditRecipe>) => void;
  outputHeight: number;
}

export default function SubtitleControl({ recipe, onChange, outputHeight }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [importedIds, setImportedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const importFile = async (file: File) => {
    setError("");
    setMessage("");
    if (file.size > MAX_CAPTION_FILE_BYTES) {
      setError("Ukuran subtitle maksimum 1 MB.");
      return;
    }
    if (!/\.(srt|vtt)$/i.test(file.name)) {
      setError("Pilih file subtitle .srt atau .vtt.");
      return;
    }
    try {
      const cues = parseCaptions(await file.text());
      if (cues.length === 0) {
        setError("Tidak ada cue subtitle yang valid di file ini.");
        return;
      }
      const room = Math.max(0, MAX_TEXT_OVERLAYS - recipe.textOverlays.length);
      const layers = captionOverlays(cues, outputHeight, room);
      if (layers.length === 0) {
        setError("Batas layer teks sudah tercapai. Hapus beberapa layer sebelum mengimpor subtitle.");
        return;
      }
      setImportedIds(layers.map((layer) => layer.id));
      onChange({ textOverlays: [...recipe.textOverlays, ...layers] });
      setMessage(`${layers.length} cue subtitle ditambahkan ke timeline teks.`);
      if (layers.length < cues.length) setError(`${cues.length - layers.length} cue dilewati karena batas layer teks.`);
    } catch {
      setError("File subtitle tidak dapat dibaca di perangkat ini.");
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const clearImported = () => {
    const ids = new Set(importedIds);
    if (ids.size === 0) return;
    onChange({ textOverlays: recipe.textOverlays.filter((overlay) => !ids.has(overlay.id)) });
    setImportedIds([]);
    setMessage("Subtitle yang diimpor telah dihapus.");
    setError("");
  };

  return (
    <div className="space-y-3">
      <p className="text-xs leading-5 text-[var(--muted)]">
        Impor SRT atau WebVTT. Setiap cue menjadi layer teks bertiming dan ikut pada preview serta ekspor.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => inputRef.current?.click()}>
          <FileUp size={14} aria-hidden="true" /> Impor subtitle
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={clearImported} disabled={importedIds.length === 0}>
          <Trash2 size={14} aria-hidden="true" /> Hapus hasil impor
        </button>
        <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]"><Captions size={14} aria-hidden="true" /> {recipe.textOverlays.filter((layer) => layer.start !== undefined && layer.end !== undefined).length} cue bertiming</span>
      </div>
      <input ref={inputRef} className="hidden" type="file" accept=".srt,.vtt,text/vtt,application/x-subrip" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); }} />
      {message && <p role="status" className="text-xs text-[var(--success)]">{message}</p>}
      {error && <p role="alert" className="text-xs text-[var(--error)]">{error}</p>}
    </div>
  );
}
