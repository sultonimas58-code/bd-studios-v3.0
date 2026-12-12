"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Scissors } from "lucide-react";
import { cn, formatDuration } from "@/lib/utils";
import { useLanguage } from "./LanguageProvider";

interface Props {
  file: File | null;
  duration: number;
  currentTime: number;
  trimStart: number;
  trimEnd: number | null;
  onSeek: (time: number) => void;
  onTrimChange: (trimStart: number, trimEnd: number | null) => void;
  /** Filmstrip generation is heavy on device: keep it off until the clip is ready. */
  enabled?: boolean;
}

const FRAME_COUNT = 8;

/** Extracts evenly spaced frames from the clip for the filmstrip. */
function useFilmstrip(file: File | null, duration: number, enabled: boolean) {
  const [frames, setFrames] = useState<string[]>([]);

  useEffect(() => {
    // A new file starts with an empty filmstrip.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFrames([]);
    if (!file || !enabled || !(duration > 0)) return;

    let cancelled = false;
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;

    const grab = (time: number) =>
      new Promise<string | null>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener("seeked", onSeeked);
          try {
            const canvas = document.createElement("canvas");
            const ratio = video.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
            canvas.width = 160;
            canvas.height = Math.max(2, Math.round(160 / ratio));
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL("image/jpeg", 0.6));
          } catch {
            resolve(null);
          }
        };
        video.addEventListener("seeked", onSeeked, { once: true });
        video.currentTime = Math.min(Math.max(time, 0), Math.max(duration - 0.05, 0));
      });

    (async () => {
      await new Promise<void>((resolve) => {
        video.onloadedmetadata = () => resolve();
        video.onerror = () => resolve();
      });
      const out: string[] = [];
      for (let i = 0; i < FRAME_COUNT; i += 1) {
        if (cancelled) break;
        const frame = await grab(((i + 0.5) / FRAME_COUNT) * duration);
        if (frame) out.push(frame);
      }
      if (!cancelled) setFrames(out);
    })();

    return () => {
      cancelled = true;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
    };
  }, [file, duration, enabled]);

  return frames;
}

export default function EditorTimeline({
  file,
  duration,
  currentTime,
  trimStart,
  trimEnd,
  onSeek,
  onTrimChange,
  enabled = true,
}: Props) {
  const { text } = useLanguage();
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState<"seek" | "start" | "end" | null>(null);
  const frames = useFilmstrip(file, duration, enabled && !!file);

  const end = trimEnd ?? duration;
  const total = duration > 0 ? duration : 0;

  const timeFromClientX = useCallback(
    (clientX: number) => {
      const el = trackRef.current;
      if (!el || total <= 0) return 0;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
      return ratio * total;
    },
    [total]
  );

  const applyDrag = useCallback(
    (clientX: number) => {
      const time = timeFromClientX(clientX);
      if (dragging === "start") {
        const nextStart = Math.min(time, Math.max(end - 0.1, 0));
        onTrimChange(nextStart, trimEnd);
        onSeek(nextStart);
      } else if (dragging === "end") {
        const nextEnd = Math.max(time, trimStart + 0.1);
        onTrimChange(trimStart, nextEnd >= total - 0.05 ? null : nextEnd);
        onSeek(nextEnd);
      } else {
        onSeek(Math.min(Math.max(time, trimStart), end));
      }
    },
    [dragging, end, onSeek, onTrimChange, timeFromClientX, total, trimEnd, trimStart]
  );

  useEffect(() => {
    if (!dragging) return;
    const move = (event: PointerEvent) => applyDrag(event.clientX);
    const up = () => setDragging(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [applyDrag, dragging]);

  if (!file) return null;

  const pct = (value: number) => (total > 0 ? Math.min(Math.max((value / total) * 100, 0), 100) : 0);
  const playhead = pct(Math.min(Math.max(currentTime, 0), total || 0));

  return (
    <section aria-label={text("Timeline", "Timeline")} className="bd-timeline">
      <div className="bd-timeline-head">
        <span className="bd-timeline-title">
          <Scissors size={13} aria-hidden="true" /> {text("Timeline", "Timeline")}
        </span>
        <span className="bd-timeline-time">
          {formatDuration(Math.min(currentTime, total))} / {formatDuration(total)}
        </span>
      </div>

      <div
        ref={trackRef}
        className="bd-timeline-track"
        role="slider"
        tabIndex={0}
        aria-label={text("Posisi pemutaran", "Playback position")}
        aria-valuemin={0}
        aria-valuemax={Math.round(total * 10) / 10}
        aria-valuenow={Math.round(Math.min(currentTime, total) * 10) / 10}
        onPointerDown={(event) => {
          setDragging("seek");
          applyDrag(event.clientX);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") onSeek(Math.min(currentTime + 1, end));
          if (event.key === "ArrowLeft") onSeek(Math.max(currentTime - 1, 0));
        }}
      >
        <div className="bd-timeline-frames" aria-hidden="true">
          {frames.length > 0 ? (
            frames.map((frame, index) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={index} src={frame} alt="" draggable={false} />
            ))
          ) : (
            <span className="bd-timeline-placeholder">
              {enabled ? text("Menyiapkan pratinjau…", "Preparing preview…") : text("Timeline", "Timeline")}
            </span>
          )}
        </div>

        <div className="bd-timeline-dim" style={{ left: 0, width: `${pct(trimStart)}%` }} aria-hidden="true" />
        <div
          className="bd-timeline-dim"
          style={{ right: 0, width: `${100 - pct(end)}%` }}
          aria-hidden="true"
        />

        <button
          type="button"
          className={cn("bd-timeline-handle", dragging === "start" && "is-active")}
          style={{ left: `${pct(trimStart)}%` }}
          aria-label={text("Geser awal trim", "Drag trim start")}
          onPointerDown={(event) => {
            event.stopPropagation();
            setDragging("start");
          }}
        />
        <button
          type="button"
          className={cn("bd-timeline-handle", dragging === "end" && "is-active")}
          style={{ left: `${pct(end)}%` }}
          aria-label={text("Geser akhir trim", "Drag trim end")}
          onPointerDown={(event) => {
            event.stopPropagation();
            setDragging("end");
          }}
        />

        <div className="bd-timeline-playhead" style={{ left: `${playhead}%` }} aria-hidden="true" />
      </div>
    </section>
  );
}
