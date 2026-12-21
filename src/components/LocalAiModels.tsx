"use client";

import { CheckCircle2, Cpu, LoaderCircle, ShieldCheck, XCircle } from "lucide-react";
import { useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { loadLocalModel, LOCAL_MODEL_ASSETS, type LocalModelId } from "@/lib/ai/localModels";
import { getAiLayerDescription, type AiLayerKind } from "@/lib/ai/aiLayers";

interface ModelState {
  status: "idle" | "loading" | "ready" | "error";
  message?: string;
}

export default function LocalAiModels() {
  const { language } = useLanguage();
  const en = language === "en";
  const [states, setStates] = useState<Partial<Record<LocalModelId, ModelState>>>({});

  async function checkModel(id: LocalModelId) {
    setStates((current) => ({ ...current, [id]: { status: "loading" } }));
    try {
      await loadLocalModel(id);
      setStates((current) => ({
        ...current,
        [id]: { status: "ready", message: en ? "Loaded locally" : "Siap dari aset lokal" },
      }));
    } catch (error) {
      setStates((current) => ({
        ...current,
        [id]: { status: "error", message: error instanceof Error ? error.message : String(error) },
      }));
    }
  }

  return (
    <section className="bd-local-ai" aria-labelledby="local-ai-title">
      <div className="bd-about-detail">
        <Cpu size={20} aria-hidden="true" />
        <div>
          <h3 id="local-ai-title">{en ? "Local AI models" : "Model AI lokal"}</h3>
          <p>
            {en
              ? "ONNX assets are embedded in this web build and Android APK. Nothing is downloaded from a CDN when you check a model."
              : "Aset ONNX ditanam langsung ke build web dan APK Android. Tidak ada model yang diunduh dari CDN saat Anda mengecek model."
            }
          </p>
        </div>
      </div>

      <div className="bd-local-ai-list">
        {LOCAL_MODEL_ASSETS.map((model) => {
          const state = states[model.id] ?? { status: "idle" as const };
          const description = getAiLayerDescription(model.id as AiLayerKind);
          return (
            <div className="bd-local-ai-row" key={model.id}>
              <div className="bd-local-ai-copy">
                <strong>{model.name}</strong>
                <span>{en ? description.function : description.function}</span>
                <span>{en ? `Result: ${description.result}` : `Hasil: ${description.result}`}</span>
                <small>{model.size} · {model.license}</small>
              </div>
              <div className="bd-local-ai-action">
                {state.status === "ready" && <CheckCircle2 size={18} aria-label={state.message} className="bd-local-ai-ok" />}
                {state.status === "error" && <XCircle size={18} aria-label={state.message} className="bd-local-ai-error" />}
                {state.status === "loading" && <LoaderCircle size={18} aria-label={en ? "Loading" : "Memuat"} className="bd-local-ai-spin" />}
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => checkModel(model.id)} disabled={state.status === "loading"}>
                  {state.status === "ready" ? (en ? "Reload" : "Muat ulang") : en ? "Check local" : "Cek lokal"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <p className="bd-local-ai-note">
        <ShieldCheck size={15} aria-hidden="true" />
        {en
          ? "Inference runs on this device with ONNX Runtime Web. Whisper is packaged as encoder + decoder and needs a tokenizer adapter before subtitle generation is enabled."
          : "Inferensi berjalan di perangkat ini dengan ONNX Runtime Web. Whisper ditanam sebagai encoder + decoder dan memerlukan adapter tokenizer sebelum pembuatan subtitle diaktifkan."
        }
      </p>
    </section>
  );
}
