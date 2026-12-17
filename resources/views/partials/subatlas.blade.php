<section class="subatlas" id="subatlas" aria-labelledby="subatlas-title">
    <div class="subatlas-heading">
        <a class="subatlas-back" href="{{ route('atlas') }}"><i data-lucide="arrow-left"></i>Atlas utama</a>
        <span class="subatlas-coordinate" id="subatlas-coordinate">SUB-ATLAS · BAB {{ str_pad((string) (collect($boot['categories'])->search(fn ($item) => $item['id'] === $chapter['id']) + 1), 2, '0', STR_PAD_LEFT) }}</span>
        <a class="subatlas-shelf" id="subatlas-shelf" href="{{ route('library', ['category' => $chapter['id']]) }}">Lihat di rak<i data-lucide="arrow-up-right"></i></a>
    </div>
    <div class="subatlas-introduction">
        <div><div class="eyebrow">SATU BAB, BANYAK PENEMUAN</div><h1 id="subatlas-title">{{ $chapter['name'] }}</h1><p id="subatlas-description">{{ $chapter['description'] }}</p></div>
        <div class="subatlas-stat"><strong id="subatlas-total">{{ $chapter['count'] }}</strong><span>materi untuk dijelajahi</span></div>
    </div>
    <div class="subatlas-toolbar">
        <label class="subatlas-search"><i data-lucide="search"></i><input id="subatlas-query" type="search" placeholder="Cari materi di bab ini…" aria-label="Cari materi di bab ini"><kbd>Ctrl K</kbd></label>
        <span class="subatlas-results" id="subatlas-results" role="status" aria-live="polite"></span>
        <button class="button secondary subatlas-developer" id="developer-settings-button" data-developer-open hidden><i data-lucide="square-pen"></i>Kelola atlas</button>
        <button class="button primary subatlas-developer" id="editor-create-button" hidden><i data-lucide="plus"></i>Tambah materi</button>
    </div>
    <div class="subatlas-terrain" id="subatlas-materials" tabindex="-1" aria-label="Peta materi bab">
        <div class="subatlas-contour contour-one" aria-hidden="true"></div><div class="subatlas-contour contour-two" aria-hidden="true"></div>
        <div class="subatlas-terrain-label" aria-hidden="true"><span>KNOWLEDGE TERRAIN</span><span>✦ N</span></div>
        <svg class="subatlas-connections" id="subatlas-connections" aria-hidden="true"></svg>
        <div class="subatlas-beacon" id="subatlas-beacon"><span class="subatlas-monument" id="subatlas-monument"><i data-lucide="{{ $chapter['icon'] }}"></i></span><span class="subatlas-beacon-caption">TITIK AWAL</span><strong id="subatlas-beacon-name">{{ $chapter['name'] }}</strong><p>Ikuti rasa ingin tahu.<br>Pilih satu materi untuk memulai.</p></div>
        <div class="subatlas-nodes" id="subatlas-nodes"></div>
        <noscript><p class="subatlas-noscript">Aktifkan JavaScript untuk menjelajahi peta materi. <a href="{{ route('library', ['category' => $chapter['id']]) }}">Buka rak pengetahuan.</a></p></noscript>
    </div>
    <div class="subatlas-bottom">
        <span class="subatlas-map-note"><span aria-hidden="true">✳</span> Garis mengelompokkan materi dalam satu bab. Mulai dari titik mana saja.</span>
        <nav class="subatlas-pagination" aria-label="Area materi" id="subatlas-pagination"><button class="icon-button" id="subatlas-previous" aria-label="Area sebelumnya"><i data-lucide="arrow-left"></i></button><span id="subatlas-page-label" aria-live="polite"></span><button class="icon-button" id="subatlas-next" aria-label="Area berikutnya"><i data-lucide="arrow-right"></i></button></nav>
    </div>
</section>
