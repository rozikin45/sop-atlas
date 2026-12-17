<section class="developer-panel" id="developer-labs-panel" role="tabpanel" aria-labelledby="developer-tab-labs" hidden>
    <div class="lab-editor-layout">
        <aside class="lab-editor-directory" aria-label="Daftar lab">
            <div class="developer-directory-header"><strong>Semua lab</strong><button class="button secondary" id="lab-editor-add" type="button"><i data-lucide="plus"></i>Tambah lab</button></div>
            <label class="search-box developer-chapter-search"><i data-lucide="search"></i><input id="lab-editor-search" type="search" placeholder="Cari lab…" aria-label="Cari lab untuk dikelola"></label>
            <div id="lab-editor-list" class="developer-chapter-list"></div>
            <p class="lab-editor-help">Mulai dari lab kosong atau salin skenario yang sudah ada, lalu uji lewat pratinjau.</p>
        </aside>
        <form id="lab-editor-form" novalidate>
            <div class="developer-section-heading"><span class="section-kicker" id="lab-editor-kicker">LAB BARU</span><h3 id="lab-editor-heading">Rancang sebuah percobaan.</h3><p>Susun misi, respons terminal, dan kondisi keberhasilannya.</p></div>
            <p class="editor-form-error lab-editor-error" id="lab-editor-error" role="alert" tabindex="-1" hidden></p>
            <fieldset class="lab-editor-section"><legend>1 · Tentang lab</legend>
                <label class="editor-label">Judul lab<input class="editor-input" name="title" maxlength="160" required placeholder="Contoh: Pulihkan koneksi DNS"></label>
                <label class="editor-label">Ringkasan skenario<textarea class="editor-input" name="summary" rows="3" maxlength="500" required placeholder="Masalah apa yang akan dipecahkan peserta?"></textarea></label>
                <div class="developer-field-pair"><label class="editor-label">Bab<select class="editor-input" name="category_id" required></select></label><label class="editor-label">Materi terkait<select class="editor-input" name="lesson_id"></select></label></div>
                <div class="developer-field-pair"><label class="editor-label">Tingkat kesulitan<select class="editor-input" name="difficulty"><option value="pemula">Pemula</option><option value="menengah">Menengah</option><option value="lanjutan">Lanjutan</option></select></label><label class="editor-label">Durasi (menit)<input class="editor-input" name="duration" type="number" min="1" max="240" step="1" required value="5"></label></div>
                <label class="editor-label">Pesan awal terminal<textarea class="editor-input lab-editor-code" name="initial_message" rows="3" maxlength="2000" required placeholder="Jelaskan situasi awal dan arahkan peserta mengetik help."></textarea></label>
                <label class="editor-label">Pesan saat berhasil<textarea class="editor-input" name="success_message" rows="2" maxlength="1000" required placeholder="Apa yang berhasil diperbaiki atau dipelajari?"></textarea></label>
            </fieldset>
            <fieldset class="lab-editor-section"><legend>2 · Kondisi simulasi</legend><p class="lab-editor-help">Kondisi bernilai aktif atau nonaktif. Contoh: “Layanan berjalan” awalnya nonaktif, lalu diaktifkan oleh perintah start.</p><div id="lab-editor-conditions"></div><button class="button secondary lab-editor-add-row" type="button" data-lab-add="conditions"><i data-lucide="plus"></i>Tambah kondisi</button></fieldset>
            <fieldset class="lab-editor-section"><legend>3 · Misi dan petunjuk</legend><p class="lab-editor-help">Misi tampil berurutan. Hubungkan perintah ke misi yang diselesaikannya pada bagian berikutnya.</p><div id="lab-editor-goals"></div><button class="button secondary lab-editor-add-row" type="button" data-lab-add="goals"><i data-lucide="plus"></i>Tambah misi</button></fieldset>
            <fieldset class="lab-editor-section"><legend>4 · Perintah dan respons</legend><p class="lab-editor-help">Satu aturan mencocokkan perintah dan kondisi, menampilkan respons, lalu memperbarui simulasi. Jika beberapa aturan menerima perintah sama, aturan pertama yang kondisinya cocok digunakan. help dan clear sudah tersedia.</p><div id="lab-editor-commands"></div><button class="button secondary lab-editor-add-row" type="button" data-lab-add="commands"><i data-lucide="plus"></i>Tambah aturan perintah</button></fieldset>
            <fieldset class="lab-editor-section"><legend>5 · Periksa keberhasilan</legend><p class="lab-editor-help">Semua misi harus selesai. Tambahkan kondisi akhir bila diperlukan, misalnya layanan harus tetap aktif.</p><div id="lab-editor-success"></div></fieldset>
            <div class="lab-editor-publish"><label class="developer-checkbox"><input type="checkbox" name="published"><span>Publikasikan lab untuk semua pembaca</span></label><p>Jika tidak dicentang, lab tersimpan sebagai draf dan hanya tersedia di pengelola.</p><p id="lab-editor-url" class="lab-editor-help"></p></div>
            <div class="developer-form-footer lab-editor-footer"><button type="button" class="button danger" id="lab-editor-delete" hidden><i data-lucide="trash-2"></i>Hapus</button><button type="button" class="button secondary" id="lab-editor-copy" hidden>Salin lab</button><button type="button" class="button secondary" id="lab-editor-preview"><i data-lucide="eye"></i>Pratinjau</button><button class="button primary" type="submit" id="lab-editor-save"><i data-lucide="check"></i><span>Simpan lab</span></button></div>
        </form>
    </div>
</section>
