import type { InferenceSession as OrtInferenceSession } from "onnxruntime-web/webgpu";
import { loadLocalModel } from "./localModels";

const INPUT_NAME = "input";
const OUTPUT_NAME = "output";
const BLOCK = 32;
const TIMEOUT_MS = 20_000;
type TensorInputFeeds = Parameters<OrtInferenceSession["run"]>[0];

let sessionPromise: ReturnType<typeof loadLocalModel> | null = null;
function getSession() {
  if (!sessionPromise) {
    sessionPromise = loadLocalModel("rife").catch((error) => {
      sessionPromise = null;
      throw error;
    });
  }
  return sessionPromise;
}

function paddedSize(value: number): number {
  return Math.max(BLOCK, Math.ceil(value / BLOCK) * BLOCK);
}

function toNchwPair(first: ImageData, second: ImageData, width: number, height: number): Float32Array {
  const plane = width * height;
  const result = new Float32Array(plane * 6);
  for (let y = 0; y < first.height; y += 1) {
    for (let x = 0; x < first.width; x += 1) {
      const source = (y * first.width + x) * 4;
      const target = y * width + x;
      result[target] = first.data[source]! / 255;
      result[plane + target] = first.data[source + 1]! / 255;
      result[plane * 2 + target] = first.data[source + 2]! / 255;
      result[plane * 3 + target] = second.data[source]! / 255;
      result[plane * 4 + target] = second.data[source + 1]! / 255;
      result[plane * 5 + target] = second.data[source + 2]! / 255;
    }
  }
  return result;
}

export function createRifeInput(first: ImageData, second: ImageData): { data: Float32Array; width: number; height: number } {
  if (first.width !== second.width || first.height !== second.height || first.width < 1 || first.height < 1) {
    throw new RangeError("Dua frame RIFE harus memiliki ukuran yang sama dan tidak kosong.");
  }
  const width = paddedSize(first.width);
  const height = paddedSize(first.height);
  return { data: toNchwPair(first, second, width, height), width, height };
}

function abortError(): DOMException {
  return new DOMException("RIFE dibatalkan", "AbortError");
}

/** Interpolates the midpoint between two RGBA frames using the bundled MIT RIFE model. */
export async function interpolateRife(first: ImageData, second: ImageData, signal?: AbortSignal): Promise<ImageData> {
  if (typeof window === "undefined") throw new Error("RIFE hanya dapat dijalankan di browser.");
  if (signal?.aborted) throw abortError();
  const { data, width, height } = createRifeInput(first, second);
  const ort = await import("onnxruntime-web/webgpu");
  const session = await getSession();
  if (signal?.aborted) throw abortError();
  const tensor = new ort.Tensor("float32", data, [1, 6, height, width]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      session.run({ [INPUT_NAME]: tensor } as TensorInputFeeds),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("Inferensi RIFE terlalu lama pada perangkat ini.")), TIMEOUT_MS); }),
    ]);
    const output = result[OUTPUT_NAME];
    if (!output || output.dims.length !== 4 || output.dims[1] !== 3) throw new Error("Output RIFE tidak valid.");
    const outputWidth = output.dims[3]!;
    const outputHeight = output.dims[2]!;
    const plane = outputWidth * outputHeight;
    const pixels = new Uint8ClampedArray(first.width * first.height * 4);
    for (let y = 0; y < first.height; y += 1) {
      for (let x = 0; x < first.width; x += 1) {
        const source = y * outputWidth + x;
        const target = (y * first.width + x) * 4;
        pixels[target] = Math.max(0, Math.min(255, Math.round(Number(output.data[source]) * 255)));
        pixels[target + 1] = Math.max(0, Math.min(255, Math.round(Number(output.data[plane + source]) * 255)));
        pixels[target + 2] = Math.max(0, Math.min(255, Math.round(Number(output.data[plane * 2 + source]) * 255)));
        pixels[target + 3] = 255;
      }
    }
    output.dispose?.();
    return new ImageData(pixels, first.width, first.height);
  } finally {
    if (timer) clearTimeout(timer);
    tensor.dispose();
  }
}

export async function disposeRife(): Promise<void> {
  const current = sessionPromise;
  sessionPromise = null;
  const session = await current?.catch(() => null);
  if (session) await session.dispose();
}
