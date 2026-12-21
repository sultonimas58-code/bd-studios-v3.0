"use client";

import { CheckCircle2, LoaderCircle, Plus, Sparkles, XCircle } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { createAiLayer, AI_LAYER_DESCRIPTIONS, type AiLayerKind } from "@/lib/ai/aiLayers";
import { loadLocalModel, type LocalModelId } from "@/lib/ai/localModels";
import type { EditRecipe } from "@/lib/types";

interface Props {
  recipe: EditRecipe;
  onChange: (patch: Partial<EditRecipe>) => void;
}

type ModelState = "idle" | "loading" | "ready" | "error";

const MODEL_IDS: Record<AiLayerKind, LocalModelId | null> = {
  yolo: "yolo",
  modnet: "modnet",
  whisper: "whisper",
  rife: "rife",
  pose: "pose",
  face: "face",
  realesrgan: null,
};

export default function AiEditorControl({ recipe, onChange }: Props) {
  const { text } = useLanguage();
  const [states, setStates] = useState<Partial<Record<AiLayerKind, ModelState>>>({});
  const activeLayers = recipe.aiLayers ?? [];

  async function activate(kind: AiLayerKind) {
    const modelId = MODEL_IDS[kind];
    setStates((current) => ({ ...current, [kind]: "loading" }));
    try {
      if (modelId) await loadLocalModel(modelId);
      const layer = createAiLayer(kind);
      onChange({ aiLayers: [...activeLayers, layer] });
      setStates((current) => ({ ...current, [kind]: "ready" }));
    } catch {
      setStates((current) => ({ ...current, [kind]: "error" }));
    }
  }

  function remove(id: string) {
    onChange({ aiLayers: activeLayers.filter((layer) => layer.id !== id) });
  }

  function updateLayer(id: string, patch: { enabled?: boolean; opacity?: number }) {
    onChange({ aiLayers: activeLayers.map((layer) => layer.id === id ? { ...layer, ...patch } : layer) });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3">
        <Sparkles size={18} aria-hidden="true" className="mt-0.5 text-[var(--accent)]" />
        <p className="text-xs leading-5 text-[var(--muted)]">
          {text("AI ditempel sebagai layer di atas video asli. Bisa di-undo/redo dan baru menyatu saat ekspor.", "AI is added as a layer above the original video. It can be undone/redone and is composited only during export.")}
        </p>
      </div>

      <div className="grid gap-2">
        {AI_LAYER_DESCRIPTIONS.map((item) => {
          const state = states[item.kind] ?? "idle";
          const count = activeLayers.filter((layer) => layer.kind === item.kind).length;
          return (
            <div key={item.kind} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <strong className="block text-sm text-[var(--text)]">{item.name}{count ? ` · ${count}` : ""}</strong>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{item.function}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">{text("Hasil", "Result")}: {item.result} · {text("Beban", "Load")}: {item.weight}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {state === "ready" && <CheckCircle2 size={17} className="text-[var(--success)]" aria-label={text("Layer aktif", "Layer active")} />}
                  {state === "error" && <XCircle size={17} className="text-[var(--error)]" aria-label={text("Model gagal dimuat", "Model failed to load")} />}
                  {state === "loading" && <LoaderCircle size={17} className="animate-spin text-[var(--accent)]" aria-label={text("Memuat model", "Loading model")} />}
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => activate(item.kind)} disabled={state === "loading"}>
                    <Plus size={14} aria-hidden="true" /> {text("Aktifkan layer", "Add layer")}
                  </button>
                </div>
              </div>
              {count > 0 && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-[var(--border)] pt-2">
                  {activeLayers.filter((layer) => layer.kind === item.kind).map((layer) => (
                    <div key={layer.id} className="flex items-center gap-3 text-xs">
                      <label className="flex items-center gap-1.5">
                        <input type="checkbox" checked={layer.enabled} onChange={(event) => updateLayer(layer.id, { enabled: event.target.checked })} />
                        {text("Aktif", "Enabled")}
                      </label>
                      <label className="flex min-w-32 items-center gap-2">
                        <span>{text("Opacity", "Opacity")}</span>
                        <input aria-label={`${item.name} opacity`} type="range" min="0" max="100" value={layer.opacity} onChange={(event) => updateLayer(layer.id, { opacity: Number(event.target.value) })} />
                        <span>{layer.opacity}%</span>
                      </label>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(layer.id)}>
                        {text("Hapus", "Remove")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="text-[11px] leading-5 text-[var(--muted)]">
        {text("Tombol ini memuat model dari aset lokal dan menambahkan layer ke project. Adapter pemrosesan tiap model akan menggunakan layer yang sama saat render ekspor.", "This loads the model from local assets and adds a project layer. Each model adapter will use the same layer during final export.")}
      </p>
    </div>
  );
}
