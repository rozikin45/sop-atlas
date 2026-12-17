    <aside class="sidebar" id="sidebar" aria-label="Navigasi utama">
        <a href="{{ route('atlas') }}" class="brand" data-site-home aria-label="{{ $boot['settings']['name'] }} beranda">
            <span class="brand-mark"><i data-lucide="book-open"></i></span>
            <span><span class="brand-name" data-site-name>{{ $boot['settings']['name'] }}</span><span class="brand-caption" data-site-tagline>{{ $boot['settings']['tagline'] }}</span></span>
        </a>
        <button class="icon-button sidebar-close" data-close-sidebar aria-label="Tutup navigasi"><i data-lucide="x"></i></button>
        <div class="sidebar-section-label">RUANG BELAJAR</div>
        <nav class="main-navigation">
            <a href="{{ route('atlas') }}" class="nav-item {{ $page === 'explore' ? 'is-active' : '' }}" data-nav="explore"><i class="nav-icon" data-lucide="compass"></i><span>Atlas penjelajahan</span><span class="nav-active-dot"></span></a>
            <a href="{{ route('library') }}" class="nav-item {{ $page === 'library' ? 'is-active' : '' }}" data-nav="library"><i class="nav-icon" data-lucide="library"></i><span>Rak pengetahuan</span><span class="nav-count" id="library-nav-count">{{ count($boot['lessons']) }}</span></a>
            <a href="{{ route('labs.index') }}" class="nav-item {{ in_array($page, ['lab', 'labs']) ? 'is-active' : '' }}" data-nav="lab" @if(in_array($page, ['lab', 'labs'])) aria-current="page" @endif><i class="nav-icon" data-lucide="flask-conical"></i><span>Lab interaktif</span><span class="nav-active-dot"></span></a>
            <button class="nav-item" data-nav="glossary"><i class="nav-icon" data-lucide="whole-word"></i><span>Kamus istilah</span></button>
        </nav>
        <div class="sidebar-section-label category-label">BAB PENGETAHUAN <span id="category-nav-count">{{ count($boot['categories']) }}</span></div>
        <label class="chapter-search"><i data-lucide="search"></i><input type="search" id="category-search" placeholder="Cari bab…" aria-label="Cari bab pengetahuan"></label>
        <nav id="category-nav" aria-label="Kategori materi"></nav>
        <div class="sidebar-bottom">
            <span class="atlas-version" aria-label="Versi 1.1">v1.1</span>
            <button class="nav-item" id="daily-lesson" aria-label="Buka materi acak"><i data-lucide="book-open"></i><span>Baca pilihan acak</span></button>
            <button class="nav-item developer-entry" data-developer-open><i data-lucide="code"></i><span data-developer-label>Mode developer</span></button>
        </div>
    </aside>
    <div class="sidebar-scrim" id="sidebar-scrim"></div>
