import { BuiltInFont } from "@/lib/fontCatalog";

/** Fonts a creator can pick for the export watermark (top-left corner). */
export const WATERMARK_FONTS: readonly BuiltInFont[] = [
  {
    name: "Geist",
    family: "'BD Studio Geist', sans-serif",
    ffmpegFile: "reframe-text.ttf",
    url: "/fonts/Geist-Regular.ttf",
  },
  {
    name: "Noto Sans",
    family: "'BD Noto Sans', sans-serif",
    ffmpegFile: "bd-noto-sans.ttf",
    url: "/fonts/BD-NotoSans.ttf",
  },
  {
    name: "DejaVu Serif",
    family: "'BD DejaVu Serif', serif",
    ffmpegFile: "bd-dejavu-serif.ttf",
    url: "/fonts/BD-DejaVuSerif.ttf",
  },
  {
    name: "DejaVu Mono",
    family: "'BD DejaVu Mono', monospace",
    ffmpegFile: "bd-dejavu-mono.ttf",
    url: "/fonts/BD-DejaVuMono.ttf",
  },
  {
    name: "Liberation Serif",
    family: "'BD Liberation Serif', serif",
    ffmpegFile: "bd-liberation-serif.ttf",
    url: "/fonts/BD-LiberationSerif.ttf",
  },
  {
    name: "Liberation Mono",
    family: "'BD Liberation Mono', monospace",
    ffmpegFile: "bd-liberation-mono.ttf",
    url: "/fonts/BD-LiberationMono.ttf",
  },
] as const;

export const DEFAULT_WATERMARK_FONT = "Geist";

/** Longest watermark accepted, keeps the corner tag readable on any frame. */
export const MAX_WATERMARK_LENGTH = 40;

const FALLBACK_FONT: BuiltInFont = WATERMARK_FONTS[0]!;

export function resolveWatermarkFont(name?: string): BuiltInFont {
  return WATERMARK_FONTS.find((font) => font.name === name) ?? FALLBACK_FONT;
}

/** Escapes a watermark for FFmpeg's drawtext filter. */
export function escapeWatermarkText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/:/g, "\\:")
    .replace(/%/g, "%%");
}

export function sanitizeWatermarkText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_WATERMARK_LENGTH);
}
