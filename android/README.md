# BD Studios Android v3.4.3

Beranda dan Settings tetap native Android seperti versi sebelumnya. Hanya halaman Editor yang memakai UI web, tetapi halaman dan seluruh aset yang diperlukan dibangun dari source di repo ini lalu dimasukkan ke APK. APK tidak membuka halaman Editor dari deployment Vercel, tidak mengunduh halaman/engine saat dijalankan, dan tidak meminta izin `INTERNET`.

## Cara kerja Editor lokal

- Gradle menjalankan `npm run build` pada root repo, kemudian menyalin static export `out/` ke aset APK di `app/build/generated/bundledWebAssets/web/`. Konfigurasi `androidResources.ignoreAssetsPattern` menghapus aturan default Android yang mengabaikan direktori berawalan garis bawah, supaya folder Next.js `/_next` tidak hilang saat merge aset. Route `/editor` dipetakan ke `editor.html`; aset Next.js, FFmpeg WebAssembly, ONNX Runtime Web, model, font, gambar, dan berkas pendukung lain tetap memakai path root-relative seperti di versi web.
- Editor disajikan lewat `WebViewAssetLoader` pada origin HTTPS aman `https://appassets.androidplatform.net/editor`, bukan `file://`. Header COOP/COEP disediakan untuk mendukung fitur browser yang memerlukan cross-origin isolation. Berkas WASM ONNX kedua yang digandakan Next di `_next/static/media` dan source maps dikecualikan dari APK; runtime memakai salinan resmi repo pada `/onnxruntime/`.
- Service worker/PWA web dilewati di Android karena semua asetnya sudah ada di APK. Penyimpanan browser seperti IndexedDB/localStorage tetap berasal dari origin aplikasi yang sama dan tersimpan lokal pada WebView.
- Pemilih berkas Android tetap digunakan untuk impor media. Rendering berjalan di WebView pada perangkat. Ekspor Blob disimpan bertahap ke `Download/BD Studios`; media dan hasil ekspor tidak dikirim ke server aplikasi.
- Tombol kembali Editor menuju Beranda native; Home dan Settings tetap dibuat dengan Jetpack Compose. Tautan eksternal seperti Instagram dibuka melalui aplikasi/browser Android di luar WebView.

## Build dan pemeriksaan

Prasyarat build web: Node.js yang sesuai dengan `package.json`, dependensi npm repo, Android SDK 36, JDK 21, dan Gradle wrapper repo. Dari root repo:

```bash
npm ci
cd android
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

Task Gradle membangun static export terlebih dahulu agar APK selalu mengemas aset dari source repo saat ini. Unit test `WebAssetRoutesTest` memeriksa pemetaan `/editor`, rute root, traversal path, dan MIME WASM. Build terverifikasi membandingkan ZIP APK terhadap hasil `out/`: seluruh 108 aset yang diharapkan cocok byte-per-byte, termasuk 35 chunk JavaScript Next.js dan 1 stylesheet; hanya 28 source map serta satu salinan ONNX WASM hash yang memang dikecualikan. APK debug berada di `app/build/outputs/apk/debug/app-debug.apk`; artefak yang disimpan di repo adalah `../release-apk/BD-Studios-v3.4.3-debug.apk`.

Versi APK: versionCode 37, versionName 3.4.3. Kenaikan ini diperlukan agar APK perbaikan dapat dipasang sebagai pembaruan atas v3.4.2 (versionCode 36). Dependency WebViewAssetLoader menggunakan AndroidX WebKit 1.18.0. Paket tidak lagi membawa ONNX Runtime Android native atau engine Media3 yang tidak digunakan rute Editor aktif; source, unit tests, model, dan lisensinya tetap di `android/legacy-native/` sebagai arsip implementasi terdahulu. Peningkat AI pada APK ini adalah implementasi web repo, menggunakan ONNX Runtime Web serta model ONNX yang ikut dibundel. Hasil `aapt` mengonfirmasi package `com.bdstudios.editor`, versionCode 37, versionName 3.4.3, minSdk 26, targetSdk 36, tanpa izin `INTERNET`. APK final hasil build berukuran 51.891.129 byte (sekitar 49,5 MiB), SHA-256 `e0fa1af74959fe92afcd8e64b6e43551ba0da3c933fb068cda571edbd095b7a5`. Sertifikat debug SHA-256 `e421d11fb937dff6dcebd5797933aa5fd94bc8f775852ed90406da6e34a2394` cocok dengan build v3.4.2 sebelumnya. Seluruh 5 unit test Android berhasil; suite web juga lulus 667 test pada 59 file.

## Batas verifikasi

Build APK dan unit test tidak membuktikan playback, impor media, render FFmpeg, inferensi ONNX, ekspor, atau tombol Back berfungsi pada setiap perangkat. Lingkungan ini tidak menyediakan emulator/perangkat Android untuk uji interaksi aktual. Perilaku WebAssembly/thread bergantung pada versi Android System WebView dan sumber daya perangkat; jika multi-thread tidak tersedia, source web memilih core FFmpeg single-thread. Uji final di ponsel tetap diperlukan sebelum menganggap seluruh alur ekspor terverifikasi.

Kreator: Bang D’Jack (nama legal Muhammad Zakaria Sultoni), BD Studios Blitar.
