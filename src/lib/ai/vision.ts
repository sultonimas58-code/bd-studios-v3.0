/** Pre- and post-processing for the vision models; no runtime dependency. */

export const MODEL_SIZE = 640;

export interface Point { x: number; y: number; score: number }
export interface Detection {
  /** Box in source pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  score: number;
  classId: number;
  points?: Point[];
}

export const COCO_LABELS = ["orang","sepeda","mobil","motor","pesawat","bus","kereta","truk","perahu","lampu lalu lintas","hidran","rambu stop","meter parkir","bangku","burung","kucing","anjing","kuda","domba","sapi","gajah","beruang","zebra","jerapah","ransel","payung","tas tangan","dasi","koper","frisbee","ski","papan salju","bola","layangan","tongkat bisbol","sarung bisbol","skateboard","papan selancar","raket tenis","botol","gelas anggur","cangkir","garpu","pisau","sendok","mangkuk","pisang","apel","roti lapis","jeruk","brokoli","wortel","hot dog","pizza","donat","kue","kursi","sofa","tanaman pot","tempat tidur","meja makan","toilet","tv","laptop","mouse","remote","keyboard","ponsel","microwave","oven","pemanggang","wastafel","kulkas","buku","jam","vas","gunting","boneka beruang","pengering rambut","sikat gigi"];

/** Pairs of COCO keypoints joined to draw a skeleton. */
export const SKELETON: ReadonlyArray<readonly [number, number]> = [[0,1],[0,2],[1,3],[2,4],[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[13,15],[12,14],[14,16]];

/** RGBA pixels → planar CHW floats. */
export function toPlanar(rgba: Uint8ClampedArray, width: number, height: number, map: (value: number) => number, bgr = false): Float32Array {
  const size = width * height;
  const out = new Float32Array(size * 3);
  for (let i = 0; i < size; i += 1) {
    out[i] = map(rgba[i * 4 + (bgr ? 2 : 0)]!);
    out[size + i] = map(rgba[i * 4 + 1]!);
    out[2 * size + i] = map(rgba[i * 4 + (bgr ? 0 : 2)]!);
  }
  return out;
}

function overlap(a: Detection, b: Detection): number {
  const w = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const shared = w * h;
  return shared / (a.width * a.height + b.width * b.height - shared || 1);
}

export function suppress(boxes: Detection[], limit = 0.45): Detection[] {
  const kept: Detection[] = [];
  for (const box of [...boxes].sort((a, b) => b.score - a.score)) {
    if (kept.every((other) => other.classId !== box.classId || overlap(other, box) <= limit)) kept.push(box);
    if (kept.length >= 50) break;
  }
  return kept;
}

/** YOLOv8 detect (84 rows) or pose (56 rows) output; `scale` maps source → model pixels. */
export function decodeYolo(data: Float32Array, rows: number, count: number, scale: number, minScore: number): Detection[] {
  const pose = rows === 56;
  const found: Detection[] = [];
  for (let i = 0; i < count; i += 1) {
    let classId = 0;
    let score = data[4 * count + i]!;
    if (!pose) {
      for (let c = 1; c < rows - 4; c += 1) {
        const value = data[(4 + c) * count + i]!;
        if (value > score) { score = value; classId = c; }
      }
    }
    if (score < minScore) continue;
    const width = data[2 * count + i]! / scale;
    const height = data[3 * count + i]! / scale;
    const box: Detection = { x: data[i]! / scale - width / 2, y: data[count + i]! / scale - height / 2, width, height, score, classId };
    if (pose) {
      box.points = Array.from({ length: 17 }, (_, k) => ({
        x: data[(5 + k * 3) * count + i]! / scale,
        y: data[(6 + k * 3) * count + i]! / scale,
        score: data[(7 + k * 3) * count + i]!,
      }));
    }
    found.push(box);
  }
  return suppress(found);
}

/** YuNet: one classification, objectness and box map per stride. */
export function decodeYunet(outputs: Record<string, Float32Array>, scale: number, minScore: number): Detection[] {
  const found: Detection[] = [];
  for (const stride of [8, 16, 32]) {
    const cls = outputs[`cls_${stride}`]!;
    const obj = outputs[`obj_${stride}`]!;
    const boxes = outputs[`bbox_${stride}`]!;
    const columns = MODEL_SIZE / stride;
    for (let i = 0; i < columns * columns; i += 1) {
      const score = Math.sqrt(Math.max(0, cls[i]!) * Math.max(0, obj[i]!));
      if (score < minScore) continue;
      const width = (Math.exp(boxes[i * 4 + 2]!) * stride) / scale;
      const height = (Math.exp(boxes[i * 4 + 3]!) * stride) / scale;
      const cx = ((i % columns + boxes[i * 4]!) * stride) / scale;
      const cy = ((Math.floor(i / columns) + boxes[i * 4 + 1]!) * stride) / scale;
      found.push({ x: cx - width / 2, y: cy - height / 2, width, height, score, classId: 0 });
    }
  }
  return suppress(found, 0.3);
}

/** MODNet input size: longest side 512, both sides multiples of 32. */
export function matteSize(width: number, height: number): { width: number; height: number } {
  const scale = 512 / Math.max(width, height, 1);
  const fit = (side: number) => Math.max(32, Math.round((side * scale) / 32) * 32);
  return { width: fit(width), height: fit(height) };
}
