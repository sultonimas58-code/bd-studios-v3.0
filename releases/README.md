# APK releases

Folder ini menyimpan metadata rilis APK. Binary APK tidak disimpan di Git karena ukuran file debug melebihi batas 100 MB GitHub.

## BD Studios v4.1.1

- Varian: debug APK untuk instalasi langsung pada perangkat Android
- Application ID: `com.bdstudios.app`
- Version code: `54`
- Ukuran build lokal: `141611028` bytes
- SHA-256: lihat [`BD-Studios-v4.1.1-debug.sha256`](./BD-Studios-v4.1.1-debug.sha256)
- Binary: dibuat dari source terbaru yang sudah memuat menu **AI Lokal**, bukan file yang di-commit

## BD Studios v4.1.0

- Varian: debug APK untuk instalasi langsung pada perangkat Android
- Application ID: `com.bdstudios.app`
- Version code: `53`
- Ukuran build lokal: `141594892` bytes
- SHA-256: lihat [`BD-Studios-v4.1.0-debug.sha256`](./BD-Studios-v4.1.0-debug.sha256)
- Binary: dibuat secara lokal dari source repository, bukan file yang di-commit

## Cara membuat APK

Prasyarat:

- Node.js 20.9 atau lebih baru
- npm 10.9.9
- JDK 17 atau 21
- Android SDK dengan `platforms;android-36`, `build-tools;36.0.0`, dan `platform-tools`

Dari root repository jalankan:

```bash
npm ci
npm run android:apk
```

Hasilnya:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Untuk membuat salinan bernama rilis:

```bash
cp android/app/build/outputs/apk/debug/app-debug.apk releases/BD-Studios-v4.1.1-debug.apk
sha256sum releases/BD-Studios-v4.1.1-debug.apk
```

Jangan commit binary APK debug ke GitHub. Upload APK secara terpisah ke halaman GitHub Releases, penyimpanan distribusi, atau bagikan langsung ke perangkat uji. Aset ONNX tetap disimpan di `public/models/` dan otomatis ikut masuk ke web export serta APK saat build.

Panduan Android lengkap ada di [`docs/ANDROID_APK.md`](../docs/ANDROID_APK.md).
