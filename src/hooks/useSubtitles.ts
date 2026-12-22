"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_SUBTITLE_STYLE,
  generateSubtitles,
  isSubtitle,
  subtitleFontSize,
  subtitleOverlays,
  type SubtitleProgress,
  type SubtitleSource,
  type SubtitleStyle,
} from "@/lib/ai/subtitles";
import { MAX_TEXT_OVERLAYS } from "@/lib/project";
import type { EditRecipe } from "@/lib/types";
import type { CaptionCue } from "@/lib/captions";

/** Lives in the editor, so closing a panel does not stop a running transcription. */
export function useSubtitles(
  recipe: EditRecipe,
  updateRecipe: (patch: Partial<EditRecipe>) => void,
  sources: SubtitleSource[],
  size: { width: number; height: number }
) {
  const [language, setLanguage] = useState("id");
  const [style, setStyle] = useState<SubtitleStyle>(DEFAULT_SUBTITLE_STYLE);
  const [progress, setProgress] = useState<SubtitleProgress | null>(null);
  const [notice, setNotice] = useState<{ error: boolean; id: string; en: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const streamedCues = useRef<CaptionCue[]>([]);
  // A transcription outlives many renders; it must add to the newest edit.
  const latest = useRef(recipe);
  useEffect(() => {
    latest.current = recipe;
  }, [recipe]);

  const hasSource = sources.length > 0;
  useEffect(() => {
    if (!hasSource) controller.current?.abort();
  }, [hasSource]);
  useEffect(() => () => controller.current?.abort(), []);

  const start = useCallback(async () => {
    if (controller.current || sources.length === 0) return;
    const abort = new AbortController();
    controller.current = abort;
    setNotice(null);
    streamedCues.current = [];
    setProgress({ stage: "model", fraction: 0 });
    try {
      const cues = await generateSubtitles(sources, {
        language,
        signal: abort.signal,
        onProgress: setProgress,
        onCues: (next) => {
          streamedCues.current = [...streamedCues.current, ...next];
          const current = latest.current;
          const others = current.textOverlays.filter((overlay) => !isSubtitle(overlay));
          const added = subtitleOverlays(
            streamedCues.current,
            style,
            size.width,
            size.height,
            MAX_TEXT_OVERLAYS - others.length
          );
          updateRecipe({ textOverlays: [...others, ...added] });
        },
      });
      if (abort.signal.aborted) return;
      if (cues.length === 0) {
        setNotice({ error: true, id: "Tidak ada ucapan yang terdeteksi, atau format audio video ini tidak bisa dibaca perangkat.", en: "No speech was detected, or this device can't read the video's audio format." });
        return;
      }
      const others = latest.current.textOverlays.filter((overlay) => !isSubtitle(overlay));
      const added = subtitleOverlays(cues, style, size.width, size.height, MAX_TEXT_OVERLAYS - others.length);
      updateRecipe({ textOverlays: [...others, ...added] });
      setNotice({ error: false, id: `${added.length} subtitle dibuat. Periksa dan perbaiki teksnya di bawah.`, en: `${added.length} subtitles created. Check and fix the text below.` });
    } catch (error) {
      if (abort.signal.aborted) setNotice({ error: false, id: "Dibatalkan.", en: "Cancelled." });
      else {
        const message = error instanceof Error ? error.message : String(error);
        setNotice({ error: true, id: `Subtitle gagal dibuat: ${message}`, en: `Couldn't create subtitles: ${message}` });
      }
    } finally {
      controller.current = null;
      setProgress(null);
    }
  }, [language, size.height, size.width, sources, style, updateRecipe]);

  const restyle = useCallback(
    (patch: Partial<SubtitleStyle>) => {
      const next = { ...style, ...patch, color: "#ffffff" };
      setStyle(next);
      const overlays = latest.current.textOverlays;
      if (!overlays.some(isSubtitle)) return;
      const fontSize = subtitleFontSize(next, size.width, size.height);
      updateRecipe({
        textOverlays: overlays.map((overlay) =>
          isSubtitle(overlay) ? { ...overlay, color: "#ffffff", y: next.y, fontSize } : overlay
        ),
      });
    },
    [size.height, size.width, style, updateRecipe]
  );

  return {
    language,
    setLanguage,
    style,
    restyle,
    progress,
    notice,
    start,
    cancel: () => controller.current?.abort(),
  };
}
