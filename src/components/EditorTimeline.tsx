"use client";

import { useCallback, useEffect, useState, type PointerEvent, type RefObject, type KeyboardEvent } from "react";
import { Film, LoaderCircle } from "lucide-react";
import type { TimelineFrames } from "@/hooks/useTimelineFrames";
import { useLanguage } from "./LanguageProvider";

interface Props {
  file: File;
  duration: number;
  frames: TimelineFrames;
  videoRef: RefObject<HTMLVideoElement | null>;
  trimStart: number;
  trimEnd: number | null;
  onSeek: (seconds: number) => void;
}

function clock(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const minutes = Math.floor(safe / 60);
  const remainder = (safe % 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${remainder}`;
}

export default function EditorTimeline({ file, duration, frames, videoRef, trimStart, trimEnd, onSeek }: Props) {
  const { text } = useLanguage();
  const [playhead, setPlayhead] = useState(0);
  const end = trimEnd ?? duration;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const sync = () => setPlayhead(Number.isFinite(video.currentTime) ? video.currentTime : 0);
    sync();
    video.addEventListener("timeupdate", sync);
    video.addEventListener("seeked", sync);
    video.addEventListener("loadedmetadata", sync);
    return () => {
      video.removeEventListener("timeupdate", sync);
      video.removeEventListener("seeked", sync);
      video.removeEventListener("loadedmetadata", sync);
    };
  }, [file, videoRef]);

  const seekAt = useCallback((clientX: number, element: HTMLElement) => {
    if (duration <= 0) return;
    const rect = element.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(ratio * duration);
  }, [duration, onSeek]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    seekAt(event.clientX, event.currentTarget);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) seekAt(event.clientX, event.currentTarget);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      onSeek(Math.max(0, playhead - (event.shiftKey ? 1 : 0.1)));
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      onSeek(Math.min(duration, playhead + (event.shiftKey ? 1 : 0.1)));
    } else if (event.key === "Home") {
      event.preventDefault();
      onSeek(0);
    } else if (event.key === "End") {
      event.preventDefault();
      onSeek(duration);
    }
  };

  const progress = duration > 0 ? Math.min(100, Math.max(0, (playhead / duration) * 100)) : 0;
  const trimmedLeft = duration > 0 ? Math.min(100, Math.max(0, (trimStart / duration) * 100)) : 0;
  const trimmedRight = duration > 0 ? Math.min(100, Math.max(0, ((duration - end) / duration) * 100)) : 0;

  return (
    <section className="bd-timeline-panel" aria-label={text("Timeline video", "Video timeline")}>
      <div className="bd-timeline-heading">
        <div className="bd-timeline-file">
          <Film size={16} aria-hidden="true" />
          <span title={file.name}>{file.name}</span>
        </div>
        <div className="bd-timeline-times tabular" aria-live="off">
          <span>{clock(playhead)}</span><span className="bd-timeline-separator">/</span><span>{clock(duration)}</span>
        </div>
      </div>

      <div
        className="bd-timeline-track"
        role="slider"
        aria-label={text("Posisi playhead pada timeline", "Timeline playhead position")}
        aria-valuemin={0}
        aria-valuemax={duration}
        aria-valuenow={Math.min(duration, Math.max(0, playhead))}
        aria-valuetext={`${clock(playhead)} / ${clock(duration)}`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onKeyDown={onKeyDown}
        onClick={(event) => seekAt(event.clientX, event.currentTarget)}
      >
        {frames.times.length > 0 ? (
          <div className="bd-timeline-filmstrip" aria-hidden="true">
            {frames.times.map((time, index) => {
              const frame = frames.frames[index];
              return frame ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={`${time}-${index}`} src={frame.url} alt="" draggable={false} />
              ) : <div key={`${time}-${index}`} className="bd-timeline-frame-placeholder" />;
            })}
          </div>
        ) : (
          <div className="bd-timeline-empty" aria-hidden="true">
            {frames.status === "loading" ? <LoaderCircle className="animate-spin" size={17} /> : <Film size={17} />}
            <span>{frames.status === "loading" ? text("Menyiapkan thumbnail…", "Preparing thumbnails…") : text("Klip video", "Video clip")}</span>
          </div>
        )}
        <div className="bd-timeline-trimmed-left" style={{ width: `${trimmedLeft}%` }} aria-hidden="true" />
        <div className="bd-timeline-trimmed-right" style={{ width: `${trimmedRight}%` }} aria-hidden="true" />
        <div className="bd-timeline-kept" style={{ left: `${trimmedLeft}%`, right: `${trimmedRight}%` }} aria-hidden="true" />
        <div className="bd-timeline-playhead" style={{ left: `${progress}%` }} aria-hidden="true"><span /></div>
      </div>

      <div className="bd-timeline-footer">
        <span>{text("Klip aktif", "Active clip")}</span>
        <span>{frames.status === "ready" ? text("Thumbnail siap", "Thumbnails ready") : frames.status === "unavailable" ? text("Preview tetap tersedia", "Preview remains available") : text("Ketuk timeline untuk mencari posisi", "Tap the timeline to seek")}</span>
      </div>
    </section>
  );
}
