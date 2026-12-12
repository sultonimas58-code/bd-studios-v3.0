# BD Cut 3 — Web Video Editor

BD Cut 3 adalah editor video berbasis browser dari **BD Studios Blitar**. Proyek ini mengadaptasi fondasi editor BD Cut 2 dengan antarmuka BD Cut 3. Media diproses pada perangkat pengguna; web tidak memerlukan akun dan tidak mengunggah atau menyimpan media maupun histori editing di server.

> **Status:** versi pengembangan. Sebagian alat BD Cut 3 masih dikerjakan; lihat `TODO.md`. Build statis yang berhasil berarti situs dapat dibangun, bukan berarti seluruh fitur editor sudah lengkap.
> **Batas output:** maksimum Full HD 1080p (1920 × 1080 landscape atau 1080 × 1920 portrait); preset 2K/4K tidak disediakan.

## Kreator dan kontak

Kreator: **Bang D'Jack (Muhammad Zakaria Sultoni)**

Studio: **BD Studios Blitar**

Instagram: [@bangdjack.real](https://www.instagram.com/bangdjack.real/)

© 2026 BD Studios Blitar. All rights reserved.

## Menjalankan aplikasi web

Prasyarat: Node.js 20.9 atau lebih baru dan npm 10.9.9.

```bash
npm ci
npm run dev
```

Jalankan seluruh test sekali (cocok untuk CI):

```bash
npm test
```

Mode watch untuk pengembangan lokal:

```bash
npm run test:watch
```

Build static untuk Vercel:

```bash
npm run build
```

`vercel.json` menetapkan perintah install `npm ci`, build `npm run build`, dan header keamanan/cache. `next.config.ts` mengaktifkan Next.js static export (`output: "export"`) dan menghasilkan situs di `out/`. Saat menghubungkan repo di Vercel, gunakan framework preset Next.js dan biarkan platform mendeteksi hasil build; jangan set Output Directory kustom ke `out`, karena itu dapat membuat Vercel mencari `routes-manifest.json` yang memang tidak menjadi bagian dari static export. Pemrosesan media lokal tidak memerlukan server, database, login, atau secret environment variable.
Skrip build juga menyalin asset ONNX Runtime Web yang dipin ke `public/` dan menyiapkan manifest service worker di output statis.

## Aset runtime lokal

Core FFmpeg.wasm single-thread dan multi-thread versi 0.12.10, worker, serta berkas WASM tersedia di `public/ffmpeg/`. Ekspor tidak mengunduh core FFmpeg dari CDN. Seluruh isi `public/ffmpeg/` berukuran sekitar 62,2 MiB (65,2 MB desimal); hosting perlu menyediakan ruang dan bandwidth yang memadai. AI model ONNX, runtime WASM, font, dan logo juga disajikan dari aset repo.

Core FFmpeg menggunakan lisensi GPL-2.0-or-later. Teks lisensi lengkap ada di `public/ffmpeg/LICENSE-GPL-2.0-or-later.txt`, dan catatan atribusi serta dependency tersedia di `docs/THIRD_PARTY_NOTICES.md`.

## Aplikasi Android native

Repo ini juga memuat source Android BD Studios v3.4.2 di `android/`. Beranda dan Settings tetap native; halaman Editor memuat [editor web BD Studios](https://bd-studios8.vercel.app/editor) di dalam WebView. Editor membutuhkan internet untuk memuat situs dan asetnya; pemrosesan media mengikuti implementasi web dan berlangsung di perangkat. Lihat [panduan build dan audit Android](android/README.md). APK debug disimpan di [`release-apk/BD-Studios-v3.4.2-debug.apk`](release-apk/BD-Studios-v3.4.2-debug.apk); batas fitur dan status uji perangkat dijelaskan di panduan tersebut.

## Fitur fondasi BD Cut 2

Editor mencakup pemrosesan FFmpeg.wasm lokal, trim, gabung klip, crop/framing, ukuran dan format output, rotasi, penyesuaian gambar, teks dan overlay, musik/audio, kecepatan, preset ekspor, batch export, undo/redo, serta jalur Real-ESRGAN ONNX yang dipilih saat ekspor. Ketersediaan format dan performa bergantung pada dukungan codec, memori, dan kemampuan perangkat.
Jalur ekspor AI saat ini masih eksperimental dan belum mempunyai kontrol denoise tersendiri atau validasi kualitas visual A/B; detailnya ada di `docs/AI_ENGINE.md`.

Hasil render disediakan untuk diunduh langsung. Media dan project tidak disimpan oleh server; histori editing web hanya berlaku selama sesi aktif. Ekspor/import file project merupakan tindakan manual pengguna.

## Lisensi dan atribusi

Lisensi proyek tercantum pada `LICENSE`; lisensi komponen pihak ketiga ada di `docs/THIRD_PARTY_NOTICES.md`. Model ONNX mempunyai lisensi tersendiri; lihat `docs/AI_ENGINE.md` sebelum mendistribusikan ulang model atau mengubah penggunaan komersialnya.

## Referensi teknis

Braincut oleh Braian PLAKU ([repositori sumber](https://github.com/swimmingbrain/braincut), lisensi MIT) ditinjau sebagai referensi untuk perilaku reverse, transform/mirror, animasi, dan komposisi latar. BD Cut 3 tetap memakai jalur editor dan ekspor FFmpeg.wasm miliknya sendiri; tidak ada aplikasi, aset, atau kode substantif Braincut yang disalin.
