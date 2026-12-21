# Aset model ONNX lokal BD Studios

Semua model di direktori ini ditanam langsung ke static export Next.js dan APK Capacitor. Aplikasi hanya memuat berkas same-origin dari `/models/`; tidak ada URL CDN dan tidak ada unduhan model saat runtime.

## Model yang dibundel

| Fitur | Berkas | Lisensi | Ukuran |
| --- | --- | --- | ---: |
| Deteksi objek | `yolo/yolov8n.onnx` | AGPL-3.0 (Ultralytics) | 12,9 MB |
| Estimasi pose | `pose/yolov8n-pose.onnx` | AGPL-3.0 (Ultralytics) | 12,9 MB |
| Segmentasi manusia / matting | `modnet/modnet-quantized.onnx` | Apache-2.0 | 6,6 MB |
| Interpolasi frame | `rife/RIFE_fp32.onnx` | MIT | 20,6 MB |
| Deteksi wajah untuk tracking | `face/face_detection_yunet_2023mar.onnx` | MIT | 227 KB |
| Whisper tiny encoder | `whisper/encoder_model_quantized.onnx` | MIT | 9,7 MB |
| Whisper tiny decoder | `whisper/decoder_model_quantized.onnx` | MIT | 30 MB |
| Peningkatan detail yang sudah ada | `realesr-general-x4v3.onnx` | BSD-3-Clause | 4,8 MB |

Panel **Pengaturan → Model AI lokal** menjalankan pemeriksaan pemuatan ONNX untuk setiap aset. Pemuatan bersifat lazy supaya halaman awal dan editor tidak langsung memakan memori. Whisper sudah dipaketkan sebagai encoder dan decoder, tetapi tokenizer serta decoder loop belum diaktifkan pada UI subtitle; RIFE, YOLO, pose, MODNet, dan YuNet tersedia sebagai sesi ONNX lokal untuk adapter pemrosesan berikutnya.

## Provenance

- YOLOv8n dan YOLOv8n-Pose: [Ultralytics assets v8.4.0](https://github.com/ultralytics/assets/releases/tag/v8.4.0).
- MODNet quantized dan Whisper tiny quantized: [Xenova/modnet](https://huggingface.co/Xenova/modnet) dan [Xenova/whisper-tiny](https://huggingface.co/Xenova/whisper-tiny).
- RIFE FP32: [FuryTMP/RIFE_fp32](https://huggingface.co/FuryTMP/RIFE_fp32).
- YuNet: [OpenCV Zoo face_detection_yunet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet).
- Real-ESRGAN: catatan provenance ada di [REAL-ESRGAN-LICENSE.txt](./REAL-ESRGAN-LICENSE.txt) dan dokumentasi [AI_ENGINE](../../docs/AI_ENGINE.md).

Checksum SHA-256 seluruh berkas tersedia di [`SHA256SUMS.txt`](./SHA256SUMS.txt). Jangan mengganti model tanpa memperbarui checksum, provenance, lisensi, dan adapter input/output yang sesuai.
