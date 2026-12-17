import { initializeLabEditor } from './lab-editor.js';

/** Shared site and chapter management; all writes require a developer session. */
export function initializeDeveloper({ state, request, icons, toast, openDialog, onLibraryChange, requireDeveloper, onAuthChange = () => {} }) {
    const $ = (selector) => document.querySelector(selector);
    const $$ = (selector) => [...document.querySelectorAll(selector)];
    const dialog = $('#developer-dialog');
    const identityForm = $('#developer-identity-form');
    const chapterForm = $('#developer-chapter-form');
    const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
    const identityFields = { name: 'site-name', tagline: 'site-tagline', intro_title: 'intro-title', intro_highlight: 'intro-highlight', intro_description: 'intro-description' };
    const iconsAllowed = new Set(['box', 'server', 'database', 'network', 'code', 'wrench', 'book-open', 'library', 'layers', 'map', 'globe', 'cpu', 'shield', 'terminal', 'lightbulb', 'graduation-cap']);
    const paletteFields = { atlas_background: 'background', atlas_paper: 'paper', atlas_cover: 'cover', atlas_accent: 'accent' };
    const paletteDefaults = { atlas_background: '#e9e4d8', atlas_paper: '#fff4d9', atlas_cover: '#734b3b', atlas_accent: '#bd533d' };
    const portalStyles = { book: 'Buku gerbang', tower: 'Menara', crystal: 'Kristal', archive: 'Arsip' };
    let config = null, selectedId = null, activeTab = 'identity', busy = false, pending = null;
    let originalIdentity = '', originalChapter = '', requestVersion = 0;
    const labEditor = initializeLabEditor({
        state, request, escape, icons, toast, openDialog, guard, setBusy,
        isBusy: () => busy, handleAuthError,
        onLabsChange(labs) {
            state.labs = labs;
            window.dispatchEvent(new CustomEvent('atlas:labs-change', { detail: { labs } }));
        },
    });

    function error(selector, message = '') {
        $(selector).textContent = message;
        $(selector).hidden = !message;
    }
    function identityValues() {
        return {
            ...Object.fromEntries(Object.entries(identityFields).map(([key, suffix]) => [key, $(`#developer-${suffix}`).value.trim()])),
            ...Object.fromEntries(Object.entries(paletteFields).map(([key, suffix]) => [key, $(`#developer-atlas-${suffix}`).value])),
            atlas_particles: $('#developer-atlas-particles').checked,
        };
    }
    function chapterValues() {
        return { name: $('#developer-chapter-name').value.trim(), description: $('#developer-chapter-description').value.trim(), color: $('#developer-chapter-color').value, icon: $('#developer-chapter-icon').value, portal_style: $('#developer-chapter-style').value, portal_scale: Number($('#developer-chapter-scale').value), order: Number($('#developer-chapter-order').value) };
    }
    function dirty() {
        if (!dialog.open || !config) return false;
        return JSON.stringify(identityValues()) !== originalIdentity
            || JSON.stringify(chapterValues()) !== originalChapter
            || labEditor.isDirty();
    }
    function updatePreview() {
        const values = identityValues();
        Object.entries({ name: 'name', tagline: 'tagline', intro_title: 'title', intro_highlight: 'highlight', intro_description: 'description' }).forEach(([field, suffix]) => {
            $(`#developer-preview-${suffix}`).textContent = values[field];
        });
        Object.entries(paletteFields).forEach(([key, suffix]) => {
            $('#developer-world-preview').style.setProperty(`--preview-${suffix}`, values[key]);
        });
        $('#developer-world-preview').classList.toggle('has-particles', values.atlas_particles);
    }
    function updateChapterPreview() {
        const values = chapterValues();
        const preview = $('#developer-portal-preview');
        preview.style.setProperty('--portal-color', values.color);
        preview.style.setProperty('--portal-scale', values.portal_scale);
        preview.dataset.style = values.portal_style;
        $('#developer-preview-chapter-name').textContent = values.name || 'Bab baru';
        $('#developer-preview-chapter-style').textContent = `${portalStyles[values.portal_style] || portalStyles.book} · ${Math.round(values.portal_scale * 100)}%`;
        $('#developer-preview-chapter-icon').innerHTML = `<i data-lucide="${iconsAllowed.has(values.icon) ? values.icon : 'book-open'}"></i>`;
        icons();
    }
    function fillIdentity() {
        Object.entries(identityFields).forEach(([key, suffix]) => { $(`#developer-${suffix}`).value = config.settings[key] || ''; });
        Object.entries(paletteFields).forEach(([key, suffix]) => { $(`#developer-atlas-${suffix}`).value = config.settings[key] || paletteDefaults[key]; });
        $('#developer-atlas-particles').checked = config.settings.atlas_particles !== false;
        originalIdentity = JSON.stringify(identityValues());
        error('#developer-identity-error');
        updatePreview();
    }
    function selectedChapter() { return config?.categories.find(chapter => chapter.id === selectedId); }
    function renderDelete() {
        const chapter = selectedChapter();
        $('#developer-delete-chapter').hidden = !chapter;
        $('#developer-delete-chapter').disabled = busy || !!chapter?.count;
        $('#developer-delete-chapter').title = chapter?.count ? 'Pindahkan catatan ke bab lain sebelum menghapus bab ini.' : '';
        $('#developer-chapter-note').textContent = chapter
            ? chapter.count ? `${chapter.count} catatan berada di bab ini. Untuk menghapus bab, pindahkan catatannya ke bab lain melalui editor catatan.` : 'Bab ini masih kosong dan dapat dihapus.'
            : 'Setelah bab dibuat, tambahkan catatan dari rak pengetahuan.';
    }
    function renderChapters() {
        if (!config) return;
        const query = $('#developer-chapter-search').value.trim().toLocaleLowerCase('id');
        const chapters = config.categories.filter(chapter => `${chapter.name} ${chapter.description}`.toLocaleLowerCase('id').includes(query));
        $('#developer-chapter-count').textContent = config.categories.length;
        $('#developer-chapter-list').innerHTML = chapters.length
            ? chapters.map(chapter => `<button class="developer-chapter-row ${chapter.id === selectedId ? 'is-active' : ''}" type="button" data-developer-chapter="${escape(chapter.id)}" ${chapter.id === selectedId ? 'aria-current="true"' : ''}><span class="developer-chapter-symbol" style="--chapter-color:${/^#[a-f\d]{6}$/i.test(chapter.color) ? chapter.color : '#5f7960'}"><i data-lucide="${iconsAllowed.has(chapter.icon) ? chapter.icon : 'book-open'}"></i></span><span><strong>${escape(chapter.name)}</strong><small>${chapter.count} catatan · urutan ${chapter.order}</small></span><i data-lucide="chevron-right"></i></button>`).join('')
            : `<p class="developer-list-empty">${query ? 'Belum ada bab yang cocok.' : 'Tambahkan bab pertama untuk memulai.'}</p>`;
        icons();
    }
    function fillChapter(id = null) {
        selectedId = id;
        const chapter = selectedChapter();
        if (!chapter) selectedId = null;
        chapterForm.reset();
        $('#developer-chapter-name').value = chapter?.name || '';
        $('#developer-chapter-description').value = chapter?.description || '';
        $('#developer-chapter-color').value = chapter?.color || '#5f7960';
        $('#developer-chapter-icon').value = chapter?.icon || 'book-open';
        $('#developer-chapter-style').value = chapter?.portal_style || 'book';
        const scale = chapter?.portal_scale ?? 1;
        // Keep exact API values if another editor used an intermediate scale.
        const scaleSelect = $('#developer-chapter-scale');
        scaleSelect.querySelectorAll('[data-custom-scale]').forEach(option => option.remove());
        if (![...scaleSelect.options].some(option => Number(option.value) === Number(scale))) {
            const option = document.createElement('option');
            option.value = String(scale); option.textContent = `Kustom · ${Math.round(scale * 100)}%`; option.dataset.customScale = '';
            scaleSelect.add(option);
        }
        scaleSelect.value = String(scale);
        $('#developer-chapter-order').value = chapter?.order ?? Math.max(-1, ...config.categories.map(item => Number(item.order))) + 1;
        $('#developer-chapter-kicker').textContent = chapter ? 'PERBARUI BAB' : 'BAB BARU';
        $('#developer-chapter-heading').textContent = chapter ? chapter.name : 'Tempat untuk rasa ingin tahu.';
        $('#developer-chapter-save span').textContent = chapter ? 'Simpan bab' : 'Tambah bab';
        originalChapter = JSON.stringify(chapterValues());
        error('#developer-chapter-error');
        renderDelete();
        renderChapters();
        updateChapterPreview();
    }
    function resetForms() {
        if (!config) return;
        fillIdentity();
        fillChapter(selectedId);
        labEditor.reset();
    }
    function guard(action) {
        if (busy) return;
        if (!dirty()) return action();
        pending = action;
        openDialog('#developer-discard-dialog');
    }
    function selectTab(tab) {
        activeTab = ['identity', 'chapters', 'labs'].includes(tab) ? tab : 'identity';
        tab = activeTab;
        $$('[data-developer-tab]').forEach(button => {
            const active = button.dataset.developerTab === tab;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-selected', String(active));
            button.tabIndex = active ? 0 : -1;
        });
        $('#developer-identity-panel').hidden = tab !== 'identity';
        $('#developer-chapters-panel').hidden = tab !== 'chapters';
        $('#developer-labs-panel').hidden = tab !== 'labs';
    }
    function setBusy(value) {
        busy = value;
        dialog.querySelectorAll('input, textarea, select, button').forEach(control => { control.disabled = value; });
        if (!value) { renderDelete(); labEditor.renderControls(); }
        dialog.setAttribute('aria-busy', String(value));
    }
    async function loadConfig(preferred = selectedId) {
        const version = ++requestVersion;
        const result = await request('/developer/config');
        if (version !== requestVersion) return;
        config = result;
        fillIdentity();
        fillChapter(preferred);
        await labEditor.load();
    }
    function handleAuthError(exception, retry = null) {
        if (exception.status !== 401) return;
        state.developer = false;
        onAuthChange();
        requireDeveloper(retry || (() => toast('Akses developer aktif kembali. Perubahanmu tetap tersedia; tekan Simpan untuk melanjutkan.')));
    }
    async function show(tab = 'identity') {
        if (busy) return;
        selectTab(tab);
        error('#developer-load-error');
        $('#developer-loading').hidden = false;
        $('#developer-content').hidden = true;
        openDialog('#developer-dialog');
        setBusy(true);
        try {
            await loadConfig();
            $('#developer-content').hidden = false;
        } catch (exception) {
            error('#developer-load-error', exception.message);
            handleAuthError(exception, () => show(tab));
        } finally {
            $('#developer-loading').hidden = true;
            setBusy(false);
        }
    }
    function open(tab = 'identity') {
        requireDeveloper(() => guard(() => show(tab)));
    }
    function renderControls() {
        $$('[data-developer-open]').forEach(button => {
            const label = button.querySelector('[data-developer-label]');
            if (label) label.textContent = state.developer ? 'Kelola situs' : 'Mode developer';
            button.classList.toggle('is-developer', !!state.developer);
        });
    }
    identityForm.addEventListener('input', updatePreview);
    chapterForm.addEventListener('input', updateChapterPreview);
    chapterForm.addEventListener('change', updateChapterPreview);
    identityForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !config || !identityForm.reportValidity()) return;
        const values = { ...identityValues(), revision: config.settings.revision };
        setBusy(true); error('#developer-identity-error');
        try {
            const response = await request('/developer/settings', values, null, 'PUT');
            onLibraryChange(response.data);
            config.settings = response.settings;
            fillIdentity();
            toast('Identitas situs diperbarui untuk semua pembaca.');
        } catch (exception) { error('#developer-identity-error', exception.message); handleAuthError(exception); }
        finally { setBusy(false); }
    });
    chapterForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (busy || !config || !chapterForm.reportValidity()) return;
        const chapter = selectedChapter();
        const values = { ...chapterValues(), ...(chapter ? { revision: chapter.revision } : {}) };
        setBusy(true); error('#developer-chapter-error');
        try {
            const response = await request(chapter ? `/developer/categories/${encodeURIComponent(chapter.id)}` : '/developer/categories', values, null, chapter ? 'PUT' : 'POST');
            const previous = new Map(config.categories.map(item => [item.id, item]));
            config.categories = response.data.categories.map(item => ({ ...previous.get(item.id), ...item, ...(item.id === response.category.id ? response.category : {}) }));
            onLibraryChange(response.data);
            fillChapter(response.category.id);
            toast(chapter ? 'Bab pengetahuan diperbarui.' : 'Bab baru siap diisi dengan catatan.');
        } catch (exception) { error('#developer-chapter-error', exception.message); handleAuthError(exception); }
        finally { setBusy(false); }
    });
    $('#developer-delete-chapter').addEventListener('click', () => guard(() => {
        const chapter = selectedChapter();
        if (!chapter || chapter.count) return;
        $('#developer-delete-description').textContent = `“${chapter.name}” akan dihapus dari atlas dan rak pengetahuan.`;
        error('#developer-delete-error');
        openDialog('#developer-delete-dialog');
    }));
    $('#developer-delete-confirm').addEventListener('click', async () => {
        const chapter = selectedChapter();
        if (!chapter || busy) return;
        setBusy(true); $('#developer-delete-confirm').disabled = true;
        try {
            const response = await request(`/developer/categories/${encodeURIComponent(chapter.id)}`, { revision: chapter.revision }, null, 'DELETE');
            $('#developer-delete-dialog').close();
            const previous = new Map(config.categories.map(item => [item.id, item]));
            config.categories = response.data.categories.map(item => ({ ...previous.get(item.id), ...item }));
            onLibraryChange(response.data);
            fillChapter(null);
            toast('Bab kosong dihapus dari atlas.');
        } catch (exception) { error('#developer-delete-error', exception.message); handleAuthError(exception); }
        finally { setBusy(false); $('#developer-delete-confirm').disabled = false; }
    });
    $('#developer-add-chapter').addEventListener('click', () => guard(() => { fillChapter(); $('#developer-chapter-name').focus(); }));
    $('#developer-chapter-search').addEventListener('input', renderChapters);
    $('#developer-chapter-list').addEventListener('click', event => {
        const target = event.target.closest('[data-developer-chapter]');
        if (target && target.dataset.developerChapter !== selectedId) guard(() => fillChapter(target.dataset.developerChapter));
    });
    $$('[data-developer-tab]').forEach(button => button.addEventListener('click', () => {
        if (button.dataset.developerTab !== activeTab) guard(() => selectTab(button.dataset.developerTab));
    }));
    $('.developer-tabs').addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const tabs = $$('[data-developer-tab]').map(button => button.dataset.developerTab);
        const index = tabs.indexOf(activeTab);
        const tab = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs.at(-1) : tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        guard(() => { selectTab(tab); $(`#developer-tab-${tab}`).focus(); });
    });
    async function logout() {
        setBusy(true);
        try {
            await request('/developer/logout', {});
            state.developer = false; labEditor.clear(); onAuthChange(); onLibraryChange(null); renderControls();
            dialog.close(); toast('Kamu sudah keluar dari mode developer.');
        } catch (exception) { error('#developer-load-error', exception.message); }
        finally { setBusy(false); }
    }
    $('#developer-logout').addEventListener('click', () => guard(logout));
    document.addEventListener('click', event => {
        if (event.target.closest('[data-developer-open], #editor-login-button')) open();
    });
    document.addEventListener('atlas:manage-chapters', () => open('chapters'));
    document.addEventListener('atlas:manage-labs', () => open('labs'));
    document.addEventListener('atlas:developer-auth', renderControls);
    function guardClose(event) {
        if (busy || dirty()) {
            event.preventDefault(); event.stopImmediatePropagation();
            if (!busy) guard(() => dialog.close());
        }
    }
    dialog.addEventListener('cancel', guardClose);
    document.addEventListener('click', event => {
        if (event.target.closest('[data-close="developer-dialog"]')) return guardClose(event);
        if (event.target === dialog) {
            const rect = dialog.getBoundingClientRect();
            if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) guardClose(event);
        }
    }, true);
    $('#developer-discard-confirm').addEventListener('click', () => {
        $('#developer-discard-dialog').close();
        resetForms();
        const action = pending; pending = null; action?.();
    });
    $('#developer-discard-dialog').addEventListener('close', () => {
        if (!$('#developer-discard-dialog').open) pending = null;
    });
    window.addEventListener('beforeunload', event => { if (dirty()) { event.preventDefault(); event.returnValue = ''; } });
    renderControls();
    return { open, renderControls, refresh: loadConfig };
}
