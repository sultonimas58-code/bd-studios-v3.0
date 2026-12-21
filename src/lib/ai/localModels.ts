import { loadOnnxModel, type AiInferenceSession } from "./onnxRuntime";

export type LocalModelId = "yolo" | "modnet" | "whisper" | "rife" | "pose" | "face";

export interface LocalModelAsset {
  id: LocalModelId;
  name: string;
  purpose: string;
  path: string;
  size: string;
  license: string;
  source: string;
  files?: Array<{ path: string; role: string }>;
}

/** Every path is same-origin and ships inside public/models in the web export and APK. */
export const LOCAL_MODEL_ASSETS: LocalModelAsset[] = [
  {
    id: "yolo",
    name: "YOLOv8n",
    purpose: "Deteksi objek dan subjek pada frame",
    path: "/models/yolo/yolov8n.onnx",
    size: "12,9 MB",
    license: "AGPL-3.0",
    source: "https://github.com/ultralytics/assets/releases/tag/v8.4.0",
  },
  {
    id: "modnet",
    name: "MODNet",
    purpose: "Segmentasi manusia dan penghapusan latar",
    path: "/models/modnet/modnet-quantized.onnx",
    size: "6,6 MB",
    license: "Apache-2.0",
    source: "https://huggingface.co/Xenova/modnet",
  },
  {
    id: "whisper",
    name: "Whisper tiny",
    purpose: "Transkripsi suara lokal untuk subtitle",
    path: "/models/whisper/encoder_model_quantized.onnx",
    size: "39,5 MB (2 berkas)",
    license: "MIT",
    source: "https://huggingface.co/Xenova/whisper-tiny",
    files: [
      { path: "/models/whisper/encoder_model_quantized.onnx", role: "encoder" },
      { path: "/models/whisper/decoder_model_quantized.onnx", role: "decoder" },
    ],
  },
  {
    id: "rife",
    name: "RIFE FP32",
    purpose: "Interpolasi frame dan peningkatan FPS",
    path: "/models/rife/RIFE_fp32.onnx",
    size: "20,6 MB",
    license: "MIT",
    source: "https://huggingface.co/FuryTMP/RIFE_fp32",
  },
  {
    id: "pose",
    name: "YOLOv8n-Pose",
    purpose: "Estimasi pose tubuh 17 titik kunci",
    path: "/models/pose/yolov8n-pose.onnx",
    size: "12,9 MB",
    license: "AGPL-3.0",
    source: "https://github.com/ultralytics/assets/releases/tag/v8.4.0",
  },
  {
    id: "face",
    name: "YuNet",
    purpose: "Deteksi wajah sebagai dasar face tracking",
    path: "/models/face/face_detection_yunet_2023mar.onnx",
    size: "227 KB",
    license: "MIT",
    source: "https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet",
  },
];

const sessions = new Map<LocalModelId, Promise<AiInferenceSession>>();

export function getLocalModel(id: LocalModelId): LocalModelAsset {
  const model = LOCAL_MODEL_ASSETS.find((candidate) => candidate.id === id);
  if (!model) throw new Error(`Model lokal tidak dikenal: ${id}`);
  return model;
}

export function loadLocalModel(id: LocalModelId): Promise<AiInferenceSession> {
  const existing = sessions.get(id);
  if (existing) return existing;

  const model = getLocalModel(id);
  const loading = loadOnnxModel(model.path).catch((error: unknown) => {
    sessions.delete(id);
    throw error;
  });
  sessions.set(id, loading);
  return loading;
}

export async function disposeLocalModel(id: LocalModelId): Promise<void> {
  const loading = sessions.get(id);
  sessions.delete(id);
  if (!loading) return;
  const session = await loading;
  await session.dispose();
}
