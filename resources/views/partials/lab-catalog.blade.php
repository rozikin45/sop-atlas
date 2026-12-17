<div id="lab-catalog" class="lab-catalog" tabindex="-1">
    <div class="page-heading lab-catalog-heading">
        <div><div class="eyebrow">DARI MEMBACA, JADI MENCOBA</div><h1>Ruang <em>percobaan.</em></h1><p>Temukan masalahnya, coba idemu, dan lihat hasilnya. Satu latihan kecil untuk memahami lebih jauh.</p></div>
        <button class="button primary" type="button" data-manage-labs @if(!$boot['developer']) hidden @endif><i data-lucide="plus"></i>Kelola lab</button>
    </div>
    <div class="lab-catalog-intro"><span class="lab-catalog-symbol"><i data-lucide="flask-conical"></i></span><div><strong>Tempat aman untuk bereksperimen.</strong><p>Setiap lab adalah simulasi di browser. Gunakan petunjuk saat buntu dan mulai ulang kapan saja.</p></div><span class="lab-catalog-total"><strong id="lab-catalog-total">{{ count($boot['labs']) }}</strong> lab tersedia</span></div>
    <form class="lab-catalog-filters" role="search" aria-label="Cari lab" id="lab-catalog-filters">
        <label class="search-box"><i data-lucide="search"></i><input type="search" id="lab-search" name="q" value="{{ $boot['catalogFilters']['q'] }}" placeholder="Cari lab atau topik…" aria-label="Cari lab berdasarkan judul atau topik"></label>
        <label class="lab-filter-label">Bab<select id="lab-category" name="category" class="editor-input"><option value="">Semua bab</option>@if($boot['catalogFilters']['category'] && !collect($boot['categories'])->contains('id', $boot['catalogFilters']['category']))<option value="{{ $boot['catalogFilters']['category'] }}" selected>Bab tidak tersedia</option>@endif
        @foreach($boot['categories'] as $category)<option value="{{ $category['id'] }}" @selected($boot['catalogFilters']['category'] === $category['id'])>{{ $category['name'] }}</option>@endforeach</select></label>
        <label class="lab-filter-label">Tingkat<select id="lab-difficulty" name="difficulty" class="editor-input"><option value="">Semua tingkat</option>@if($boot['catalogFilters']['difficulty'] && !in_array($boot['catalogFilters']['difficulty'], ['pemula', 'menengah', 'lanjutan']))<option value="{{ $boot['catalogFilters']['difficulty'] }}" selected>Tingkat tidak tersedia</option>@endif
        @foreach(['pemula'=>'Pemula','menengah'=>'Menengah','lanjutan'=>'Lanjutan'] as $key=>$label)<option value="{{ $key }}" @selected($boot['catalogFilters']['difficulty'] === $key)>{{ $label }}</option>@endforeach</select></label>
        <button class="button secondary lab-catalog-submit" type="submit">Cari</button>
    </form>
    <div class="lab-catalog-results"><span id="lab-result-count" role="status" aria-live="polite">{{ count($boot['catalogLabs']) }} lab untuk dicoba</span><span>PRAKTIK SESUAI RITMEMU <i data-lucide="sparkles"></i></span></div>
    <div class="lab-catalog-grid" id="lab-catalog-grid">
        @forelse($boot['catalogLabs'] as $lab)
            <article class="lab-catalog-card">
                <div class="lab-card-top"><span class="lab-card-icon"><i data-lucide="terminal"></i></span><span class="lab-card-type">SIMULASI TERMINAL</span></div>
                <span class="lab-card-category">{{ collect($boot['categories'])->firstWhere('id', $lab['category_id'])['name'] ?? 'Lintas pengetahuan' }}</span><h2><a href="{{ $lab['url'] }}">{{ $lab['title'] }}</a></h2><p>{{ $lab['summary'] }}</p>
                <div class="lab-card-meta"><span><i data-lucide="layers"></i>{{ ucfirst($lab['difficulty']) }}</span><span><i data-lucide="clock-3"></i>± {{ $lab['duration'] }} menit</span></div>
                <a class="lab-card-start" href="{{ $lab['url'] }}">Mulai latihan<i data-lucide="arrow-up-right"></i></a>
            </article>
        @empty
            <div class="lab-catalog-empty"><i data-lucide="flask-conical"></i><h2>Ruang ini sedang disiapkan.</h2><p>Lab yang diterbitkan akan muncul di sini. Sambil menunggu, jelajahi materi di rak pengetahuan.</p><a class="button secondary" href="{{ route('library') }}">Buka rak pengetahuan</a></div>
        @endforelse
    </div>
    <noscript><style>.lab-catalog-submit { display: inline-flex; }</style><p class="lab-catalog-note">Gunakan tombol Cari untuk menyaring daftar. Aktifkan JavaScript saat membuka latihan.</p></noscript>
</div>
