# Roadmap SOP Atlas

Versi produk saat ini: **1.1**. Arah pengembangan disepakati pada 9 Desember 2026. Fondasi V2 memakai React + TypeScript dengan katalog lab `/labs`, mesin simulasi bersama, dan editor skenario di Mode developer. Fitur V2 lainnya belum memiliki jadwal rilis.

## Versi 1.1 — perluasan atlas

Fokus tahap ini adalah memperkaya grafik dan memperluas ruang penjelajahan:

- Atlas utama menjadi halaman penuh untuk menjelajahi bab; rak pengetahuan tetap menjadi halaman tersendiri untuk mencari dan membaca materi.
- Setiap bab memiliki subatlas berupa peta materi 2D, dengan navigasi atlas utama → bab → materi dan jalan kembali yang jelas. Pencarian lokal dan pembagian 12 materi per area menjaga peta tetap terbaca saat isi bab bertambah.
- Mode developer mengelola identitas situs, bab, materi, ikon, warna, dan tampilan grafik atlas. Kontrol visual v1.1 mencakup empat bentuk portal (buku gerbang, menara, kristal, arsip), ukuran 80–120%, warna latar/halaman/sampul/aksen, dan partikel. Perubahan diterapkan pada atlas dan subatlas; susunan dunia bebas masuk world designer v2.0.
- Pengalaman pembaca tetap publik, tanpa progres pribadi dan bookmark.

Perilaku yang sudah tersedia dan cara menjalankannya dijelaskan di [README](README.md). Optimasi efisiensi dibahas setelah arah fitur dan tampilan terbentuk.

## Versi 2.0 — ide yang disimpan

| Fitur | Pengalaman yang dituju | Catatan cakupan |
| --- | --- | --- |
| Hubungan materi dan backlinks | Melihat materi yang berkaitan dan catatan lain yang merujuk ke materi yang sedang dibaca. | Peta hubungan per bab maupun seluruh pengetahuan, dengan hubungan yang bisa dikelola developer. |
| Lab interaktif | Mencoba konsep melalui latihan atau skenario setelah membaca materi. | Katalog, pencarian/filter, editor skenario, draf/publikasi, dan pratinjau tersedia. Simulasi terminal React + TypeScript memakai kondisi, aturan perintah, petunjuk, serta validasi hasil yang dapat dikelola tanpa mengubah kode. Eksekusi server/container belum termasuk. |
| Rute penjelajahan | Memilih jalur materi terkurasi, misalnya dasar server → jaringan → deployment. | Membantu orientasi tanpa mengembalikan progres atau bookmark pribadi. |
| Mode troubleshooting | Memilih gejala, mengikuti langkah pemeriksaan, lalu menemukan penyebab dan solusi. | Developer dapat menulis alur keputusan dan menautkannya ke materi. |
| Diagram yang lebih kaya | Menelusuri diagram arsitektur, alur kerja, dan ilustrasi konsep di dalam materi. | Editor diagram dan hubungannya dengan isi materi dipilih saat pengerjaan v2.0. |
| World designer lanjutan | Menyusun dunia dan subatlas dengan bentuk objek, penempatan, dekorasi, dan tema visual yang lebih bebas. | Melanjutkan kontrol visual v1.1; batas pengeditan dan pratinjau ditetapkan sebelum implementasi. |
| Autosave dan riwayat developer | Memulihkan pekerjaan setelah tab tertutup atau laptop mati dan meninjau perubahan terdahulu. | Draft otomatis, riwayat revisi, pemulihan, dan tempat sampah untuk konten yang dihapus. |

Daftar ini adalah backlog fitur. Urutan pengerjaan dapat berubah setelah v1.1 selesai dan pengalaman atlas ditinjau. Fungsi tambahan yang belum dijelaskan pengguna tetap ditunda sampai referensinya diberikan.

## Referensi inspirasi

- [Quartz Graph View](https://quartz.jzhao.xyz/features/graph-view) dan [Backlinks](https://quartz.jzhao.xyz/features/backlinks): peta hubungan antarmateri.
- [iximiuz Labs](https://labs.iximiuz.com/): latihan dan pembelajaran melalui praktik.
- [roadmap.sh](https://roadmap.sh/devops): jalur materi yang terstruktur.
- [Diátaxis](https://diataxis.fr/): tutorial, panduan langkah, referensi, dan penjelasan untuk membantu merancang isi materi.
- [Excalidraw](https://plus.excalidraw.com/docs/sdk): referensi pengalaman menyusun diagram.

Referensi digunakan sebagai inspirasi. Pilihan implementasi dan integrasi diputuskan saat fitur mulai dikerjakan.
