"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { AiLayer } from "@/lib/ai/aiLayers";
import { loadLocalModel, type LocalModelId } from "@/lib/ai/localModels";
import { COCO_LABELS, decodeYolo, decodeYunet, matteSize, MODEL_SIZE, SKELETON, toPlanar, type Detection } from "@/lib/ai/vision";
import { interpolateRife } from "@/lib/ai/rife";

interface Props {
  videoRef: RefObject<HTMLVideoElement | null>;
  layers: AiLayer[];
  /** The video element's own style, so the drawing lines up with the picture. */
  style: CSSProperties;
}

const VISION = new Set(["yolo", "pose", "face", "modnet"]);
/** Longest side of the drawing surface; enough for a preview. */
const MAX_SIDE = 960;

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: canvas.getContext("2d", { willReadFrequently: true })! };
}

async function drawLayer(layer: AiLayer, frame: HTMLCanvasElement, out: CanvasRenderingContext2D, paused: boolean) {
  const ort = await import("onnxruntime-web/webgpu");
  const model = await loadLocalModel(layer.kind as LocalModelId);
  const { width, height } = frame;
  out.globalAlpha = layer.opacity / 100;

  if (layer.kind === "modnet") {
    if (!paused) return;
    const size = matteSize(width, height);
    const small = surface(size.width, size.height);
    small.context.drawImage(frame, 0, 0, size.width, size.height);
    const pixels = small.context.getImageData(0, 0, size.width, size.height).data;
    const input = new ort.Tensor("float32", toPlanar(pixels, size.width, size.height, (v) => v / 127.5 - 1), [1, 3, size.height, size.width]);
    const alpha = (await model.run({ input })).output!.data as Float32Array;
    const mask = surface(size.width, size.height);
    const image = mask.context.createImageData(size.width, size.height);
    for (let i = 0; i < alpha.length; i += 1) image.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, alpha[i]!)) * 255);
    mask.context.putImageData(image, 0, 0);
    const person = surface(width, height);
    person.context.drawImage(frame, 0, 0);
    person.context.globalCompositeOperation = "destination-in";
    person.context.drawImage(mask.canvas, 0, 0, width, height);
    const result = surface(width, height);
    result.context.fillStyle = String(layer.params.background ?? "#00b140");
    result.context.fillRect(0, 0, width, height);
    result.context.drawImage(person.canvas, 0, 0);
    out.drawImage(result.canvas, 0, 0);
    return;
  }

  const scale = MODEL_SIZE / Math.max(width, height);
  const boxed = surface(MODEL_SIZE, MODEL_SIZE);
  boxed.context.fillStyle = "#000";
  boxed.context.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE);
  boxed.context.drawImage(frame, 0, 0, width * scale, height * scale);
  const pixels = boxed.context.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data;
  const face = layer.kind === "face";
  // YuNet takes BGR bytes as they are; YOLO takes RGB from 0 to 1.
  const planar = toPlanar(pixels, MODEL_SIZE, MODEL_SIZE, face ? (v) => v : (v) => v / 255, face);
  const tensor = new ort.Tensor("float32", planar, [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const outputs = await model.run(face ? { input: tensor } : { images: tensor });
  const minScore = Number(layer.params.confidence ?? (face ? 0.6 : 0.35));

  let found: Detection[];
  if (face) {
    found = decodeYunet(Object.fromEntries(Object.entries(outputs).map(([k, v]) => [k, v.data as Float32Array])), scale, minScore);
  } else {
    const output = outputs.output0!;
    found = decodeYolo(output.data as Float32Array, output.dims[1]!, output.dims[2]!, scale, minScore);
  }

  const line = Math.max(2, width / 300);
  out.lineWidth = line;
  out.font = `${Math.max(12, width / 40)}px sans-serif`;
  for (const item of found) {
    if (face && layer.params.blur === true) {
      // Pixelate: canvas blur filters are missing on some WebViews.
      const tiny = surface(8, 8);
      tiny.context.drawImage(frame, item.x, item.y, item.width, item.height, 0, 0, 8, 8);
      out.imageSmoothingEnabled = false;
      out.drawImage(tiny.canvas, item.x, item.y, item.width, item.height);
      out.imageSmoothingEnabled = true;
      continue;
    }
    out.strokeStyle = face ? "#ffd400" : layer.kind === "pose" ? "#ff4fd8" : "#35e07a";
    out.fillStyle = out.strokeStyle;
    if (layer.kind === "pose" && item.points) {
      for (const [a, b] of SKELETON) {
        const from = item.points[a]!;
        const to = item.points[b]!;
        if (from.score < 0.4 || to.score < 0.4) continue;
        out.beginPath();
        out.moveTo(from.x, from.y);
        out.lineTo(to.x, to.y);
        out.stroke();
      }
      for (const point of item.points) {
        if (point.score < 0.4) continue;
        out.beginPath();
        out.arc(point.x, point.y, line * 1.5, 0, Math.PI * 2);
        out.fill();
      }
      continue;
    }
    out.strokeRect(item.x, item.y, item.width, item.height);
    if (layer.kind === "yolo" && layer.params.labels !== false) {
      out.fillText(`${COCO_LABELS[item.classId] ?? item.classId} ${Math.round(item.score * 100)}%`, item.x + line, item.y + Math.max(14, width / 36));
    }
  }
}

/** Runs the enabled vision tools on the frame on screen and draws the result. */
export default function AiPreviewLayer({ videoRef, layers, style }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  const active = layers.filter((layer) => layer.enabled && (VISION.has(layer.kind) || layer.kind === "rife"));
  const key = JSON.stringify(active);

  useEffect(() => {
    const current: AiLayer[] = JSON.parse(key);
    const canvas = canvasRef.current;
    if (!canvas || current.length === 0) return;
    let stopped = false;
    let timer = 0;
    let shown = "";
    let previousFrame: ImageData | null = null;

    const tick = async () => {
      const video = videoRef.current;
      let wait = 250;
      if (video && video.readyState >= 2 && video.videoWidth) {
        const stamp = `${video.currentSrc}|${video.currentTime.toFixed(2)}|${video.paused}`;
        if (stamp !== shown) {
          const began = performance.now();
          try {
            const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
            const frame = surface(Math.round(video.videoWidth * scale), Math.round(video.videoHeight * scale));
            frame.context.drawImage(video, 0, 0, frame.canvas.width, frame.canvas.height);
            const next = surface(frame.canvas.width, frame.canvas.height);
            const rife = current.find((layer) => layer.kind === "rife");
            if (rife && !previousFrame) next.context.drawImage(frame.canvas, 0, 0);
            if (rife && previousFrame && previousFrame.width === frame.canvas.width && previousFrame.height === frame.canvas.height) {
              const intermediate = await interpolateRife(previousFrame, frame.context.getImageData(0, 0, frame.canvas.width, frame.canvas.height));
              next.context.globalAlpha = Number(rife.params.strength ?? 70) / 100;
              next.context.drawImage(frame.canvas, 0, 0);
              const intermediateCanvas = surface(intermediate.width, intermediate.height);
              intermediateCanvas.context.putImageData(intermediate, 0, 0);
              next.context.drawImage(intermediateCanvas.canvas, 0, 0, next.canvas.width, next.canvas.height);
              next.context.globalAlpha = 1;
            }
            // Background replacement goes underneath the outlines.
            for (const layer of [...current].filter((item) => item.kind !== "rife").sort((a, b) => Number(b.kind === "modnet") - Number(a.kind === "modnet"))) {
              await drawLayer(layer, frame.canvas, next.context, video.paused);
            }
            if (stopped) return;
            canvas.width = next.canvas.width;
            canvas.height = next.canvas.height;
            canvas.getContext("2d")!.drawImage(next.canvas, 0, 0);
            previousFrame = frame.context.getImageData(0, 0, frame.canvas.width, frame.canvas.height);
            shown = stamp;
            setError("");
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause));
            wait = 3000;
          }
          // Leave the page room to play and respond on slower phones.
          wait = Math.max(wait, (performance.now() - began) * 2);
        }
      }
      if (!stopped) timer = window.setTimeout(tick, wait);
    };
    void tick();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [key, videoRef]);

  if (active.length === 0) return null;
  return (
    <>
      <canvas ref={canvasRef} data-testid="ai-preview" className="pointer-events-none object-contain" style={{ ...style, position: "absolute", ...(style.left === undefined ? { left: 0, top: 0 } : {}), filter: undefined }} />
      {error && <p role="alert" className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-xs text-white">AI: {error}</p>}
    </>
  );
}
