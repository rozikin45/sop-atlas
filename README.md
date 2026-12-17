# SOP Atlas

Ruang pengetahuan publik berbasis Laravel 12 dan Three.js. Halaman `/` adalah atlas buku 3D layar penuh; `/library` adalah rak untuk mencari dan membaca catatan. Mode developer mengelola identitas situs, bab, dan catatan untuk seluruh pembaca.

**Versi saat ini: 1.1, dengan fondasi V2 React + TypeScript.** Atlas, peta, dan pembaca tetap berjalan melalui Blade dan modul JavaScript. Lab pertama tersedia di `/labs/repair-nginx`; React dan CSS lab dimuat pada halaman latihan serta saat membuka pratinjau developer. Pengembangan V2 berikutnya dicatat di [ROADMAP.md](ROADMAP.md).

## Menjalankan

Kebutuhan: PHP 8.2+, Composer, Node.js 22.12+ (Node 24 didukung), dan npm. Versi ini memakai file JSON tanpa driver database.

```bash
composer install
cp .env.example .env
php artisan key:generate
npm ci
npm run build
php artisan serve --host=127.0.0.1 --port=8000
```

Buka http://localhost:8000. Untuk pengembangan frontend, jalankan `npm run dev` di terminal kedua. Jalankan `npm run build` setelah mengubah aset produksi. Document root Nginx/Apache harus mengarah ke **public/**.

### GitHub Codespaces

Repository sudah menyediakan konfigurasi `.devcontainer`. Saat Codespace dibuat, Composer dependencies, npm dependencies, `.env`, application key, dan aset Vite akan dipasang otomatis.

Setelah proses setup selesai, jalankan:

```bash
php artisan serve --host=0.0.0.0 --port=8000
```

Buka port `8000` melalui panel **Ports** Codespaces. Karena aset produksi dibangun saat setup, CSS tidak bergantung pada Vite development server.

## Penjelajahan dan membaca

- Atlas menampilkan maksimal enam portal pada satu halaman dunia. Tombol sebelumnya/berikutnya dan pemilih dunia menjangkau seluruh bab; tautan contohnya `/?world=2`.
- Peta menampilkan dunia sebagai pulau dengan kontur, sungai, jalur jelajah, dan penanda bab yang membuka subatlas. Semua bab tersedia; setiap enam bab membentuk satu pulau. Geser untuk menjelajah, gulir/cubit atau gunakan tombol +/− untuk zoom, dan tombol bingkai untuk melihat seluruh peta. Saat area peta terfokus, tombol panah menggeser, +/− mengatur zoom, dan 0/Home menampilkan seluruh peta. Pencarian menyorot dan memusatkan bab yang cocok. Peta menjadi fallback ketika WebGL tidak tersedia, dan renderer 3D berhenti menggambar selama Peta aktif.
- Klik portal atau bab di atlas untuk membuka `/subatlas/server`, peta materi khusus bab tersebut. Subatlas menampilkan 12 materi per area, pencarian lokal, dan tautan kembali ke atlas atau rak. Pencarian materi memakai `/library?q=nginx`. Back/Forward memulihkan pilihan dunia atau filter pencarian.
- Rak menampilkan 24 catatan per bagian. Pencarian mencakup judul, ringkasan, tag, dan nama bab. Materi terbuka dalam pembaca Markdown dengan salin kode dan navigasi materi berikutnya di bab yang sama.
- Pilih **TPP** atau **FPP** di toolbar, atau tekan **V** untuk mengganti mode kamera. TPP menampilkan karakter dengan kamera yang mengikuti; seret untuk memutar kamera dan gulir untuk mengatur jarak. FPP memakai pandangan karakter; seret untuk melihat sekeliling.
- WASD/panah untuk berjalan, Space untuk melompat, E untuk membuka bab terdekat. Klik dunia terlebih dahulu untuk mengaktifkan kontrol keyboard. Kontrol arah sentuh tersedia pada perangkat sentuh; seret area dunia untuk melihat.
- Kamus istilah dan tema gelap tersedia. Font dan aset 3D dibundel lokal.
- Progres baca, penanda selesai, dan bookmark sudah dihapus dari antarmuka serta API. Tidak ada profil belajar per pengunjung. Sesi hanya diperlukan untuk autentikasi developer dan perlindungan CSRF.

## Lab interaktif

Navigasi **Lab interaktif** membuka katalog `/labs`. Cari berdasarkan judul/topik atau saring menurut bab dan tingkat kesulitan. Lab yang diterbitkan muncul di katalog dan tombol **Coba di Lab** pada materi terkait. Setiap materi dapat terhubung ke beberapa lab.

Lab Repair Nginx di `/labs/repair-nginx` tetap tersedia. Semua lab terminal memakai mesin simulasi deklaratif yang sama: perintah mengubah kondisi latihan di browser, menyelesaikan atau membatalkan misi, dan menghasilkan respons yang ditulis pengelola. `help` menampilkan perintah yang tersedia; `clear` membersihkan terminal; panah atas/bawah memanggil riwayat. **Periksa hasil** memeriksa semua misi dan syarat kondisi akhir. **Ulangi** mengembalikan kondisi awal.

### Menambah lab tanpa mengubah kode

1. Masuk **Mode developer → Lab interaktif → Tambah lab**. Isi judul, ringkasan, bab, materi terkait (opsional), tingkat, durasi, pesan awal, dan pesan berhasil.
2. Tambahkan **kondisi latihan** bila skenario memerlukan status, misalnya `layanan-aktif` dengan nilai awal Tidak. Kondisi menggunakan nilai Ya/Tidak.
3. Tulis **misi**: judul, penjelasan, petunjuk, dan contoh perintah. ID misi/kondisi adalah penanda stabil di dalam skenario.
4. Tambahkan **respons perintah**. Isi satu alias per baris, respons terminal, jenis respons, syarat kondisi sebelum dijalankan, perubahan kondisi, misi yang diselesaikan, serta misi yang dibatalkan. Satu perintah dapat memiliki dua respons berbeda bila syarat kondisinya berlawanan.
5. Tentukan **syarat berhasil** bila diperlukan. Semua misi harus selesai dan setiap syarat kondisi akhir harus cocok. Setiap misi harus memiliki perintah yang menyelesaikannya.
6. Pilih **Pratinjau** untuk menjalankan isi formulir tanpa menyimpan. Simpan sebagai draf untuk melanjutkan nanti; aktifkan **Terbitkan** saat siap. Draf hanya terlihat di pengelola dan tidak dapat dibuka melalui URL publik.

Contoh sederhana: kondisi `layanan-aktif` dimulai Tidak; misi `nyalakan` diselesaikan oleh `systemctl start nginx`, yang juga mengubah kondisi menjadi Ya. Syarat berhasil mewajibkan `layanan-aktif` Ya. Untuk respons gagal/sukses `curl -I http://localhost`, buat dua aturan dengan syarat kondisi yang berlawanan. Gunakan **Salin lab** untuk mengembangkan skenario dari lab yang sudah ada.

Lab disimpan terpisah di **storage/app/atlas/labs.json**; sebelum penyimpanan pertama, seed dibaca dari `resources/data/labs.json`. `ATLAS_LABS_PATH` dapat mengganti lokasi untuk pengujian. Backup file ini bersama `library.json`. Penyimpanan memakai lock, penggantian atomik, dan pemeriksaan revisi; konflik perubahan tidak menimpa sesi lain. Menghapus lab memerlukan konfirmasi. Penghapusan materi tidak menghapus lab yang terhubung.

Simulasi tidak menjalankan shell, SSH, container, kode JavaScript dari formulir, atau perintah di server. Kondisi latihan berada dalam memori halaman dan kembali awal saat halaman dimuat ulang; tidak ada profil atau progres pribadi tersimpan. Interaksi di luar simulasi terminal (misalnya menggambar topologi) memerlukan komponen baru.

React hanya dimuat pada halaman latihan dan saat membuka pratinjau developer. Entry `resources/js/lab.tsx` mengekspor `mountLab`; `lab/TerminalLab.tsx` merender skenario; `lab/engine.ts` memproses aturan bertipe. Formulir pengelola berada di `lab-editor.js`, katalog di `lab-catalog.js`, dan API pengelolaan terlindungi berada di `/developer/labs`.

## Mode developer

Klik **Mode developer** di menu samping atau rak, lalu masukkan password yang sama dengan password editor sebelumnya. Setelah masuk:

1. **Identitas situs** mengubah nama situs, tagline, judul atlas, sorotan judul, dan pengantar, ditambah warna latar dunia, halaman buku, sampul, aksen, serta partikel. Pratinjau tersedia sebelum menyimpan. Hasilnya berlaku untuk seluruh pembaca.
2. **Bab pengetahuan** menambah dan memperbarui nama, deskripsi, warna, ikon, bentuk portal (buku gerbang, menara, kristal, arsip), ukuran 80–120%, serta urutan. Nilai urutan yang lebih kecil tampil lebih dahulu. ID bab tetap stabil ketika nama diganti sehingga tautan dan catatan tetap terhubung.
3. **Tambah catatan** di rak membuka penulisan Markdown dan pratinjau. Ikon pensil di kartu atau pembaca membuka catatan untuk diubah. Catatan dapat dipindahkan ke bab lain dengan mengganti kategori.
4. **Hapus bab** tersedia untuk bab kosong. Pindahkan semua catatannya ke bab lain terlebih dahulu untuk menghapus bab yang berisi materi. Hapus catatan dan hapus bab meminta konfirmasi.
5. **Keluar developer** mengakhiri hak pengelolaan. Pengunjung umum tetap bisa membaca dan tidak bisa mengubah konfigurasi.

Label “Catatan awal” tetap dapat dibaca umum. Satu password developer memberi akses kelola bersama; tidak ada akun dan peran terpisah per pengelola.

Ubah password melalui input tersembunyi:

```bash
php artisan atlas:developer-password
```

Perintah lama `atlas:editor-password` tetap tersedia sebagai alias. Hash tetap disimpan di `ATLAS_EDITOR_PASSWORD_HASH` pada `.env` agar pemasangan lama tetap kompatibel. File lokal `.editor-credentials` adalah catatan password awal, bukan sumber autentikasi, dan tidak otomatis berubah saat rotasi. Jangan letakkan konfigurasi atau kredensial di `public/`.

## Penyimpanan

`resources/data/lessons.json` adalah data seed. Penyimpanan pertama dari mode developer menyalin data ke **storage/app/atlas/library.json**, lalu file runtime menjadi sumber data aktif. File ini menyimpan `settings`, `categories`, dan `lessons`; format lama tanpa settings atau urutan bab dibaca dengan nilai bawaan. Bab dapat ditambah tanpa mengubah source atau build ulang.

Backup file runtime untuk mempertahankan identitas situs, bab, dan catatan. Penulisan memakai lock dan penggantian file atomik. Setiap perubahan memeriksa revisi agar dua sesi developer tidak saling menimpa. Saat konflik, salin perubahan yang belum disimpan lalu muat ulang konfigurasi terbaru.

PHP-FPM memerlukan izin tulis pada `storage` dan `bootstrap/cache`. Gunakan `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL` sesuai domain, dan `SESSION_SECURE_COOKIE=true` untuk HTTPS. Pertahankan `APP_KEY` yang sudah digunakan.

Materi awal berasal dari `catatan.txt`; sebelas catatan awal dan enam bab tetap tersedia. `sop-store.php` aplikasi lama tidak dimigrasikan.

## Struktur dan pengujian

- `app/Services/TutorialLibrary.php`: snapshot publik, konfigurasi, bab/catatan, revisi, dan penyimpanan atomik.
- `AtlasController.php`: atlas, rak, dan pembacaan materi. `EditorController.php`: endpoint terlindungi di `/developer` untuk autentikasi, identitas, bab, catatan, dan pratinjau.
- `resources/js/app.js`: navigasi publik, pencarian, pembaca, dan halaman dunia. `world.js`: WebGL, palet, dan pergantian portal. `atlas-map.js`: bentang peta bab, pencarian, serta kontrol geser/zoom. `subatlas.js`: peta materi bab. `developer.js`: pengelolaan situs/bab. `editor.js`: penulisan catatan.
- `resources/views/partials/`: komponen publik, dialog developer, dan editor catatan.
- `resources/css/app.css`, `pages.css`, `atlas-map.css`, `developer.css`, `subatlas.css`: gaya bersama, halaman, peta atlas, dan antarmuka developer.
- `.qa/`: fixture dan bukti pengujian lokal, diabaikan Git dan berada di luar `public/`.

```bash
php artisan test
npm run typecheck
npm run test:frontend
npm run build
```

Uji backend mencakup akses developer, validasi, konflik revisi, keamanan Markdown, identitas situs, bab dinamis, perlindungan bab berisi catatan, dan penghapusan endpoint progres/bookmark. Uji browser memakai file runtime terisolasi agar data aktif tetap utuh.

## Backup perubahan

- Sebelum pemisahan halaman: `.backups/before-fullscreen-20261208-231338/sop-atlas.tar.gz`.
- Sebelum pengayaan visual v1.1: `.backups/v1.1-before-visual-atlas-20261209-150927/sop-atlas.tar.gz`.
- Sebelum mode developer: `.backups/before-developer-20261209-002438/sop-atlas.tar.gz`.

Masing-masing menyertakan `SHA256SUMS` dan petunjuk pemulihan. Arsip berisi source, dependency, build, konfigurasi privat, dan storage pada waktu backup; `.backups` dan fixture QA dikecualikan dari snapshot terbaru. Periksa dari direktori backup dengan `sha256sum -c SHA256SUMS`. Pulihkan ke direktori kosong:

```bash
tar -xzf sop-atlas.tar.gz -C /direktori/pemulihan
```

Sebelum mengganti instalasi aktif, simpan juga catatan baru yang dibuat setelah backup. Arsip harus tetap di luar `public/`.
