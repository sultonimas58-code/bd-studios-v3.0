import { describe, expect, it } from "vitest";
import { AI_LAYER_DESCRIPTIONS, createAiLayer, normalizeAiLayers } from "./aiLayers";

describe("AI layers", () => {
  it("describes every local AI function", () => {
    expect(AI_LAYER_DESCRIPTIONS.map((item) => item.kind)).toEqual([
      "yolo", "modnet", "whisper", "rife", "pose", "face", "realesrgan",
    ]);
    expect(AI_LAYER_DESCRIPTIONS.every((item) => item.function.length > 10 && item.result.length > 10)).toBe(true);
  });

  it("creates JSON-safe non-destructive layers", () => {
    const layer = createAiLayer("yolo", { confidence: 0.5, blur: false });
    expect(layer).toMatchObject({ kind: "yolo", enabled: true, opacity: 100, params: { confidence: 0.5, blur: false } });
    expect(JSON.parse(JSON.stringify(layer))).toEqual(layer);
  });

  it("drops invalid persisted layers instead of importing media or unsafe data", () => {
    const valid = createAiLayer("face");
    expect(normalizeAiLayers([valid, { kind: "yolo", enabled: true }, { ...valid, params: [] }])).toEqual([valid]);
  });
});
