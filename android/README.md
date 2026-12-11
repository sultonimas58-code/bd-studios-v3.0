# BD Studios Android v3.4

Aplikasi Android native ini berada terpisah dari Next.js di repo yang sama. Build debug menggunakan Android SDK 36 dan JDK 21. Media3 1.11.1 adalah rilis stabil terbaru yang tercatat pada halaman rilis resmi saat implementasi. [1]

## Build dan keluaran

Dari folder ini, jalankan:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
./gradlew :app:assembleDebug
./gradlew :app:testDebugUnitTest
```

APK yang dipasang untuk pemeriksaan build berada di `app/build/outputs/apk/debug/app-debug.apk`. APK yang disertakan di repo berada di `../release-apk/BD-Studios-v3.4-debug.apk`. Ini APK debug bertanda tangan kunci debug Gradle, bukan APK distribusi Play Store.

Artefak debug yang diperiksa pada build ini berukuran sekitar 17 MiB; SHA-256: `4e0655186eb1e1ad413ec5dbe0290566ea2e9507c076243e16332d18ba358bb8`.

Konfigurasi saat ini memakai minSdk 26, compileSdk 36, targetSdk 36, Compose BOM 2026.06.01, Media3 1.11.1, Gradle wrapper 9.8.0, Android Gradle Plugin 9.4.1, dan Kotlin 2.4.10. Compose BOM dibatasi ke rilis yang metadata Android-nya cocok dengan SDK 36 yang tersedia di lingkungan build.

## Implementasi yang disertakan

Beranda menampilkan logo/nama aplikasi, versi, tombol Settings, dan satu tombol MULAI. Settings menyediakan pilihan Indonesia/English dan tema gelap/terang, ringkasan sistem, keterangan status AI, kredit Bang D’Jack (Muhammad Zakaria Sultoni), serta tautan Instagram `@bangdjack.real`.

Editor menerima banyak gambar/video melalui Android Photo Picker. Timeline menampilkan klip berurutan dan mendukung pemilihan, penggantian, penghapusan, pengosongan, trim dasar, musik latar, pilihan rasio output, filter abu-abu/negatif, mirror, dan ekspor MP4 H.264/AAC pada preset 720p atau 1080p. Draft terakhir, trim, musik, rasio, filter, dan mirror disimpan lokal melalui cache preferensi aplikasi. Jalur ekspor menulis video ke penyimpanan perangkat dan berusaha menahan layar tetap menyala selama render.

Preview dan ekspor memakai satu `Composition` Media3 agar konfigurasi dasar yang sama dapat dilihat sebelum ekspor. Media3 mendukung urutan klip gambar/video serta urutan audio latar; ekspor dapat mengode ulang atau menyalin stream yang sesuai dengan setelan output. [2] [3] [4]

Keberhasilan build dan tes unit rasio tidak menguji playback, akses semua format input, audio, hasil visual filter/mirror/crop, atau ekspor pada perangkat. Emulator Android tidak dijalankan karena lingkungan build ini tidak menyediakan KVM. Uji kamera/perangkat nyata dan ekspor file hasil masih diperlukan sebelum fitur tersebut disebut terverifikasi.

## Batas fitur yang terlihat di editor

Menu Animasi, Teks, Overlay, Kecepatan, Subtitle, Volume, Playback/reverse, dan Peningkat HD tersedia sebagai panel informasi, tetapi belum menjalankan pemrosesan itu. Preview mendukung kontrol play/pause Media3; reverse belum ada. Background berwarna atau memakai gambar, penggeseran/zoom langsung dengan sentuhan, undo/redo, dan histori langkah editing juga belum tersedia. Cache menyimpan proyek terakhir, bukan urutan undo/redo.

CompositionPlayer masih berstatus early preview/eksperimental. Dokumentasi Media3 mendukung preview satu urutan gambar/video dengan satu urutan audio, tetapi use case beberapa track visual berlapis masih dalam pengembangan. Composition belum mendukung crossfade video atau audio. [2] [3]

## Audit ClearCut dan lisensi

ClearCut diperiksa pada commit `b9e6430daba1fb781dc7bb9a1c532a78b63228dd`. Repo itu berlisensi MIT dan memuat timeline Compose, playback CompositionPlayer, pipeline ekspor Transformer, serta engine keyframe. [10] [11] Implementasi `UpscaleEngine` yang diperiksa menandai dirinya sebagai stub: pemeriksaan kesiapan model selalu `false`, unduhan mengembalikan `false`, sedangkan upscale frame dan video mengembalikan `null`. [12] Kode ClearCut tidak disalin ke BD Studios; proyek ini menggunakan API publik Media3.

Real-ESRGAN menerbitkan kode di bawah BSD 3-Clause, sedangkan BasicSR menyatakan proyek utamanya memakai Apache 2.0 dan mencatat lisensi berbeda untuk beberapa komponen pihak ketiga. [8] [9] ONNX Runtime Android 1.32.0 tersedia di Maven Central dengan lisensi MIT; panduan Android menjelaskan paket AAR dan opsi provider seperti NNAPI/QNN. [6] [7]

Model web `public/models/realesr-general-x4v3.onnx` berukuran 4.866.417 byte dan mempunyai SHA-256 `1940a93ee08283a0a7286183186357b1688fe9fa8ede74604b424586aaddf112`. Catatan model menyebut ekspor ONNX opset 17 dengan input RGB NCHW float32 dan output 4×. Model itu tidak disalin atau dipanggil oleh APK. Inferensi frame video, pemakaian memori, ukuran native runtime, latensi, panas/daya, dan mutu A/B pada perangkat Android belum diuji. Karena itu Peningkat HD dinonaktifkan pada build ini. [14]

## Referensi

[1]: https://developer.android.com/jetpack/androidx/releases/media3 "Rilis AndroidX Media3"
[2]: https://developer.android.com/media/media3/transformer/compositionplayer "CompositionPlayer untuk pratinjau"
[3]: https://developer.android.com/media/media3/transformer/composition "Composition media dan batasannya"
[4]: https://developer.android.com/media/media3/transformer/transformations "Transformer dan efek media"
[5]: https://developer.android.com/training/data-storage/shared/photopicker "Android Photo Picker"
[6]: https://onnxruntime.ai/docs/build/android.html "Panduan build ONNX Runtime Android"
[7]: https://repo.maven.apache.org/maven2/com/microsoft/onnxruntime/onnxruntime-android/1.32.0/onnxruntime-android-1.32.0.pom "Artefak ONNX Runtime Android 1.32.0"
[8]: https://github.com/xinntao/Real-ESRGAN/blob/master/LICENSE "Lisensi Real-ESRGAN"
[9]: https://github.com/XPixelGroup/BasicSR/blob/master/LICENSE/README.md "Lisensi dan atribusi BasicSR"
[10]: https://github.com/SysAdminDoc/ClearCut/tree/b9e6430daba1fb781dc7bb9a1c532a78b63228dd "Source ClearCut pada commit yang diaudit"
[11]: https://github.com/SysAdminDoc/ClearCut/blob/b9e6430daba1fb781dc7bb9a1c532a78b63228dd/LICENSE "Lisensi ClearCut"
[12]: https://github.com/SysAdminDoc/ClearCut/blob/b9e6430daba1fb781dc7bb9a1c532a78b63228dd/app/src/main/java/com/novacut/editor/engine/UpscaleEngine.kt "UpscaleEngine ClearCut yang diaudit"
[13]: https://github.com/SysAdminDoc/ClearCut/blob/b9e6430daba1fb781dc7bb9a1c532a78b63228dd/app/src/main/java/com/novacut/editor/engine/VideoEngine.kt "VideoEngine ClearCut yang diaudit"
[14]: https://huggingface.co/CoderViking/realesr-general-x4v3-onnx/tree/c6a971706797c7502945a2b4c4274fce4900d4ab "Model card ekspor ONNX Real-ESRGAN"
