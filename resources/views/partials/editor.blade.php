<dialog class="info-dialog" id="editor-login-dialog" aria-labelledby="editor-login-title">
    <button type="button" class="icon-button close-dialog" data-close="editor-login-dialog" aria-label="Tutup login"><i data-lucide="x"></i></button>
    <span class="info-illustration"><i data-lucide="notebook-pen"></i></span>
    <div class="eyebrow">KELOLA DUNIA PENGETAHUAN</div>
    <h2 id="editor-login-title">Mode developer.</h2>
    <p>Kelola identitas situs, bab, dan catatan untuk semua pembaca.</p>
    <form id="editor-login-form">
        <label class="editor-label" for="editor-password">Password developer</label>
        <input class="editor-input" id="editor-password" type="password" autocomplete="current-password" required maxlength="1024" placeholder="Masukkan password developer">
        <p class="editor-form-error" id="editor-login-error" role="alert" hidden></p>
        <button class="button primary editor-submit" type="submit"><i data-lucide="log-in"></i><span>Masuk developer</span></button>
    </form>
    <p class="editor-login-note">Akses developer dikelola oleh pemilik situs.</p>
</dialog>

<dialog class="lesson-editor-dialog" id="editor-dialog" aria-labelledby="editor-dialog-title">
    <header class="editor-dialog-header">
        <div class="editor-heading"><span class="eyebrow">SETIAP CATATAN BERARTI</span><h2 id="editor-dialog-title">Tambah catatan baru.</h2></div>
        <button type="button" class="icon-button close-dialog" data-close="editor-dialog" aria-label="Tutup catatan"><i data-lucide="x"></i></button>
    </header>
    <form id="lesson-editor-form">
        <div class="editor-form-layout">
            <section class="editor-writing" aria-label="Isi catatan">
                <label class="editor-label" for="editor-title">Judul catatan</label>
                <input class="editor-title-input" id="editor-title" type="text" maxlength="160" required placeholder="Apa yang ingin kamu bagikan?">
                <div class="editor-tabs" role="tablist" aria-label="Mode menulis">
                    <button type="button" role="tab" id="editor-tab-write" aria-controls="editor-content-panel" aria-selected="true" data-editor-tab="write" class="is-active"><i data-lucide="square-pen"></i>Tulis catatan</button>
                    <button type="button" role="tab" id="editor-tab-preview" aria-controls="editor-preview" aria-selected="false" data-editor-tab="preview"><i data-lucide="eye"></i>Pratinjau</button>
                    <span class="editor-markdown-hint">Markdown didukung</span>
                </div>
                <div id="editor-content-panel" role="tabpanel" aria-labelledby="editor-tab-write">
                    <label class="sr-only" for="editor-content">Isi catatan dalam Markdown</label>
                    <textarea class="editor-content-input" id="editor-content" rows="19" maxlength="500000" required placeholder="## Mulai dengan satu langkah&#10;&#10;Tulis panduanmu di sini. Gunakan **tebal**, daftar, atau blok kode.&#10;&#10;```bash&#10;systemctl status nginx&#10;```" spellcheck="false"></textarea>
                </div>
                <div class="reader-body preview-body" id="editor-preview" role="tabpanel" aria-labelledby="editor-tab-preview" hidden></div>
                <p class="editor-help-note"><i data-lucide="info"></i>Gunakan ## untuk judul, - untuk daftar, dan tiga backtick untuk blok kode. Hindari menyertakan password atau token asli.</p>
            </section>
            <aside class="editor-settings" aria-label="Pengaturan catatan">
                <span class="section-kicker">RAPIKAN DI RAK YANG TEPAT</span>
                <label class="editor-label" for="editor-category">Bab</label>
                <select class="editor-input" id="editor-category" required></select>
                <label class="editor-label" for="editor-summary">Ringkasan</label>
                <textarea class="editor-input" id="editor-summary" rows="4" maxlength="500" required placeholder="Jelaskan singkat apa yang akan dipelajari pembaca."></textarea>
                <div class="editor-field-row">
                    <div><label class="editor-label" for="editor-duration">Menit baca</label><input class="editor-input" id="editor-duration" type="number" min="1" max="240" value="5" required></div>
                    <div><label class="editor-label" for="editor-difficulty">Tingkat</label><select class="editor-input" id="editor-difficulty"><option value="pemula">Pemula</option><option value="menengah">Menengah</option><option value="lanjutan">Lanjutan</option><option value="umum">Umum</option><option value="dasar">Dasar</option></select></div>
                </div>
                <label class="editor-label" for="editor-tags">Tag topik</label>
                <input class="editor-input" id="editor-tags" type="text" maxlength="410" placeholder="nginx, linux, server">
                <small class="editor-field-hint">Pisahkan dengan koma. Maksimal 10 tag.</small>
                <label class="editor-label" for="editor-order">Urutan di rak</label>
                <input class="editor-input" id="editor-order" type="number" min="0" max="1000000" value="11" required>
                <label class="editor-draft-label"><input id="editor-draft" type="checkbox"><span>Tandai sebagai catatan awal<small>Tetap dapat dibaca, dengan label “Catatan awal”.</small></span></label>
            </aside>
        </div>
        <footer class="editor-dialog-footer">
            <p class="editor-form-error" id="editor-save-error" role="alert" hidden></p>
            <div class="editor-footer-actions">
                <button type="button" id="editor-delete-button" class="button danger" hidden><i data-lucide="trash-2"></i>Hapus catatan</button>
                <span class="editor-save-caption" id="editor-save-caption">Tersimpan untuk semua pembaca setelah kamu menyimpan.</span>
                <button type="button" class="button secondary" data-close="editor-dialog">Batal</button>
                <button type="submit" class="button primary" id="editor-save-button"><i data-lucide="check"></i><span>Simpan catatan</span></button>
            </div>
        </footer>
    </form>
</dialog>

<dialog class="info-dialog" id="editor-discard-dialog" aria-labelledby="editor-discard-title">
    <div class="eyebrow">CATATAN BELUM TERSIMPAN</div><h2 id="editor-discard-title">Simpan dulu<br>idenya?</h2>
    <p>Perubahan di catatan ini belum disimpan. Kamu bisa kembali menulis atau menutup formulir dan membuang perubahan.</p>
    <div class="delete-actions"><button class="button secondary" data-close="editor-discard-dialog">Kembali menulis</button><button class="button danger" id="editor-discard-confirm">Buang perubahan</button></div>
</dialog>
<dialog class="info-dialog" id="delete-dialog" aria-labelledby="delete-dialog-title">
    <div class="eyebrow">KELOLA RAK PENGETAHUAN</div><h2 id="delete-dialog-title">Hapus catatan ini?</h2>
    <p id="delete-description"></p><p>Catatan ini akan dihapus dari rak dan tidak lagi tersedia untuk pembaca.</p>
    <p class="editor-form-error" id="editor-delete-error" role="alert" hidden></p>
    <div class="delete-actions"><button class="button secondary" data-close="delete-dialog">Batal</button><button class="button danger" id="delete-confirm"><i data-lucide="trash-2"></i>Ya, hapus catatan</button></div>
</dialog>
