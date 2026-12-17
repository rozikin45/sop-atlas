import '../css/lab-catalog.css';

export function initializeLabCatalog({ state, icons, escape }) {
    const root = document.querySelector('#lab-catalog');
    const manager = document.querySelector('[data-manage-labs]');
    manager?.addEventListener('click', () => document.dispatchEvent(new CustomEvent('atlas:manage-labs')));
    const auth = () => { if (manager) manager.hidden = !state.developer; };
    document.addEventListener('atlas:developer-auth', auth);
    auth();
    if (!root) return;
    const query = root.querySelector('#lab-search');
    const category = root.querySelector('#lab-category');
    const difficulty = root.querySelector('#lab-difficulty');
    const grid = root.querySelector('#lab-catalog-grid');
    const level = { pemula: 'Pemula', menengah: 'Menengah', lanjutan: 'Lanjutan' };
    function render(syncUrl = false) {
        const term = query.value.trim().toLocaleLowerCase('id');
        const labs = (state.labs || []).filter(lab => (!category.value || lab.category_id === category.value)
            && (!difficulty.value || lab.difficulty === difficulty.value)
            && `${lab.title} ${lab.summary} ${state.categories.find(item => item.id === lab.category_id)?.name || ''}`.toLocaleLowerCase('id').includes(term));
        root.querySelector('#lab-catalog-total').textContent = state.labs?.length || 0;
        root.querySelector('#lab-result-count').textContent = `${labs.length} lab${query.value || category.value || difficulty.value ? ' ditemukan' : ' untuk dicoba'}`;
        grid.innerHTML = labs.length ? labs.map(lab => `<article class="lab-catalog-card">
            <div class="lab-card-top"><span class="lab-card-icon"><i data-lucide="terminal"></i></span><span class="lab-card-type">SIMULASI TERMINAL</span></div>
            <span class="lab-card-category">${escape(state.categories.find(item => item.id === lab.category_id)?.name || 'Lintas pengetahuan')}</span><h2><a href="${escape(lab.url)}">${escape(lab.title)}</a></h2><p>${escape(lab.summary)}</p>
            <div class="lab-card-meta"><span><i data-lucide="layers"></i>${escape(level[lab.difficulty] || lab.difficulty)}</span><span><i data-lucide="clock-3"></i>± ${Number(lab.duration)} menit</span></div>
            <a class="lab-card-start" href="${escape(lab.url)}">Mulai latihan<i data-lucide="arrow-up-right"></i></a></article>`).join('')
            : `<div class="lab-catalog-empty"><i data-lucide="flask-conical"></i><h2>${state.labs?.length ? 'Belum ada lab yang cocok.' : 'Ruang ini sedang disiapkan.'}</h2><p>${state.labs?.length ? 'Coba kata lain atau tampilkan semua latihan.' : 'Lab yang diterbitkan akan muncul di sini.'}</p>${state.labs?.length ? '<button class="button secondary" type="button" data-reset-labs>Tampilkan semua lab</button>' : '<a class="button secondary" href="/library">Buka rak pengetahuan</a>'}</div>`;
        if (syncUrl) {
            const url = new URL(location.href);
            for (const [key, value] of [['q', query.value.trim()], ['category', category.value], ['difficulty', difficulty.value]]) {
                if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
            }
            history.replaceState(null, '', `${url.pathname}${url.search}`);
        }
        icons();
    }
    root.querySelector('form').addEventListener('submit', event => { event.preventDefault(); render(true); });
    query.addEventListener('input', () => render(true));
    category.addEventListener('change', () => render(true));
    difficulty.addEventListener('change', () => render(true));
    grid.addEventListener('click', event => { if (event.target.closest('[data-reset-labs]')) { query.value = ''; category.value = ''; difficulty.value = ''; render(true); } });
    window.addEventListener('atlas:labs-change', event => { state.labs = event.detail.labs; render(); });
    window.addEventListener('atlas:library-change', () => {
        const selected = category.value;
        category.innerHTML = '<option value="">Semua bab</option>' + state.categories.map(item => `<option value="${escape(item.id)}">${escape(item.name)}</option>`).join('');
        category.value = state.categories.some(item => item.id === selected) ? selected : '';
        render();
    });
    window.addEventListener('popstate', () => {
        const params = new URLSearchParams(location.search);
        query.value = params.get('q') || ''; category.value = params.get('category') || ''; difficulty.value = params.get('difficulty') || ''; render();
    });
    render();
}
