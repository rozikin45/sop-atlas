            <section class="library-section" id="library" aria-label="Daftar tutorial">
                <div class="section-heading"><div><div class="section-kicker">SEDIKIT DEMI SEDIKIT, MENJADI PAHAM</div><h2 id="library-title">Semua materi <span class="section-count" id="lesson-count">{{ count($boot['lessons']) }}</span></h2><p id="library-description">Pilih rasa ingin tahumu hari ini.</p></div></div>
                <div class="active-category" id="active-category" hidden></div>
                <div class="editor-toolbar" aria-label="Kelola materi">
                    <span class="editor-status" id="editor-status"><i data-lucide="notebook-pen"></i>Kelola pengetahuan bersama.</span>
                    <div class="editor-toolbar-actions">
                        <button class="button secondary" id="editor-login-button"><i data-lucide="lock-keyhole"></i>Mode developer</button>
                        <button class="button secondary" id="developer-settings-button" data-developer-open hidden><i data-lucide="layers"></i>Kelola situs &amp; bab</button>
                        <button class="button primary" id="editor-create-button" hidden><i data-lucide="plus"></i>Tambah catatan</button>
                        <button class="icon-button" id="editor-logout-button" hidden aria-label="Keluar developer" title="Keluar developer"><i data-lucide="log-out"></i></button>
                    </div>
                </div>
                <div class="lesson-grid" id="lesson-grid"></div>
                <div class="library-more"><button class="button secondary" id="show-more">Tampilkan materi lainnya<i data-lucide="arrow-down"></i></button></div>
            </section>
