# RIFE FP32

`RIFE_fp32.onnx` is bundled locally for BD Studios web and Android preview inference.

- Source: https://huggingface.co/FuryTMP/RIFE_fp32
- License: MIT (as stated by the model card)
- Input: `[1, 6, H, W]`, two RGB frames concatenated in NCHW order
- Output: `[1, 3, H, W]`, interpolated RGB frame
- Runtime: ONNX Runtime Web, WebGPU with WASM fallback

The application loads `/models/rife/RIFE_fp32.onnx` from same-origin bundled assets. No external model URL is used at runtime.
