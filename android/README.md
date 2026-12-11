# BD Studios Android v3.4.1

BD Studios adalah aplikasi editor video Android native. Kreator: Bang D’Jack (Muhammad Zakaria Sultoni). Aplikasi tidak mengunggah media ke server.

## Build dan artefak

Build debug memakai Android SDK 36 dan JDK 21. Dari folder `android/`:

```bash
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

APK hasil build berada di `app/build/outputs/apk/debug/app-debug.apk`; salinan proyek ada di `../release-apk/BD-Studios-v3.4.1-debug.apk`. APK merupakan build debug Gradle, bukan paket distribusi Play Store. ABI yang dikemas adalah `arm64-v8a` dan `armeabi-v7a` agar satu APK tidak melewati batas unggah berkas GitHub 100 MB.

Versi yang tercatat pada pembaruan ini: Android minSdk 26, compileSdk/targetSdk 36, Gradle 9.8.0, Android Gradle Plugin 9.4.1, Kotlin 2.4.10, Media3 1.11.1 dan ONNX Runtime Android 1.32.0. APK v3.4.1 dibangun dengan versionCode 35 dan berukuran 84.455.589 byte; SHA-256: `cf9f2cbb642b3344cf815a415793964adf551ffad0802b797ab4350d0bfa9619`. Metadata diperiksa menggunakan `aapt`: package `com.bdstudios.editor`, minSdk 26, targetSdk 36. Build tidak memasang APK pada perangkat.

Alur layar mengikuti susunan semi-Web yang diminta: Beranda, Pengaturan, dan Ruang Editor. Ruang Editor menempatkan tombol Kembali/Ekspor di header, lalu preview, timeline (termasuk tambah/ganti/hapus media), dan menu editing horizontal. Tampilan dibuat dengan Jetpack Compose native; preview, penyimpanan, dan ekspor media tetap berlangsung lokal menggunakan Media3, bukan mengunggah media ke server.

## Fitur editor yang memiliki jalur implementasi

- Impor banyak gambar dan video, penyisipan setelah klip terpilih, penggantian, penghapusan dan pengosongan timeline.
- Trim awal/akhir, playback dan pause melalui kontrol player, serta kecepatan klip 0,25×–4×.
- Musik latar, pengaturan gain klip dan musik, filter normal/hitam-putih/negatif, dan mirror horizontal.
- Rasio output dan crop zoom/posisi. Pilihan rasio berukuran tetap diterapkan menggunakan efek Media3; `Bebas` tidak memaksa rasio keluaran.
- Efek per klip berupa fade-in/fade-out, zoom-in/zoom-out, swirl dan slide kiri/kanan. Teks dan subtitle yang diketik merupakan overlay statis; overlay gambar statis juga tersedia.
- Panel latar menawarkan warna solid dan gambar lokal. Efek pengisi area letterbox menggunakan dimensi sumber media saat ekspor. Pemrosesan piksel latar dijalankan hanya di jalur ekspor agar preview tidak melakukan operasi CPU tersebut.
- Ekspor MP4 H.264/AAC dengan preset tinggi 720p atau 1080p. Ekspor lokal mencoba menyimpan ke `Movies/BD Studios` dan menjaga layar menyala selama render.
- Draft terakhir, setelan, media/URI, dimensi media, trim, speed dan preset animasi disimpan lokal di preferensi aplikasi. Ini cache proyek terakhir, bukan sistem undo/redo atau riwayat langkah.

## ONNX Real-ESRGAN

Aset `app/src/main/assets/models/realesr-general-x4v3.onnx` (4.866.417 byte) dimuat secara lokal dan checksum SHA-256-nya diperiksa sebelum digunakan. Metadata model menyebut input RGB NCHW float32 rentang [0,1], output skala 4× dan opset 17. Lisensi Real-ESRGAN BSD 3-Clause disertakan sebagai `app/src/main/assets/models/REAL-ESRGAN-LICENSE.txt`. Runtime ONNX Android menggunakan ONNX Runtime Android 1.32.0 (MIT). BasicSR hanya digunakan sebagai referensi algoritma; tidak ada model BasicSR yang dipanggil langsung aplikasi.

Peningkat HD adalah opt-in pada dialog ekspor dan tidak dipakai pada preview. Implementasi menjalankan inferensi CPU bertile, memverifikasi bentuk output, kemudian mereduksi keluaran x4 ke ukuran frame asal untuk menghindari pembesaran ukuran output. Artinya, opsi ini bukan ekspor video dengan resolusi 4×. Proses dapat sangat lambat, panas, boros memori dan baterai. Jalur ini memakai buffer RGBA 8-bit; HDR tidak didukung oleh implementasi saat ini.

Pemeriksaan model di host memakai ONNX Runtime 1.23.2, input acak `[1,3,32,48]`, dan menghasilkan tensor finite `[1,3,128,192]`. Pemeriksaan itu hanya memvalidasi graph/model di host, bukan Android, bukan koneksi GL Media3, dan bukan kualitas visual. ONNX Runtime Android telah menjadi dependency build; inferensi end-to-end melalui Media3 di perangkat belum pernah diuji.

## Fitur yang belum tersedia atau belum terverifikasi

- Playback reverse belum diimplementasikan, walau state internal lama masih memiliki field `reverse`.
- Geser/zoom media atau overlay langsung dengan sentuhan pada preview, penempatan overlay interaktif, dan keyframe belum tersedia.
- Impor subtitle bertimestamp SRT/VTT belum tersedia; subtitle saat ini satu teks statis.
- Latar warna/gambar dikirim ke ekspor untuk area letterbox yang terdeteksi; preview belum merender latar khusus tersebut. Media yang metadata dimensinya tidak terbaca dapat tidak memperoleh fill khusus.
- Tidak ada undo/redo, keyframe, atau transisi antar-klip. Histori lokal hanya menyimpan draft terakhir.
- Perilaku setiap format input, sinkronisasi audio, komposisi multi-klip, kontrol izin URI, ketepatan warna GL/sRGB, hasil ekspor, pemakaian memori, performa AI, suhu, baterai serta hasil visual belum diuji pada ponsel Android.

Build APK dan unit test JVM tidak membuktikan semua fitur berfungsi di perangkat. Tidak tersedia emulator/perangkat Android atau KVM dalam lingkungan build ini. Jangan menganggap opsi ONNX atau mutu hasil video telah tervalidasi sampai uji ekspor aktual di perangkat dilakukan.
