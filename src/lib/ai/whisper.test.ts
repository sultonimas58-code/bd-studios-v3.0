import { describe, expect, it } from "vitest";
import { isLooping, speechRegions, splitCues } from "./whisper";
import { moveClip } from "../joinClips";

describe("whisper helpers", () => {
  it("finds speech separated by silence", () => {
    const samples = new Float32Array(16000 * 5);
    for (const [from, to] of [[1, 2], [3.5, 4]]) {
      for (let i = from! * 16000; i < to! * 16000; i += 1) samples[i] = 0.3 * Math.sin(i / 5);
    }
    const regions = speechRegions(samples).map(([a]) => a / 16000);
    expect(regions).toHaveLength(2);
    expect(regions[0]).toBeCloseTo(0.84, 1);
    expect(speechRegions(new Float32Array(16000))).toEqual([]);
  });

  it("splits long cues without losing words or time", () => {
    const parts = splitCues([{ start: 0, end: 10, text: "satu dua tiga empat lima enam tujuh delapan" }], 18);
    expect(parts.map((p) => p.text).join(" ")).toBe("satu dua tiga empat lima enam tujuh delapan");
    expect(parts.every((p) => p.text.length <= 18)).toBe(true);
    expect(parts[0]!.start).toBe(0);
    expect(parts.at(-1)!.end).toBe(10);
  });

  it("stops a repeating decode", () => {
    expect(isLooping([1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3])).toBe(true);
    expect(isLooping([1, 2, 3, 4, 5])).toBe(false);
    expect(moveClip([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
  });
});
