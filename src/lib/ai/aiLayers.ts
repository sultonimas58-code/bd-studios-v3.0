export type AiLayerKind = "yolo" | "modnet" | "whisper" | "rife" | "pose" | "face" | "realesrgan";

export interface AiLayer {
  id: string;
  kind: AiLayerKind;
  enabled: boolean;
  /** 0–100; visual layers can be faded without changing the source video. */
  opacity: number;
  /** Model-specific settings are JSON-safe and never contain media bytes. */
  params: Record<string, string | number | boolean | null>;
  /** Cache key for reusable analysis/masks; absent until the layer is processed. */
  cacheKey?: string;
}

export interface AiLayerDescription {
  kind: AiLayerKind;
  name: string;
  function: string;
  result: string;
  weight: "ringan" | "sedang" | "berat";
  modelIds: readonly string[];
}

export const AI_LAYER_DESCRIPTIONS: readonly AiLayerDescription[] = [
  { kind: "yolo", name: "YOLO", function: "Mendeteksi objek dan manusia pada frame.", result: "Kotak, label, confidence, dan data tracking.", weight: "sedang", modelIds: ["yolo"] },
  { kind: "modnet", name: "MODNet", function: "Memisahkan manusia dari background.", result: "Alpha mask untuk background baru atau green-screen.", weight: "berat", modelIds: ["modnet"] },
  { kind: "whisper", name: "Whisper", function: "Mengubah suara video menjadi subtitle.", result: "Teks dan timestamp subtitle yang dapat diedit.", weight: "berat", modelIds: ["whisper"] },
  { kind: "rife", name: "RIFE", function: "Membuat frame antara untuk video lebih halus.", result: "Video dengan FPS lebih tinggi atau slow motion.", weight: "berat", modelIds: ["rife"] },
  { kind: "pose", name: "YOLO Pose", function: "Mendeteksi 17 titik pose tubuh.", result: "Keypoint dan skeleton pose per frame.", weight: "sedang", modelIds: ["pose"] },
  { kind: "face", name: "Face Tracking", function: "Mendeteksi dan mengikuti wajah antar-frame.", result: "Kotak wajah dan ID tracking untuk blur/sticker.", weight: "ringan", modelIds: ["face"] },
  { kind: "realesrgan", name: "Real-ESRGAN", function: "Meningkatkan detail dan ketajaman frame.", result: "Frame yang ditingkatkan saat render ekspor.", weight: "berat", modelIds: ["realesrgan"] },
];

export function createAiLayer(kind: AiLayerKind, params: AiLayer["params"] = {}): AiLayer {
  return { id: `ai-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, kind, enabled: true, opacity: 100, params };
}

export function getAiLayerDescription(kind: AiLayerKind): AiLayerDescription {
  const description = AI_LAYER_DESCRIPTIONS.find((item) => item.kind === kind);
  if (!description) throw new Error(`Jenis layer AI tidak dikenal: ${kind}`);
  return description;
}

export function isAiLayer(value: unknown): value is AiLayer {
  if (!value || typeof value !== "object") return false;
  const layer = value as Partial<AiLayer>;
  return typeof layer.id === "string" && layer.id.length > 0 &&
    typeof layer.kind === "string" && AI_LAYER_DESCRIPTIONS.some((item) => item.kind === layer.kind) &&
    typeof layer.enabled === "boolean" && typeof layer.opacity === "number" && layer.opacity >= 0 && layer.opacity <= 100 &&
    !!layer.params && typeof layer.params === "object" && !Array.isArray(layer.params);
}

export function normalizeAiLayers(value: unknown): AiLayer[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isAiLayer).map((layer) => ({ ...layer, params: { ...layer.params } }));
}
