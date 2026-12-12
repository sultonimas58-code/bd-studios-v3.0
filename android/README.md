# BD Studios Android v3.4.4

Hanya Beranda yang memakai tampilan native Android: header BD Studios dengan tombol Setting serta satu tombol MULAI. Tombol Setting membuka halaman `/setting` dan tombol MULAI membuka `/editor`; kedua halaman beserta menu dan asetnya memakai static export dari source web di repo ini. Semua aset dibundel ke APK dan disajikan lewat origin lokal `https://appassets.androidplatform.net`, bukan diambil dari Vercel saat aplikasi dibuka. APK tidak meminta izin `INTERNET`.

## Cara kerja aplikasi

- Gradle menjalankan `npm run build` dari root repo, lalu menyalin export `out/` ke `app/build/generated/bundledWebAssets/web/`.
- `androidResources.ignoreAssetsPattern` menghapus pola default Android yang mengabaikan direktori berawalan garis bawah, agar chunk Next.js di `/_next` ikut terpaket. Semua halaman web tetap memakai path root-relative. Source map dan satu salinan hash ONNX WASM yang redundant dikecualikan; runtime memakai file ONNX Runtime Web di `/onnxruntime/`.
- `WebViewAssetLoader` melayani aset lokal melalui HTTPS dengan MIME type WASM yang sesuai, header COOP/COEP, dan pemeriksaan traversal path. Permintaan HTTP(S) selain ke host aset lokal diblokir oleh WebView. Service worker/PWA web dilewati karena aset sudah berada di APK.
- Pemilih file Android dipakai untuk impor media. Video diproses di perangkat melalui halaman Editor; ekspor Blob disimpan ke `Download/BD Studios`. Media dan hasil ekspor tidak dikirim ke server aplikasi.
- Jika skrip JavaScript lokal atau aset Next gagal dimuat, halaman menampilkan error diagnostik dan tombol coba lagi, bukan hanya latar hitam.

## Build APK

Prasyarat: Node.js/npm sesuai `package.json`, dependensi repo terpasang, Android SDK 36, JDK 21, dan Gradle wrapper repo. Dari root repository jalankan:

```bash
npm ci
cd android
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

APK debug dihasilkan di:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

APK build tidak disimpan atau di-commit ke repo; file hasil build dapat dibagikan terpisah. Task Gradle membangun static export dari source saat build, lalu mengemas asetnya. Unit test `WebAssetRoutesTest` menguji pemetaan `/editor`, `/setting`, rute root, traversal path, dan MIME WASM.

## Validasi build v3.4.4

- Metadata APK: package `com.bdstudios.editor`, versionCode 38, versionName 3.4.4, minSdk 26, targetSdk 36, tanpa izin `INTERNET`.
- Pemeriksaan ZIP membandingkan aset export ke APK: 108 dari 108 file cocok byte-per-byte, termasuk 35 chunk JavaScript Next.js, 1 stylesheet, kedua core FFmpeg, ONNX Runtime Web, serta model ONNX. Hanya 28 source map dan 1 WASM duplikat dikecualikan.
- Ukuran: 51.874.745 byte (sekitar 49,5 MiB). SHA-256: `f47d5a5144bceedbe34c35ecfbcddea90f3377179608de88c34eca00cb34e861`.
- Sertifikat debug SHA-256: `e421d11fb937dff6dcebd5797933aa5fd94bc8f775852ed90406da6e34a2394`; sama dengan build v3.4.2/v3.4.3 sebelumnya.
- Seluruh 5 unit test Android berhasil. Build dan test tidak menggantikan uji playback, impor media, render FFmpeg, inferensi ONNX, atau ekspor pada berbagai perangkat Android; lingkungan build tidak menyediakan emulator/perangkat untuk uji interaksi langsung.

Kreator: Bang D’Jack (nama legal Muhammad Zakaria Sultoni), BD Studios Blitar.
