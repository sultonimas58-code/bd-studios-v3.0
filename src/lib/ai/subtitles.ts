/** Browser side of automatic subtitles: audio extraction, model files, cues → text layers. */
import type { CaptionCue } from "../captions";
import { generateTextOverlayId } from "../text-overlay";
import type { TextOverlay } from "../types";
import { loadOnnxModel, type AiInferenceSession } from "./onnxRuntime";
import { parseVocabulary, SAMPLE_RATE, splitCues, transcribe, N_FRAMES } from "./whisper";

const BASE = "/models/whisper/";
export const SUBTITLE_ID_PREFIX = "sub-";

export interface SubtitleStyle {
  color: string;
  /** Vertical position, percent from the top. */
  y: number;
  /** Multiplier on the automatic size. */
  size: number;
  maxChars: number;
}

export const DEFAULT_SUBTITLE_STYLE: SubtitleStyle = { color: "#ffffff", y: 86, size: 1, maxChars: 28 };

export interface SubtitleSource {
  file: File;
  /** Where this clip starts on the timeline, in seconds. */
  start: number;
}

export interface SubtitleProgress {
  stage: "model" | "audio" | "transcribe";
  fraction: number;
}

async function decodeAudio(file: File): Promise<Float32Array> {
  const bytes = await file.arrayBuffer();
  const context = new AudioContext();
  let decoded: AudioBuffer;
  try {
    decoded = await context.decodeAudioData(bytes);
  } catch {
    return new Float32Array(0); // No audio track (e.g. a picture clip).
  } finally {
    void context.close();
  }
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * SAMPLE_RATE)), SAMPLE_RATE);
  const node = offline.createBufferSource();
  node.buffer = decoded;
  node.connect(offline.destination);
  node.start();
  return (await offline.startRendering()).getChannelData(0);
}

async function fetchAsset(name: string): Promise<Response> {
  const response = await fetch(BASE + name);
  if (!response.ok) throw new Error(`Berkas model ${name} gagal dimuat (${response.status}).`);
  return response;
}

export async function generateSubtitles(
  sources: SubtitleSource[],
  options: {
    language: string;
    signal: AbortSignal;
    onProgress: (progress: SubtitleProgress) => void;
    /** Called as soon as a timed cue is decoded, before the full job finishes. */
    onCues?: (cues: CaptionCue[]) => void;
  }
): Promise<CaptionCue[]> {
  const { signal, onProgress } = options;
  const check = () => {
    if (signal.aborted) throw new DOMException("Dibatalkan", "AbortError");
  };
  onProgress({ stage: "model", fraction: 0 });
  const [filterBytes, vocabularyText] = await Promise.all([
    fetchAsset("mel80.bin").then((r) => r.arrayBuffer()),
    fetchAsset("multilingual.tiktoken").then((r) => r.text()),
  ]);
  const filters = new Float32Array(filterBytes);
  const vocabulary = parseVocabulary(vocabularyText);
  const ort = await import("onnxruntime-web/webgpu");
  let encoder: AiInferenceSession | null = null;
  let decoder: AiInferenceSession | null = null;
  try {
    // The int8 models run reliably on the CPU runtime only.
    encoder = await loadOnnxModel(`${BASE}encoder_model_quantized.onnx`, { cpuOnly: true });
    check();
    decoder = await loadOnnxModel(`${BASE}decoder_model_quantized.onnx`, { cpuOnly: true });
    const enc = encoder;
    const dec = decoder;
    const model = {
      encode: async (mel: Float32Array) => {
        const out = await enc.run({ input_features: new ort.Tensor("float32", mel, [1, 80, N_FRAMES]) }, ["last_hidden_state"]);
        return out.last_hidden_state!;
      },
      decode: async (tokens: number[], hidden: Awaited<ReturnType<AiInferenceSession["run"]>>[string]) => {
        const ids = new ort.Tensor("int64", BigInt64Array.from(tokens, (t) => BigInt(t)), [1, tokens.length]);
        const out = await dec.run({ input_ids: ids, encoder_hidden_states: hidden }, ["logits"]);
        const logits = out.logits!;
        const vocab = logits.dims[2]!;
        return (logits.data as Float32Array).slice((tokens.length - 1) * vocab, tokens.length * vocab);
      },
    };

    const cues: CaptionCue[] = [];
    for (let index = 0; index < sources.length; index += 1) {
      check();
      const source = sources[index]!;
      onProgress({ stage: "audio", fraction: index / sources.length });
      const samples = await decodeAudio(source.file);
      const found = await transcribe(samples, model, vocabulary, filters, {
        language: options.language,
        signal,
        onProgress: (fraction) => onProgress({ stage: "transcribe", fraction: (index + fraction) / sources.length }),
      });
      const shifted = found.map((cue) => ({ ...cue, start: cue.start + source.start, end: cue.end + source.start }));
      cues.push(...shifted);
      options.onCues?.(shifted);
    }
    return cues;
  } finally {
    // Free the memory: a phone cannot keep every model loaded.
    await Promise.allSettled([encoder?.dispose(), decoder?.dispose()]);
  }
}

export function isSubtitle(overlay: TextOverlay): boolean {
  return overlay.id.startsWith(SUBTITLE_ID_PREFIX);
}

export function subtitleFontSize(style: SubtitleStyle, width: number, height: number): number {
  // Small enough that a full line also fits a vertical video.
  const fit = Math.min(height * 0.05, width / (style.maxChars * 0.6));
  return Math.min(120, Math.max(12, Math.round(fit * style.size)));
}

export function subtitleOverlays(cues: CaptionCue[], style: SubtitleStyle, width: number, height: number, room: number): TextOverlay[] {
  const fontSize = subtitleFontSize(style, width, height);
  return splitCues(cues, style.maxChars)
    .slice(0, Math.max(0, room))
    .map((cue) => ({
      id: SUBTITLE_ID_PREFIX + generateTextOverlayId(),
      text: cue.text,
      x: 50,
      y: style.y,
      fontSize,
      color: style.color,
      fontWeight: "bold",
      outlineWidth: 2,
      start: Math.round(cue.start * 100) / 100,
      end: Math.round(cue.end * 100) / 100,
      track: 0,
    }));
}
