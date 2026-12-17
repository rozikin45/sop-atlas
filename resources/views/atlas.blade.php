<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="theme-color" content="#f6f5f0">
    <meta name="description" content="{{ $boot['settings']['intro_description'] }}">
    <title>{{ $page === 'subatlas' ? $chapter['name'].' — Sub-atlas' : ($page === 'explore' ? 'Atlas penjelajahan' : (in_array($page, ['lab', 'labs']) ? 'Lab interaktif' : 'Rak pengetahuan')) }} — {{ $boot['settings']['name'] }}</title>
    <link rel="icon" href="{{ asset('favicon.svg') }}" type="image/svg+xml">
    @if($page === 'lab')
        @viteReactRefresh
    @endif
    @vite(['resources/css/app.css', 'resources/css/pages.css', 'resources/css/developer.css', 'resources/css/subatlas.css', 'resources/css/atlas-map.css', 'resources/js/app.js'])
    @if($page === 'lab')
        @vite('resources/js/lab.tsx')
    @endif
</head>
<body class="{{ $page }}-page{{ $page === 'subatlas' ? ' library-page' : '' }}">
<a class="skip-link" href="{{ $page === 'explore' ? route('library') : ($page === 'subatlas' ? '#subatlas-materials' : ($page === 'lab' ? '#atlas-lab-root' : ($page === 'labs' ? '#lab-catalog' : '#library'))) }}">{{ $page === 'lab' ? 'Langsung ke latihan' : 'Langsung ke materi' }}</a>
<div class="app-shell">
    @include('partials.navigation')
    <main class="main-area">
        <header class="topbar">
            <button class="icon-button mobile-menu" id="menu-toggle" aria-label="Buka navigasi" aria-expanded="false" aria-controls="sidebar"><i data-lucide="menu"></i></button>
            @if($page === 'explore')
                <a href="{{ route('atlas') }}" class="explore-brand" data-site-home aria-label="{{ $boot['settings']['name'] }} beranda"><span class="brand-mark"><i data-lucide="book-open"></i></span><span class="brand-name" data-site-name>{{ $boot['settings']['name'] }}</span></a>
            @else
                <div class="breadcrumbs"><span>Ruang belajar</span><i data-lucide="chevron-right"></i><strong id="breadcrumb-current">{{ in_array($page, ['lab', 'labs']) ? 'Lab interaktif' : 'Rak pengetahuan' }}</strong></div>
            @endif
            <nav class="page-navigation" aria-label="Halaman belajar">
                <a class="page-nav-link {{ $page === 'explore' ? 'is-active' : '' }}" href="{{ route('atlas') }}" @if($page === 'explore') aria-current="page" @endif><i data-lucide="compass"></i><span>Jelajahi</span></a>
                <a class="page-nav-link {{ $page === 'library' ? 'is-active' : '' }}" href="{{ route('library') }}" @if($page === 'library') aria-current="page" @endif><i data-lucide="library"></i><span>Rak pengetahuan</span></a>
                <a class="page-nav-link {{ in_array($page, ['lab', 'labs']) ? 'is-active' : '' }}" href="{{ route('labs.index') }}" @if(in_array($page, ['lab', 'labs'])) aria-current="page" @endif><i data-lucide="flask-conical"></i><span>Lab interaktif</span></a>
            </nav>
            @if($page === 'library')
                <label class="search-box"><i data-lucide="search"></i><input id="global-search" type="search" placeholder="Cari pengetahuan baru..." aria-label="Cari materi berdasarkan judul atau topik"><kbd>Ctrl K</kbd></label>
            @else
                <a href="{{ route('library', ['search' => 1]) }}" class="icon-button atlas-search-link" data-open-search aria-label="Cari di rak pengetahuan" title="Cari materi (Ctrl K)"><i data-lucide="search"></i></a>
            @endif
            <button class="icon-button" id="theme-toggle" aria-label="Ganti tema gelap"><i data-lucide="sun"></i></button>
            <button class="icon-button help-trigger" aria-label="Bantuan"><i data-lucide="circle-help"></i></button>
        </header>
        <section class="dashboard" aria-label="{{ $page === 'subatlas' ? 'Peta materi '.$chapter['name'] : ($page === 'explore' ? 'Dunia penjelajahan' : (in_array($page, ['lab', 'labs']) ? 'Lab interaktif' : 'Rak pengetahuan')) }}">
            @if($page === 'explore')
                <div class="world-layout">@include('partials.world')</div>
            @elseif($page === 'subatlas')
                @include('partials.subatlas')
            @elseif($page === 'labs')
                @include('partials.lab-catalog')
            @elseif($page === 'lab')
                @include('partials.lab')
            @else
                <div class="page-heading">
                    <div><div class="eyebrow">SATU HALAMAN, SATU HAL BARU</div><h1>Rak <em>pengetahuan.</em></h1><p>Temukan bab yang kamu butuhkan, baca panduannya, dan bagikan pengetahuan.</p></div>
                    <a class="button secondary" href="{{ route('atlas') }}"><i data-lucide="compass"></i>Kembali menjelajah<i data-lucide="arrow-up-right"></i></a>
                </div>
                <div class="library-layout">
                    @include('partials.library')
                </div>
                <footer class="dashboard-footer"><span><i data-lucide="book-open"></i>Sebuah halaman baru, setiap hari.</span><span>DIBUAT UNTUK RASA INGIN TAHU <span class="footer-star">✳</span></span></footer>
            @endif
        </section>
    </main>
</div>
@include('partials.dialogs')
<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>
<script id="atlas-data" type="application/json">{!! json_encode($boot, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR) !!}</script>
</body>
</html>
