# Arsip editor Android native terdahulu

Folder ini menyimpan implementasi Editor berbasis Media3, runtime ONNX Android, model Real-ESRGAN, lisensi, dan unit test dari jalur native yang pernah ada. Source sengaja dipertahankan untuk referensi; folder ini tidak termasuk source set Gradle aktif dan tidak dipaketkan ke APK v3.4.3.

Rute Editor aktif memakai static export web yang dibangun dari repo dan dibundel di APK. Karena itu dependency Media3/ONNX Android lama dan salinan model native dikeluarkan dari APK. ONNX Runtime Web serta model yang dipakai versi web tetap menjadi bagian dari aset static export yang dibundel.
