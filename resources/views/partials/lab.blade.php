<div id="atlas-lab-root" tabindex="-1">
    <div class="lab-loading" role="status" aria-live="polite">
        <h1>Lab interaktif</h1>
        <p>Menyiapkan {{ $boot['lab']['title'] }}…</p>
    </div>
    <noscript>
        <style>#atlas-lab-root .lab-loading { display: none; }</style>
        <section class="lab-noscript" aria-label="JavaScript dibutuhkan">
            <h1>Lab interaktif</h1>
            <h2>Aktifkan JavaScript untuk memulai latihan.</h2>
            <p>Lab interaktif membutuhkan JavaScript. Kamu tetap bisa membaca panduan di rak pengetahuan.</p>
            <a class="button secondary" href="{{ $boot['lab']['backUrl'] }}">Lihat semua lab</a>
        </section>
    </noscript>
</div>
