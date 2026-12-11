# Fondasi AI engine ONNX Runtime Web

BD-CUT menyertakan model Real-ESRGAN general x4v3 untuk peningkatan detail frame secara lokal. Opsi `Super tajam · AI` memproses setiap frame hasil render memakai WASM/CPU, lalu FFmpeg menyatukan video hasil AI dengan audio hasil ekspor. Video tidak diunggah ke server.

## Model dan lisensi

Berkas `public/models/realesr-general-x4v3.onnx` adalah ekspor ONNX dari bobot resmi Real-ESRGAN general-x4v3. Ekspor ini menggunakan opset 17, dimensi input dinamis, RGB NCHW float32 dalam rentang `[0, 1]`, serta menghasilkan frame 4×. Model card menyebut graph memakai operasi ONNX standar dan lisensi BSD 3-Clause. Provenance, checksum, dan notice lisensi disimpan di `public/models/README.md` dan `public/models/REAL-ESRGAN-LICENSE.txt`.

## Inferensi di browser

`src/lib/ai/onnxRuntime.ts` memuat `onnxruntime-web/wasm` secara dinamis. WASM menjadi provider CPU dengan satu thread. Runtime dan model hanya dimuat ketika inferensi pertama diminta, bukan saat aplikasi dibuka. ONNX Runtime Web mendukung inference browser privat/lokal dan menyediakan WASM sebagai CPU provider [dokumentasi web](https://onnxruntime.ai/docs/tutorials/web/).

`src/lib/ai/realEsrgan.ts` menyediakan API untuk satu frame:

```ts
import { enhanceImageData, disposeRealEsrgan } from "@/lib/ai/realEsrgan";

const enhancedFrame = await enhanceImageData(imageData, { scale: 1 });
await disposeRealEsrgan();
```

`imageData` berupa `ImageData` RGBA dari browser. Hasil default memakai ukuran asli supaya frame video tidak otomatis membesar 4×. `scale: 2` atau `scale: 4` dapat dipakai untuk output lebih besar, terutama pada frame kecil. Perhitungan dilakukan per tile 128 piksel dengan konteks 16 piksel untuk membatasi memori. `src/lib/ai/videoClarity.ts` memindai frame hasil render pada 30 fps secara serial, mengirim tiap frame ke helper tersebut, dan melaporkan progres. Perekaman sementara hanya menyimpan video; finalisasi FFmpeg mempertahankan audio dari hasil render dasar dan memberi ulang timestamp CFR.

Opsi AI tersedia untuk MP4, WebM, dan MKV. GIF dan ekspor audio-only tidak memakai model. Perenderan berlangsung di browser/perangkat Android; jangan tutup aplikasi selama proses. Inferensi CPU per frame dapat berlangsung lama pada ponsel. Browser memerlukan `MediaRecorder` serta `CanvasCaptureMediaStreamTrack.requestFrame()`.

## Pemuatan dan cache model

Model menggunakan path same-origin `/models/realesr-general-x4v3.onnx` dengan query checksum sebagai kunci versi cache. Service worker mengecualikan model dari precache awal dan menyimpannya pada cache engine setelah inferensi pertama. Dengan begitu ukuran model tidak diunduh saat aplikasi baru dibuka. Di Android, berkas model ikut masuk ke paket statis aplikasi.

Aset WASM yang cocok dengan versi package disalin oleh `scripts/copy-onnx-runtime-assets.mjs`. `scripts/build-sw-manifest.mjs` tidak memasukkan runtime WASM atau model AI ke precache. Model ONNX dan loader/WASM ONNX Runtime harus tetap berpasangan dengan versi yang dipin di repository [panduan deployment](https://onnxruntime.ai/docs/tutorials/web/deploy.html).

## Batas implementasi saat ini

API model memproses `ImageData` satu frame dalam satu waktu. Fitur ini bukan pratinjau real-time dan dapat memakan waktu pada ponsel. Hasilnya direkam lokal sebagai video sementara sebelum FFmpeg melakukan finalisasi; pembatalan menghentikan frame berikutnya, melepaskan stream, dan membuang sesi model. WebGPU dapat diuji sebagai akselerasi opsional kelak, tetapi bukan jalur dasar [panduan WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html).

## Pemeriksaan

```bash
bun run lint
bun x tsc --noEmit
bun run test --run src/lib/ai/onnxRuntime.test.ts src/lib/ai/realEsrgan.test.ts src/lib/tests/serviceWorker.test.ts
bun run build
bun run android:apk
```
