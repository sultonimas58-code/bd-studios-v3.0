"use client";

import { EditRecipe } from "@/lib/types";
import { useEffect, useRef, useState } from "react";
import { autoAdjustColor } from "@/lib/autoAdjust";
import { sampleVideoLuminance } from "@/lib/autoAdjustSampling";

interface Props {
  recipe: EditRecipe;
  onChange: (patch: Partial<EditRecipe>) => void;
  file?: File | null;
}

type AdjustmentKey = "brightness" | "contrast" | "saturation" | "sharpness";

const ADJUSTMENTS: {
  key: AdjustmentKey;
  label: string;
  min: number;
  max: number;
  step: number;
  neutral: number;
  format: (v: number) => string;
}[] = [
  { key: "brightness", label: "Brightness", min: -1, max: 1, step: 0.1, neutral: 0, format: (v) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1)) },
  { key: "contrast", label: "Contrast", min: 0, max: 2, step: 0.1, neutral: 1, format: (v) => `${v.toFixed(1)}×` },
  { key: "saturation", label: "Saturation", min: 0, max: 3, step: 0.1, neutral: 1, format: (v) => `${v.toFixed(1)}×` },
  { key: "sharpness", label: "Sharpness", min: 0, max: 3, step: 1, neutral: 0, format: (v) => (v === 0 ? "Off" : String(v)) },
];

export function hasAdjustments(recipe: EditRecipe) {
  return ADJUSTMENTS.some(({ key, neutral }) => recipe[key] !== neutral);
}

/** Brightness / contrast / saturation / sharpness sliders with per-control reset. */
export default function AdjustmentsControl({ recipe, onChange, file = null }: Props) {
  const requestId = useRef(0);
  const [autoResult, setAutoResult] = useState<{
    file: File | null;
    trimStart: number;
    trimEnd: number | null;
    state: "analyzing" | "done" | "error";
    message: string;
  } | null>(null);
  const matchesCurrentInput = autoResult?.file === file && autoResult.trimStart === recipe.trimStart && autoResult.trimEnd === recipe.trimEnd;
  const autoState = matchesCurrentInput ? autoResult.state : "idle";
  const autoMessage = matchesCurrentInput ? autoResult.message : "";

  useEffect(() => {
    // Invalidate the prior run and clear its state so switching back to the
    // same file/trim cannot resurrect an old "Analyzing…" indicator.
    requestId.current += 1;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAutoResult(null);
    return () => {
      requestId.current += 1;
    };
  }, [file, recipe.trimStart, recipe.trimEnd]);

  const handleAutoAdjust = async () => {
    if (!file || autoState === "analyzing") return;
    const thisRequest = ++requestId.current;
    const targetFile = file;
    const trimStart = recipe.trimStart;
    const trimEnd = recipe.trimEnd;
    const publish = (state: "analyzing" | "done" | "error", message: string) => {
      setAutoResult({ file: targetFile, trimStart, trimEnd, state, message });
    };
    publish("analyzing", "Sampling local video frames…");
    try {
      const samples = await sampleVideoLuminance(targetFile, trimStart, trimEnd);
      if (thisRequest !== requestId.current) return;
      const values = autoAdjustColor(samples);
      onChange(values);
      publish("done", "Auto applied to brightness and contrast. You can fine-tune the sliders below.");
    } catch (error) {
      if (thisRequest !== requestId.current) return;
      publish("error", error instanceof Error ? error.message : "Automatic adjustment could not read this video.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--text)]">Auto adjustment</p>
            <p className="hint mt-0.5">Analyzes five frames from the trimmed clip on this device.</p>
          </div>
          <button type="button" onClick={handleAutoAdjust} disabled={!file || autoState === "analyzing"} className="btn btn-secondary btn-sm shrink-0">
            {autoState === "analyzing" ? "Analyzing…" : "Auto"}
          </button>
        </div>
        {autoMessage && <p className={`mt-2 text-xs ${autoState === "error" ? "text-[var(--error)]" : "text-[var(--muted)]"}`} role="status">{autoMessage}</p>}
      </div>
      {ADJUSTMENTS.map(({ key, label, min, max, step, neutral, format }) => {
        const value = recipe[key];
        const id = `${key}-slider`;
        return (
          <div key={key}>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor={id} className="label">
                {label}
              </label>
              <div className="flex items-center gap-1">
                <span className="tabular text-xs text-[var(--muted)]">{format(value)}</span>
                <button
                  type="button"
                  onClick={() => onChange({ [key]: neutral })}
                  disabled={value === neutral}
                  className="btn btn-ghost btn-sm h-6 min-h-0 px-1.5 text-2xs"
                  aria-label={`Reset ${label.toLowerCase()}`}
                >
                  Reset
                </button>
              </div>
            </div>
            <input
              id={id}
              type="range"
              min={min}
              max={max}
              step={step}
              value={value}
              onChange={(e) => onChange({ [key]: Number(e.target.value) })}
              aria-valuetext={format(value)}
              className="mt-1 w-full cursor-pointer"
            />
          </div>
        );
      })}
      <p className="hint">Brightness, contrast and saturation preview live; sharpness applies on export.</p>
    </div>
  );
}
