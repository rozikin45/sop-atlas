<dialog class="developer-dialog" id="developer-dialog" aria-labelledby="developer-title">
    <header class="developer-header">
        <div><span class="eyebrow">RUANG PENGELOLA</span><h2 id="developer-title">Mode developer.</h2><p>Atur rumah untuk pengetahuan bersama.</p></div>
        <div class="developer-header-actions"><button class="button secondary" id="developer-logout" type="button"><i data-lucide="log-out"></i>Keluar</button><button class="icon-button" type="button" data-close="developer-dialog" aria-label="Tutup mode developer"><i data-lucide="x"></i></button></div>
    </header>
    <nav class="developer-tabs" role="tablist" aria-label="Pengaturan developer">
        <button type="button" id="developer-tab-identity" role="tab" aria-controls="developer-identity-panel" aria-selected="true" data-developer-tab="identity" class="is-active"><i data-lucide="book-open"></i>Identitas situs</button>
        <button type="button" id="developer-tab-chapters" role="tab" aria-controls="developer-chapters-panel" aria-selected="false" data-developer-tab="chapters" tabindex="-1"><i data-lucide="layers"></i>Bab pengetahuan <span id="developer-chapter-count">0</span></button>
        <button type="button" id="developer-tab-labs" role="tab" aria-controls="developer-labs-panel" aria-selected="false" data-developer-tab="labs" tabindex="-1"><i data-lucide="flask-conical"></i>Lab interaktif <span id="developer-lab-count">0</span></button>
    </nav>
    <div class="developer-loading" id="developer-loading" role="status" hidden>Menyiapkan ruang developer…</div>
    <p class="developer-notice editor-form-error" id="developer-load-error" role="alert" hidden></p>
    <div class="developer-content" id="developer-content">
        <section class="developer-panel developer-identity-panel" id="developer-identity-panel" role="tabpanel" aria-labelledby="developer-tab-identity">
            <form id="developer-identity-form">
                <div class="developer-section-heading"><h3>Berikan duniamu sebuah nama.</h3><p>Perubahan ini langsung tampil bagi seluruh pembaca.</p></div>
                <label class="editor-label" for="developer-site-name">Nama situs<input class="editor-input" id="developer-site-name" name="name" maxlength="80" required></label>
                <label class="editor-label" for="developer-site-tagline">Tagline<input class="editor-input" id="developer-site-tagline" name="tagline" maxlength="160" required></label>
                <div class="developer-field-pair">
                    <label class="editor-label" for="developer-intro-title">Judul atlas<input class="editor-input" id="developer-intro-title" name="intro_title" maxlength="120" required></label>
                    <label class="editor-label" for="developer-intro-highlight">Sorotan judul<input class="editor-input" id="developer-intro-highlight" name="intro_highlight" maxlength="120" required></label>
                </div>
                <label class="editor-label" for="developer-intro-description">Pengantar atlas<textarea class="editor-input" id="developer-intro-description" name="intro_description" rows="3" maxlength="300" required></textarea></label>
                <fieldset class="developer-visual-settings">
                    <legend>Wajah atlas</legend>
                    <p>Atur warna dunia dan suasana penjelajahannya.</p>
                    <div class="developer-palette-fields">
                        <label class="editor-label" for="developer-atlas-background">Latar dunia<input class="developer-color-input" id="developer-atlas-background" name="atlas_background" type="color" value="#e9e4d8" required></label>
                        <label class="editor-label" for="developer-atlas-paper">Halaman buku<input class="developer-color-input" id="developer-atlas-paper" name="atlas_paper" type="color" value="#fff4d9" required></label>
                        <label class="editor-label" for="developer-atlas-cover">Sampul buku<input class="developer-color-input" id="developer-atlas-cover" name="atlas_cover" type="color" value="#734b3b" required></label>
                        <label class="editor-label" for="developer-atlas-accent">Aksen dunia<input class="developer-color-input" id="developer-atlas-accent" name="atlas_accent" type="color" value="#bd533d" required></label>
                    </div>
                    <label class="developer-checkbox" for="developer-atlas-particles"><input id="developer-atlas-particles" name="atlas_particles" type="checkbox" checked><span>Partikel melayang di atlas</span></label>
                    <div class="developer-world-preview" id="developer-world-preview" aria-label="Pratinjau palet atlas"><span class="developer-preview-world-book"><span></span><span></span></span><span class="developer-preview-world-spark" aria-hidden="true">✦</span><small>Pratinjau palet</small></div>
                </fieldset>
                <p class="editor-form-error" id="developer-identity-error" role="alert" hidden></p>
                <div class="developer-form-footer"><span>Nama dan pengantar menyambut setiap pengunjung.</span><button class="button primary" type="submit" id="developer-identity-save"><i data-lucide="check"></i><span>Simpan identitas</span></button></div>
            </form>
            <aside class="developer-identity-preview" aria-label="Pratinjau identitas situs"><span class="section-kicker">SEPERTI INI PEMBACA MENYAPAMU</span><div class="developer-preview-brand"><i data-lucide="book-open"></i><strong id="developer-preview-name"></strong></div><span id="developer-preview-tagline"></span><h3><span id="developer-preview-title"></span><em id="developer-preview-highlight"></em></h3><p id="developer-preview-description"></p><div class="developer-preview-mark" aria-hidden="true">✳</div></aside>
        </section>
        <section class="developer-panel" id="developer-chapters-panel" role="tabpanel" aria-labelledby="developer-tab-chapters" hidden>
            <div class="developer-chapter-layout">
                <aside class="developer-chapter-directory" aria-label="Daftar bab">
                    <div class="developer-directory-header"><strong>Semua bab</strong><button class="button secondary" type="button" id="developer-add-chapter"><i data-lucide="plus"></i>Tambah</button></div>
                    <label class="search-box developer-chapter-search"><i data-lucide="search"></i><input id="developer-chapter-search" type="search" placeholder="Cari nama bab…" aria-label="Cari bab untuk dikelola"></label>
                    <div class="developer-chapter-list" id="developer-chapter-list"></div>
                </aside>
                <form id="developer-chapter-form">
                    <div class="developer-section-heading"><span class="section-kicker" id="developer-chapter-kicker">BAB BARU</span><h3 id="developer-chapter-heading">Tempat untuk rasa ingin tahu.</h3><p>Atur nama, ikon, warna, dan bentuk portal yang mewakili bab ini.</p></div>
                    <label class="editor-label" for="developer-chapter-name">Nama bab<input class="editor-input" id="developer-chapter-name" name="name" maxlength="100" required placeholder="Contoh: Panduan aplikasi"></label>
                    <label class="editor-label" for="developer-chapter-description">Deskripsi<textarea class="editor-input" id="developer-chapter-description" name="description" rows="3" maxlength="500" required placeholder="Apa yang bisa ditemukan pembaca di bab ini?"></textarea></label>
                    <div class="developer-chapter-options">
                        <label class="editor-label" for="developer-chapter-color">Warna<input id="developer-chapter-color" type="color" name="color" value="#5f7960" required></label>
                        <label class="editor-label" for="developer-chapter-icon">Ikon<select class="editor-input" id="developer-chapter-icon" name="icon" required><option value="book-open">Buku</option><option value="box">Kotak</option><option value="server">Server</option><option value="database">Database</option><option value="network">Jaringan</option><option value="code">Kode</option><option value="wrench">Perkakas</option><option value="library">Rak</option><option value="layers">Lapisan</option><option value="map">Peta</option><option value="globe">Globe</option><option value="cpu">Prosesor</option><option value="shield">Perisai</option><option value="terminal">Terminal</option><option value="lightbulb">Ide</option><option value="graduation-cap">Pembelajaran</option></select></label>
                        <label class="editor-label" for="developer-chapter-order">Urutan<input class="editor-input" id="developer-chapter-order" name="order" type="number" min="0" max="1000000" step="1" required value="0"></label>
                    </div>
                    <div class="developer-field-pair developer-portal-fields">
                        <label class="editor-label" for="developer-chapter-style">Bentuk portal<select class="editor-input" id="developer-chapter-style" name="portal_style" required><option value="book">Buku gerbang</option><option value="tower">Menara</option><option value="crystal">Kristal</option><option value="archive">Arsip</option></select></label>
                        <label class="editor-label" for="developer-chapter-scale">Ukuran portal<select class="editor-input" id="developer-chapter-scale" name="portal_scale" required><option value="0.8">Kecil · 80%</option><option value="0.9">Ringkas · 90%</option><option value="1">Normal · 100%</option><option value="1.1">Besar · 110%</option><option value="1.2">Megah · 120%</option></select></label>
                    </div>
                    <div class="developer-portal-preview" id="developer-portal-preview" data-style="book" aria-label="Pratinjau identitas portal"><span class="developer-preview-portal"><span id="developer-preview-chapter-icon"><i data-lucide="book-open"></i></span></span><span><strong id="developer-preview-chapter-name">Bab baru</strong><small id="developer-preview-chapter-style">Buku gerbang · 100%</small></span></div>
                    <p class="developer-chapter-note" id="developer-chapter-note">Setelah bab dibuat, tambahkan catatan dari rak pengetahuan.</p>
                    <p class="editor-form-error" id="developer-chapter-error" role="alert" hidden></p>
                    <div class="developer-form-footer"><button class="button danger" id="developer-delete-chapter" type="button" hidden><i data-lucide="trash-2"></i>Hapus bab</button><button class="button primary" id="developer-chapter-save" type="submit"><i data-lucide="check"></i><span>Tambah bab</span></button></div>
                </form>
            </div>
        </section>
        @include('partials.lab-editor')
    </div>
</dialog>
<dialog class="info-dialog" id="developer-discard-dialog" aria-labelledby="developer-discard-title"><div class="eyebrow">PERUBAHAN BELUM TERSIMPAN</div><h2 id="developer-discard-title">Kembali menyimpan?</h2><p>Perubahan pengaturan belum disimpan. Lanjutkan mengatur atau buang perubahan untuk meninggalkan formulir ini.</p><div class="delete-actions"><button class="button secondary" data-close="developer-discard-dialog" type="button">Lanjut mengatur</button><button class="button danger" id="developer-discard-confirm" type="button">Buang perubahan</button></div></dialog>
<dialog class="info-dialog" id="developer-delete-dialog" aria-labelledby="developer-delete-title"><div class="eyebrow">KELOLA BAB PENGETAHUAN</div><h2 id="developer-delete-title">Hapus bab kosong ini?</h2><p id="developer-delete-description"></p><p>Bab yang berisi catatan perlu dikosongkan terlebih dahulu.</p><p class="editor-form-error" id="developer-delete-error" role="alert" hidden></p><div class="delete-actions"><button class="button secondary" data-close="developer-delete-dialog" type="button">Batal</button><button class="button danger" id="developer-delete-confirm" type="button">Ya, hapus bab</button></div></dialog>

<dialog class="lab-editor-preview-dialog" id="lab-editor-preview-dialog" aria-labelledby="lab-editor-preview-title"><header class="lab-editor-preview-header"><div><span class="eyebrow">COBA SKENARIOMU</span><h2 id="lab-editor-preview-title">Pratinjau lab.</h2><p>Perubahan belum disimpan. Tutup pratinjau untuk melanjutkan mengedit.</p></div><button class="icon-button" type="button" data-close="lab-editor-preview-dialog" aria-label="Tutup pratinjau lab"><i data-lucide="x"></i></button></header><div id="lab-editor-preview-root"></div></dialog>
<dialog class="info-dialog" id="lab-editor-delete-dialog" aria-labelledby="lab-editor-delete-title"><div class="eyebrow">KELOLA LAB INTERAKTIF</div><h2 id="lab-editor-delete-title">Hapus lab ini?</h2><p id="lab-editor-delete-description"></p><p class="editor-form-error" id="lab-editor-delete-error" role="alert" hidden></p><div class="delete-actions"><button class="button secondary" data-close="lab-editor-delete-dialog" type="button">Batal</button><button class="button danger" id="lab-editor-delete-confirm" type="button">Ya, hapus lab</button></div></dialog>
