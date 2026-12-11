"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { ExportResult, isAudioFormat } from "@/lib/types";
import { formatBytes } from "@/lib/utils";
import { isNativeAndroid, saveBlobToAndroidDownloads } from "@/lib/nativeDownloads";
import { useLanguage } from "./LanguageProvider";

interface Props {
  result: ExportResult;
  soundOnCompletion: boolean;
}

export default function DownloadOnlyResult({ result, soundOnCompletion }: Props) {
  const { text } = useLanguage();
  const audioOnly = isAudioFormat(result.format);
  const filename = audioOnly ? "bd-cut-audio" : `bd-cut-${result.width}x${result.height}`;
  const [nativeSaveStatus, setNativeSaveStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!soundOnCompletion) return;
    const audio = new Audio("/sounds/export-complete.mp3");
    audio.play().catch((error) => console.error("Failed to play completion sound:", error));
  }, [soundOnCompletion]);

  return (
    <section className="panel space-y-4 p-5 sm:p-6" aria-labelledby="download-result-title">
      <div>
        <h2 id="download-result-title" className="serif text-3xl leading-tight text-[var(--text)]">
          {text("Hasil siap diunduh", "Your export is ready")}
        </h2>
        <p className="tabular mt-1 text-xs text-[var(--muted)]">
          {result.format.toUpperCase()} · {audioOnly ? text("audio", "audio") : `${result.width} × ${result.height}`} · {formatBytes(result.size)}
        </p>
      </div>

      <a
        href={result.blobUrl}
        download={`${filename}.${result.format}`}
        className="btn btn-primary btn-lg w-full"
        onClick={async (event) => {
          if (!isNativeAndroid()) return;
          event.preventDefault();
          setNativeSaveStatus(text("Menyimpan ke folder Download…", "Saving to Downloads…"));
          try {
            const location = await saveBlobToAndroidDownloads(result.blob, `${filename}.${result.format}`);
            setNativeSaveStatus(text(`Tersimpan di ${location}.`, `Saved to ${location}.`));
          } catch (error) {
            setNativeSaveStatus(error instanceof Error ? error.message : text("Tidak dapat menyimpan hasil.", "Could not save the export."));
          }
        }}
      >
        <Download size={17} aria-hidden="true" />
        {audioOnly ? text("Unduh audio", "Download audio") : text("Unduh video", "Download video")}
      </a>

      {nativeSaveStatus && <p role="status" className="text-xs text-[var(--text-secondary)]">{nativeSaveStatus}</p>}
    </section>
  );
}
