"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { useLanguage } from "./LanguageProvider";
import type { TimelineClip } from "./EditorTimeline";

const HOLD_MS = 300;
const SLOP = 8;

export interface ReorderDrag {
  from: number;
  to: number;
  x: number;
}

/** Long-press a clip, then drag it along a row of small tiles. */
export function useClipReorder(count: number, onMove: (from: number, to: number) => void) {
  const [drag, setDrag] = useState<ReorderDrag | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const cleanup = useRef<() => void>(() => {});
  const move = useRef(onMove);
  useEffect(() => {
    move.current = onMove;
  }, [onMove]);
  useEffect(() => () => cleanup.current(), []);

  const press = useCallback(
    (index: number, event: ReactPointerEvent) => {
      cleanup.current();
      moved.current = false;
      if (count < 2) return;
      const startX = event.clientX;
      const startY = event.clientY;
      let current: ReorderDrag | null = null;

      const target = (x: number) => {
        const tiles = [...(stripRef.current?.querySelectorAll<HTMLElement>("[data-tile]") ?? [])];
        if (tiles.length === 0) return index;
        const distance = (tile: HTMLElement) => {
          const box = tile.getBoundingClientRect();
          return Math.abs(x - (box.left + box.width / 2));
        };
        let best = 0;
        tiles.forEach((tile, i) => {
          if (distance(tile) < distance(tiles[best]!)) best = i;
        });
        return best;
      };
      const timer = window.setTimeout(() => {
        moved.current = true;
        current = { from: index, to: index, x: startX };
        setDrag(current);
        navigator.vibrate?.(20);
      }, HOLD_MS);
      const onPointerMove = (e: PointerEvent) => {
        if (!current) {
          // Moving before the hold is up means the user is scrolling.
          if (Math.hypot(e.clientX - startX, e.clientY - startY) > SLOP) end();
          return;
        }
        // Scroll the row when the finger reaches its edge.
        const strip = stripRef.current;
        if (strip) {
          const box = strip.getBoundingClientRect();
          if (e.clientX < box.left + 40) strip.scrollLeft -= 12;
          else if (e.clientX > box.right - 40) strip.scrollLeft += 12;
        }
        current = { from: index, to: target(e.clientX), x: e.clientX };
        setDrag(current);
      };
      const onTouchMove = (e: TouchEvent) => {
        if (current) e.preventDefault();
      };
      const onPointerUp = () => {
        if (current && current.to !== current.from) move.current(current.from, current.to);
        end();
      };
      const end = () => {
        window.clearTimeout(timer);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", end);
        window.removeEventListener("touchmove", onTouchMove);
        current = null;
        setDrag(null);
      };
      cleanup.current = end;
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", end);
      window.addEventListener("touchmove", onTouchMove, { passive: false });
    },
    [count]
  );

  /** True once after a long press, so it does not also count as a tap. */
  const consumeClick = useCallback(() => {
    const was = moved.current;
    moved.current = false;
    return was;
  }, []);

  return { drag, press, consumeClick, stripRef };
}

function Thumb({ file }: { file?: File }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return;
    const next = URL.createObjectURL(file);
    // The object URL's lifetime is this effect's (revoked on cleanup).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url ? <video src={`${url}#t=0.1`} preload="metadata" muted playsInline /> : null;
}

export function ReorderStrip({ clips, drag, stripRef }: { clips: TimelineClip[]; drag: ReorderDrag; stripRef: RefObject<HTMLDivElement | null> }) {
  const { text } = useLanguage();
  const order = clips.map((clip, index) => ({ clip, index }));
  const [lifted] = order.splice(drag.from, 1);
  if (lifted) order.splice(drag.to, 0, lifted);
  return (
    <div ref={stripRef} className="bd-reorder" role="group" aria-label={text("Ubah urutan klip", "Reorder clips")}>
      {order.map(({ clip, index }, position) => (
        <div key={clip.id} data-tile className={index === drag.from ? "bd-reorder-tile is-lifted" : "bd-reorder-tile"}>
          <Thumb file={clip.file} />
          <span>{position + 1}</span>
        </div>
      ))}
    </div>
  );
}
