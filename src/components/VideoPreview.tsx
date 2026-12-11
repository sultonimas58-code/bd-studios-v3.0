/* eslint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/no-noninteractive-element-interactions */
"use client";

import { useEffect, useRef, useState, useCallback, RefObject } from "react";
import { EditRecipe, TextOverlay, TimelineTrack, MultiTrackEditorState, OverlayPosition } from "@/lib/types";
import CropOverlay from "./CropOverlay";
import type { CropRect } from "@/lib/crop";
import { outputFrame, SAFE_AREAS } from "@/lib/framing";
import { cn } from "@/lib/utils";
import { resolveOutputSize } from "@/lib/ffmpegArgs";
import { Camera, Columns2, Grid3x3, Frame, SquareDashed, Maximize2, Minimize2 } from "lucide-react";
import ComparisonPreview from "./ComparisonPreview";
import DraggableTextOverlays from "./DraggableTextOverlays";
import { trackFeature } from "@/lib/featureTelemetry";
import { isNativeAndroid, saveBlobToAndroidDownloads } from "@/lib/nativeDownloads";

interface Props {
  file: File | null;
  recipe?: EditRecipe;
  videoRef: RefObject<HTMLVideoElement | null>;
  selectedTextId?: string | null;
  onSelectText?: (id: string | null) => void;
  onUpdateText?: (id: string, updates: Partial<TextOverlay>) => void;
  imageOverlay?: { file: File; position: OverlayPosition; size: number; opacity: number; x: number; y: number } | null;
  onImageOverlayPositionChange?: (x: number, y: number) => void;
  // Phase 1 MVP: Multi-track support
  multiTrackState?: MultiTrackEditorState | null;
  multiTrackVideoRefs?: Record<string, RefObject<HTMLVideoElement | null>>;
  /** While the Crop section is open: the crop box to draw, and where its changes go. */
  cropEditor?: { ratio: number | null; onChange: (crop: CropRect) => void } | null;
}

export default function VideoPreview({
  file,
  recipe,
  videoRef,
  selectedTextId = null,
  onSelectText,
  onUpdateText,
  imageOverlay = null,
  onImageOverlayPositionChange,
  multiTrackState,
  multiTrackVideoRefs,
  cropEditor = null,
}: Props) {
  const lastId = useRef(0);
  const urlRef = useRef<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showOverlay, setShowOverlay] = useState(false);
  const [showComparison, setShowComparison] = useState(false);
  const [showGridOverlay, setShowGridOverlay] = useState(false);
  // Preview-only: never part of the edit, so it can't reach the export.
  const [showSafeArea, setShowSafeArea] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [sourceRatio, setSourceRatio] = useState(16 / 9);
  const [containerDimensions, setContainerDimensions] = useState({
    width: 0,
    height: 0,
  });
  const previewContainerRef = useRef<HTMLDivElement>(null);
  const imageDragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);
  const [imageOverlayUrl, setImageOverlayUrl] = useState<{ file: File; url: string; aspectRatio: number } | null>(null);
  const onLoadedRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(document.fullscreenElement === previewContainerRef.current);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    const container = previewContainerRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement === container) await document.exitFullscreen();
      else if (container.requestFullscreen) await container.requestFullscreen();
    } catch (error) {
      console.warn("Fullscreen preview is unavailable in this browser.", error);
    }
  }, []);
  
  // Phase 1 MVP: Multi-track URL management
  const multiTrackUrlRefs = useRef<Record<string, string | null>>({});

  const handleGrabFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.readyState < 2) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      canvas.toBlob((blob) => {
        if (!blob) return;

      const totalSec = Math.floor(video.currentTime);
      const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
        const secs = String(totalSec % 60).padStart(2, "0");
        const filename = `frame-${mins}m${secs}s.png`;

        if (isNativeAndroid()) {
          void saveBlobToAndroidDownloads(blob, filename).catch((error) => {
            console.error("Could not save the video frame:", error);
          });
          return;
        }

        const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }, [videoRef]);

  useEffect(() => {
    if (!file) return;

    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    // Part of the same object-URL/video-element imperative lifecycle below
    // (video.src, video.load()), not a derivable value.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsLoading(true);
    const id = ++lastId.current;
    const url = URL.createObjectURL(file);

    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
    }
    urlRef.current = url;

    const video = videoRef.current;
    if (!video) return;

    video.src = url;
    video.load();

    const handleLoaded = () => {
      if (lastId.current !== id) return;
      video.play().catch(() => {});
    };

    onLoadedRef.current = handleLoaded;

    video.addEventListener("loadeddata", handleLoaded);

    return () => {
      if (onLoadedRef.current) {
        video.removeEventListener("loadeddata", onLoadedRef.current);
        onLoadedRef.current = null;
      }

      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }

      if (urlRef.current === url) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  }, [file, videoRef]);

  // Phase 1 MVP: Setup multi-track video sources
  useEffect(() => {
    if (!multiTrackState || !multiTrackVideoRefs) return;

    multiTrackState.timelineTracks.forEach((track) => {
      if (track.type !== "video" || !track.source) return;

      const videoRef = multiTrackVideoRefs[track.id];
      if (!videoRef?.current) return;

      // Cleanup old URL
      if (multiTrackUrlRefs.current[track.id]) {
        URL.revokeObjectURL(multiTrackUrlRefs.current[track.id]!);
      }

      // Create new URL and load
      const url = URL.createObjectURL(track.source);
      multiTrackUrlRefs.current[track.id] = url;
      videoRef.current.src = url;
      videoRef.current.load();

      // Auto-play for preview
      videoRef.current.play().catch(() => {});
    });

    return () => {
      // Cleanup URLs on unmount
      Object.values(multiTrackUrlRefs.current).forEach((url) => {
        if (url) URL.revokeObjectURL(url);
      });
      multiTrackUrlRefs.current = {};
    };
  }, [multiTrackState, multiTrackVideoRefs]);

  // Narrow dependencies: these used to re-run on every recipe change (every
  // slider tick), re-assigning the same values on the media element.
  const keepAudio = recipe?.keepAudio;
  const speed = recipe?.speed;
  useEffect(() => {
    if (!videoRef.current || keepAudio === undefined) return;
    videoRef.current.muted = !keepAudio;
  }, [keepAudio, videoRef]);

  useEffect(() => {
    if (!videoRef.current || speed === undefined) return;
    videoRef.current.playbackRate = speed;
  }, [speed, videoRef]);

  /**
   * Track preview container dimensions for text overlay positioning.
   * ResizeObserver also catches layout-driven size changes (sidebar, panel
   * expansion) that a window `resize` listener missed, and the guard skips
   * re-renders when the size hasn't meaningfully changed.
   */
  useEffect(() => {
    const el = previewContainerRef.current;
    if (!el) return;

    let last = { width: -1, height: -1 };
    const update = (width: number, height: number) => {
      if (Math.abs(last.width - width) < 1 && Math.abs(last.height - height) < 1) return;
      last = { width, height };
      setContainerDimensions(last);
    };

    const rect = el.getBoundingClientRect();
    update(rect.width, rect.height);

    if (typeof ResizeObserver === "undefined") {
      const onResize = () => {
        const r = el.getBoundingClientRect();
        update(r.width, r.height);
      };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    const observer = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) update(box.width, box.height);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [file]);

  // The output frame inside the viewer, shared by the framing overlay and
  // the safe-area guides (src/lib/framing.ts).
  const frame = recipe ? outputFrame(recipe, sourceRatio) : null;
  const overlay = showOverlay ? frame : null;
  const inset = (value: string) => parseFloat(value) / 100;
  const frameWidth = frame ? containerDimensions.width * (1 - inset(frame.left) - inset(frame.right)) : 0;
  const frameHeight = frame ? containerDimensions.height * (1 - inset(frame.top) - inset(frame.bottom)) : 0;
  const imagePreviewWidth = recipe && frameWidth > 0 && imageOverlay ? imageOverlay.size * (frameWidth / resolveOutputSize(recipe).width) : 0;
  const currentImageOverlayUrl = imageOverlay && imageOverlayUrl && imageOverlayUrl.file === imageOverlay.file
    ? imageOverlayUrl.url
    : null;
  const imageAspectRatio = imageOverlay && imageOverlayUrl?.file === imageOverlay.file ? imageOverlayUrl.aspectRatio : 1;
  const imagePreviewHeight = imagePreviewWidth * imageAspectRatio;
  const clampCenterPercent = (position: number, size: number, frameSize: number) => {
    const halfSizePercent = frameSize > 0 ? Math.min(50, (size / frameSize) * 50) : 50;
    return Math.max(halfSizePercent, Math.min(100 - halfSizePercent, position));
  };
  const imageCenterX = imageOverlay ? clampCenterPercent(imageOverlay.x, imagePreviewWidth, frameWidth) : 50;
  const imageCenterY = imageOverlay ? clampCenterPercent(imageOverlay.y, imagePreviewHeight, frameHeight) : 50;

  useEffect(() => {
    if (!imageOverlay?.file) return;
    const url = URL.createObjectURL(imageOverlay.file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- This effect owns the object URL lifecycle.
    setImageOverlayUrl({ file: imageOverlay.file, url, aspectRatio: 1 });
    return () => URL.revokeObjectURL(url);
  }, [imageOverlay?.file]);

  const handleImagePointerDown = (e: React.PointerEvent<HTMLImageElement>) => {
    if (!imageOverlay || !onImageOverlayPositionChange) return;
    e.preventDefault();
    e.stopPropagation();
    const frameRect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!frameRect) return;
    const imageRect = e.currentTarget.getBoundingClientRect();
    const renderedCenterX = imageRect.left - frameRect.left + imageRect.width / 2;
    const renderedCenterY = imageRect.top - frameRect.top + imageRect.height / 2;
    imageDragRef.current = {
      pointerId: e.pointerId,
      offsetX: e.clientX - frameRect.left - renderedCenterX,
      offsetY: e.clientY - frameRect.top - renderedCenterY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleImagePointerMove = (e: React.PointerEvent<HTMLImageElement>) => {
    const drag = imageDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !imageOverlay || !onImageOverlayPositionChange) return;
    const frameRect = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!frameRect || frameRect.width <= 0 || frameRect.height <= 0) return;
    const imageRect = e.currentTarget.getBoundingClientRect();
    const imageWidth = imageRect.width;
    const imageHeight = imageRect.height;
    const centerX = e.clientX - frameRect.left - drag.offsetX;
    const centerY = e.clientY - frameRect.top - drag.offsetY;
    const minX = Math.min(50, (imageWidth / 2 / frameRect.width) * 100);
    const maxX = Math.max(50, 100 - minX);
    const minY = Math.min(50, (imageHeight / 2 / frameRect.height) * 100);
    const maxY = Math.max(50, 100 - minY);
    onImageOverlayPositionChange(
      Math.max(minX, Math.min(maxX, (centerX / frameRect.width) * 100)),
      Math.max(minY, Math.min(maxY, (centerY / frameRect.height) * 100)),
    );
  };

  const handleImagePointerEnd = (e: React.PointerEvent<HTMLImageElement>) => {
    if (imageDragRef.current?.pointerId !== e.pointerId) return;
    imageDragRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  if (!file) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.code === "Space") {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      const video = videoRef.current;
      if (video) {
        e.preventDefault(); // Prevent default page scroll
        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }
    }
  };

  // Pressed state comes from `.btn[aria-pressed="true"]` (warm brown outline).
  const toolButton = (pressed: boolean) => cn("btn btn-sm", pressed ? "btn-secondary" : "btn-ghost");

  return (
    <>
      <div
        ref={previewContainerRef}
        role="group"
        // The frame wipes open once when a video is first shown (clip-path on
        // this wrapper only; the <video> itself is never animated).
        className="frame-reveal relative aspect-video w-full overflow-hidden rounded-[4px] border border-[var(--viewer-frame)] bg-[var(--viewer)]"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        aria-label="Video preview (press Space to play/pause)"
      >
        {isLoading && (
          <div
            className="absolute inset-0 flex items-center justify-center text-xs text-white/60"
            role="status"
          >
            Loading preview…
          </div>
        )}
        {/* The video itself is never transitioned or animated. */}
        <video
          ref={videoRef}
          controls
          className={cn("w-full h-full object-contain", isLoading && "invisible")}
          style={{
            filter: recipe
              ? `brightness(${1 + (recipe.brightness ?? 0)}) contrast(${recipe.contrast ?? 1}) saturate(${recipe.saturation ?? 1})`
              : undefined,
          }}
          onLoadedData={(e) => {
            const { videoWidth, videoHeight } = e.currentTarget;
            if (videoWidth > 0 && videoHeight > 0) setSourceRatio(videoWidth / videoHeight);
            setIsLoading(false);
          }}
          playsInline
          muted={!recipe?.keepAudio}
        >
          <track kind="captions" />
        </video>

        {/* Phase 1 MVP: Multi-track overlay rendering */}
        {multiTrackState && multiTrackVideoRefs && multiTrackState.timelineTracks.length > 1 && (
          <div className="absolute inset-0 pointer-events-none" role="region" aria-label="Multi-track overlay layers">
            {multiTrackState.timelineTracks
              .filter((track) => track.visible && track.type === "video" && track.source && track.zIndex > 0)
              .sort((a, b) => a.zIndex - b.zIndex)
              .map((track) => {
                const videoRef = multiTrackVideoRefs[track.id];
                if (!videoRef) return null;

                return (
                  <video
                    key={track.id}
                    ref={videoRef}
                    className="absolute"
                    style={{
                      left: track.position.x === -1 ? "50%" : `${track.position.x}px`,
                      top: track.position.y === -1 ? "50%" : `${track.position.y}px`,
                      width: `${track.scale * 100}%`,
                      height: "auto",
                      opacity: track.opacity / 100,
                      transform:
                        track.position.x === -1 && track.position.y === -1
                          ? "translate(-50%, -50%)"
                          : "none",
                      zIndex: track.zIndex,
                    }}
                    muted
                    playsInline
                  >
                    <track kind="captions" />
                  </video>
                );
              })}
          </div>
        )}

        {cropEditor && recipe && (
          <CropOverlay crop={recipe.crop} ratio={cropEditor.ratio} sourceRatio={sourceRatio} onChange={cropEditor.onChange} />
        )}

        {/* Letterbox / Crop overlay */}
        {overlay && !cropEditor && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            {overlay.mode === "fit" ? (
              // Letterbox: the bars the output will add
              <>
                <div className="absolute left-0 right-0 top-0 bg-black/70" style={{ height: overlay.top }} />
                <div className="absolute left-0 right-0 bottom-0 bg-black/70" style={{ height: overlay.bottom }} />
                <div className="absolute top-0 bottom-0 left-0 bg-black/70" style={{ width: overlay.left }} />
                <div className="absolute top-0 bottom-0 right-0 bg-black/70" style={{ width: overlay.right }} />
              </>
            ) : (
              // Fill/crop: dim what will be cropped, outline what survives
              <>
                <div className="absolute left-0 right-0 top-0 bg-black/60" style={{ height: overlay.top }} />
                <div className="absolute left-0 right-0 bottom-0 bg-black/60" style={{ height: overlay.bottom }} />
                <div className="absolute top-0 bottom-0 left-0 bg-black/60" style={{ width: overlay.left }} />
                <div className="absolute top-0 bottom-0 right-0 bg-black/60" style={{ width: overlay.right }} />
                <div
                  className="absolute border border-dashed border-white/80"
                  style={{
                    top: overlay.top,
                    bottom: overlay.bottom,
                    left: overlay.left,
                    right: overlay.right,
                  }}
                />
              </>
            )}
          </div>
        )}

        {/* Safe-area guides inside the output frame (preview only) */}
        {showSafeArea && frame && (
          <div
            className="pointer-events-none absolute"
            style={{ top: frame.top, bottom: frame.bottom, left: frame.left, right: frame.right }}
            aria-hidden="true"
            data-testid="safe-area-guides"
          >
            {SAFE_AREAS.map((area) => (
              <div key={area.label} className="absolute border border-dashed border-amber-300/80" style={{ inset: area.inset }}>
                <span className="absolute left-1 top-0.5 text-[10px] leading-none text-amber-200/90">{area.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* 3x3 Grid Overlay */}
        {showGridOverlay && (
          <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
            <div className="absolute top-0 bottom-0 left-1/3 border-l border-white/40" />
            <div className="absolute top-0 bottom-0 right-1/3 border-l border-white/40" />
            <div className="absolute left-0 right-0 top-1/3 border-t border-white/40" />
            <div className="absolute left-0 right-0 bottom-1/3 border-t border-white/40" />
          </div>
        )}

        {/* Draggable Text Overlays, placed and sized within the output frame as the export draws them */}
        {recipe && frame && !isLoading && containerDimensions.width > 0 && (() => {
          return (
            <div
              className="pointer-events-none absolute"
              style={{ top: frame.top, bottom: frame.bottom, left: frame.left, right: frame.right }}
            >
              <DraggableTextOverlays
                recipe={recipe}
                containerWidth={frameWidth}
                containerHeight={frameHeight}
                scale={frameWidth / resolveOutputSize(recipe).width}
                videoRef={videoRef}
                selectedTextId={selectedTextId ?? null}
                onSelectText={onSelectText || (() => {})}
                onUpdateText={onUpdateText || (() => {})}
              />
            </div>
          );
        })()}

        {imageOverlay && currentImageOverlayUrl && frame && !isLoading && frameWidth > 0 && frameHeight > 0 && (
          <div className="pointer-events-none absolute overflow-hidden" style={{ top: frame.top, bottom: frame.bottom, left: frame.left, right: frame.right }}>
            <img
              src={currentImageOverlayUrl}
              alt="Overlay"
              draggable={false}
              onLoad={(e) => {
                const ratio = e.currentTarget.naturalWidth > 0 ? e.currentTarget.naturalHeight / e.currentTarget.naturalWidth : 1;
                setImageOverlayUrl((current) => current?.file === imageOverlay.file ? { ...current, aspectRatio: ratio } : current);
              }}
              onPointerDown={handleImagePointerDown}
              onPointerMove={handleImagePointerMove}
              onPointerUp={handleImagePointerEnd}
              onPointerCancel={handleImagePointerEnd}
              className="pointer-events-auto absolute cursor-move select-none"
              style={{
                left: `${imageCenterX}%`, top: `${imageCenterY}%`, transform: "translate(-50%, -50%)",
                width: imagePreviewWidth, maxWidth: "none", height: "auto", opacity: imageOverlay.opacity / 100,
                touchAction: "none", userSelect: "none",
              }}
              data-testid="image-overlay-preview"
              aria-label="Drag image overlay to position"
            />
          </div>
        )}
      </div>

      {/* Viewer toolbar: below the picture so controls never cover the video. */}
      {!isLoading && (
        <div role="toolbar" aria-label="Preview tools" className="mt-3 flex flex-wrap items-center gap-1.5">
          {recipe && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (!showOverlay) trackFeature("preview_tool", "framing_guide");
                  setShowOverlay((v) => !v);
                }}
                className={toolButton(showOverlay)}
                aria-pressed={showOverlay}
                title="Show how the output frame crops or letterboxes the video"
              >
                <Frame size={14} aria-hidden="true" />
                Framing guide
              </button>
              <button
                type="button"
                onClick={() => {
                  trackFeature("safe_area", showSafeArea ? "hide" : "show");
                  setShowSafeArea((v) => !v);
                }}
                className={toolButton(showSafeArea)}
                aria-pressed={showSafeArea}
                title="Show 90% and 80% safe areas inside the output frame (not exported)"
              >
                <SquareDashed size={14} aria-hidden="true" />
                Safe area
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!showGridOverlay) trackFeature("preview_tool", "grid");
                  setShowGridOverlay((v) => !v);
                }}
                className={toolButton(showGridOverlay)}
                aria-pressed={showGridOverlay}
                title="Rule-of-thirds grid"
              >
                <Grid3x3 size={14} aria-hidden="true" />
                Grid
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!showComparison) trackFeature("preview_tool", "compare");
                  setShowComparison((v) => !v);
                }}
                className={toolButton(showComparison)}
                aria-pressed={showComparison}
                title="Compare the original with your adjustments side by side"
              >
                <Columns2 size={14} aria-hidden="true" />
                Compare
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="btn btn-ghost btn-sm"
            aria-label={isFullscreen ? "Kembali ke ukuran normal" : "Layar penuh"}
            title={isFullscreen ? "Kembali ke ukuran normal" : "Layar penuh"}
          >
            {isFullscreen ? <Minimize2 size={14} aria-hidden="true" /> : <Maximize2 size={14} aria-hidden="true" />}
            {isFullscreen ? "Keluar layar penuh" : "Layar penuh"}
          </button>
          <button
            type="button"
            onClick={() => {
              trackFeature("preview_tool", "save_frame");
              handleGrabFrame();
            }}
            className="btn btn-ghost btn-sm ml-auto"
            title="Download the current frame as a PNG"
          >
            <Camera size={14} aria-hidden="true" />
            Save frame
          </button>
        </div>
      )}

      {showComparison && file && (
        <div className="mt-4">
          <ComparisonPreview file={file} recipe={recipe} videoRef={videoRef} />
        </div>
      )}
    </>
  );
}
