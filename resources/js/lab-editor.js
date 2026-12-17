import '../css/lab-editor.css';

/** Form authoring for declarative terminal scenarios; no script input is accepted. */
export function initializeLabEditor({ state, request, escape, icons, toast, openDialog, guard, setBusy, isBusy, handleAuthError, onLabsChange }) {
    const $ = selector => document.querySelector(selector);
    const form = $('#lab-editor-form');
    const previewDialog = $('#lab-editor-preview-dialog');
    const scalarFields = ['title', 'summary', 'category_id', 'lesson_id', 'difficulty', 'duration', 'initial_message', 'success_message', 'published'];
    let labs = [], selectedId = null, draft = null, original = '', previewRoot = null, loadVersion = 0;
    const copy = value => JSON.parse(JSON.stringify(value));
    const slug = value => { const text = String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return (text && !/^[a-z]/.test(text) ? `kode-${text}` : text).slice(0, 50).replace(/-$/, ''); };
    const field = name => form.elements.namedItem(name);
    const selected = () => labs.find(lab => lab.id === selectedId);
    const showError = (message = '', selector = '#lab-editor-error') => { const element = $(selector); element.textContent = message; element.hidden = !message; if (message && selector === '#lab-editor-error') element.focus(); };
    const nextId = (collection, prefix) => { let suffix = 1; while (draft[collection].some(item => item.id === `${prefix}-${suffix}`)) suffix++; return `${prefix}-${suffix}`; };
    const blankGoal = () => ({ id: nextId('goals', 'misi'), title: '', description: '', hint: '', command: '', _autoId: true });
    const blankRule = () => ({ inputs: [], output: '', kind: 'info', when: [], effects: [], completes: [], invalidates: [] });

    function values() {
        if (!draft) return null;
        const scalars = Object.fromEntries(scalarFields.map(name => [name, name === 'published' ? field(name).checked : name === 'duration' ? Number(field(name).value) : field(name).value.trim()]));
        scalars.lesson_id ||= null;
        return {
            ...scalars,
            conditions: draft.conditions.map(({ id, label, initial }) => ({ id, label, initial })),
            goals: draft.goals.map(({ id, title, description, hint, command }) => ({ id, title, description, hint, command })),
            commands: draft.commands.map(({ inputs, output, kind, when, effects, completes, invalidates }) => ({ inputs, output, kind, when, effects, completes, invalidates })),
            success_when: copy(draft.success_when),
        };
    }
    function isDirty() { return !!draft && JSON.stringify(values()) !== original; }
    function option(value, label, current) { return `<option value="${escape(value)}" ${value === current ? 'selected' : ''}>${escape(label)}</option>`; }
    function refreshAssociations() {
        const category = field('category_id').value || draft?.category_id || '';
        const lesson = field('lesson_id').value || draft?.lesson_id || '';
        field('category_id').innerHTML = '<option value="">Pilih bab…</option>' + state.categories.map(item => option(item.id, item.name, category)).join('');
        if (category && !state.categories.some(item => item.id === category)) field('category_id').insertAdjacentHTML('beforeend', option(category, 'Bab telah dihapus — pilih bab lain', category));
        field('lesson_id').innerHTML = '<option value="">Tanpa materi terkait</option>' + state.lessons.map(item => option(item.id, item.title, lesson)).join('');
        if (lesson && !state.lessons.some(item => item.id === lesson)) field('lesson_id').insertAdjacentHTML('beforeend', option(lesson, 'Materi telah dihapus — pilih materi lain', lesson));
    }
    function renderList() {
        const query = $('#lab-editor-search').value.trim().toLocaleLowerCase('id');
        const matches = labs.filter(lab => `${lab.title} ${lab.summary}`.toLocaleLowerCase('id').includes(query));
        $('#developer-lab-count').textContent = labs.length;
        $('#lab-editor-list').innerHTML = matches.length ? matches.map(lab => `<button class="developer-chapter-row ${lab.id === selectedId ? 'is-active' : ''}" type="button" data-lab-select="${escape(lab.id)}" ${lab.id === selectedId ? 'aria-current="true"' : ''}><span class="developer-chapter-symbol" style="--chapter-color:var(--accent)"><i data-lucide="flask-conical"></i></span><span><strong>${escape(lab.title)}</strong><small>${lab.published ? 'Terbit' : 'Draf'} · ${escape(lab.duration)} menit</small></span><i data-lucide="chevron-right"></i></button>`).join('') : `<p class="developer-list-empty">${query ? 'Belum ada lab yang cocok.' : 'Tambahkan lab pertama untuk memulai.'}</p>`;
        icons();
    }
    function rowHeader(collection, index, label) {
        return `<div class="lab-editor-row-header"><strong>${label} ${index + 1}</strong><span class="lab-editor-row-actions">${collection !== 'conditions' ? `<button class="icon-button" type="button" data-lab-move="${collection}" data-index="${index}" data-direction="-1" aria-label="Pindahkan ${label.toLowerCase()} ${index + 1} ke atas" ${index === 0 ? 'disabled' : ''}>↑</button><button class="icon-button" type="button" data-lab-move="${collection}" data-index="${index}" data-direction="1" aria-label="Pindahkan ${label.toLowerCase()} ${index + 1} ke bawah" ${index === draft[collection].length - 1 ? 'disabled' : ''}>↓</button>` : ''}<button class="icon-button" type="button" data-lab-remove="${collection}" data-index="${index}" aria-label="Hapus ${label.toLowerCase()} ${index + 1}" ${(collection === 'goals' || collection === 'commands') && draft[collection].length === 1 ? 'disabled' : ''}><i data-lucide="x"></i></button></span></div>`;
    }
    function input(collection, index, name, label, max, textarea = false, extra = '') {
        const value = draft[collection][index][name] ?? '';
        const attrs = `class="editor-input ${name === 'id' || name === 'command' || name === 'output' ? 'lab-editor-code' : ''}" data-lab-collection="${collection}" data-index="${index}" data-field="${name}" maxlength="${max}" ${extra}`;
        return `<label class="editor-label">${label}${textarea ? `<textarea ${attrs} rows="${name === 'output' ? 4 : 2}">${escape(value)}</textarea>` : `<input ${attrs} value="${escape(value)}">`}${name === 'id' ? '<small>Awali dengan huruf kecil, lalu gunakan huruf kecil, angka, dan tanda hubung. Kode ini menghubungkan aturan perintah.</small>' : ''}</label>`;
    }
    function conditionChoices(rows, group, index = -1) {
        if (!draft.conditions.length) return '<p class="lab-editor-help">Belum ada kondisi. Tambahkan pada bagian 2 bila aturan membutuhkan kondisi.</p>';
        return draft.conditions.map(condition => {
            const current = rows.find(row => row.condition_id === condition.id);
            return `<label class="lab-editor-condition-choice"><span>${escape(condition.label || condition.id)}</span><select class="editor-input" data-lab-condition="${group}" data-index="${index}" data-condition-id="${escape(condition.id)}"><option value="" ${current ? '' : 'selected'}>${group === 'effects' ? 'Tetap' : 'Abaikan'}</option><option value="true" ${current?.value === true ? 'selected' : ''}>Aktif</option><option value="false" ${current?.value === false ? 'selected' : ''}>Nonaktif</option></select></label>`;
        }).join('');
    }
    function goalChoices(ids, group, index) {
        return draft.goals.map(goal => `<label class="developer-checkbox"><input type="checkbox" data-lab-goal="${group}" data-index="${index}" value="${escape(goal.id)}" ${ids.includes(goal.id) ? 'checked' : ''}><span>${escape(goal.title || goal.id)}</span></label>`).join('');
    }
    function renderReferences() {
        form.querySelectorAll('[data-lab-rule-reference]').forEach(element => {
            const index = Number(element.dataset.index), group = element.dataset.labRuleReference;
            const rule = draft.commands[index];
            element.innerHTML = ['when', 'effects'].includes(group) ? conditionChoices(rule[group], group, index) : goalChoices(rule[group], group, index);
        });
        $('#lab-editor-success').innerHTML = `<div class="lab-editor-choices">${conditionChoices(draft.success_when, 'success_when')}</div>`;
    }
    function renderRows() {
        $('#lab-editor-conditions').innerHTML = draft.conditions.map((condition, index) => `<div class="lab-editor-row">${rowHeader('conditions', index, 'Kondisi')}${input('conditions', index, 'label', 'Nama kondisi', 100, false, 'required')}${input('conditions', index, 'id', 'Kode kondisi', 50, false, 'required pattern="[a-z][a-z0-9]*(-[a-z0-9]+)*"')}<label class="developer-checkbox"><input type="checkbox" data-lab-collection="conditions" data-index="${index}" data-field="initial" ${condition.initial ? 'checked' : ''}><span>Aktif sejak awal latihan</span></label></div>`).join('');
        $('#lab-editor-goals').innerHTML = draft.goals.map((goal, index) => `<div class="lab-editor-row">${rowHeader('goals', index, 'Misi')}${input('goals', index, 'title', 'Judul misi', 120, false, 'required')}${input('goals', index, 'id', 'Kode misi', 50, false, 'required pattern="[a-z][a-z0-9]*(-[a-z0-9]+)*"')}${input('goals', index, 'description', 'Penjelasan misi (opsional)', 300, true)}${input('goals', index, 'hint', 'Petunjuk', 500, true)}${input('goals', index, 'command', 'Perintah contoh untuk petunjuk', 180)}</div>`).join('');
        $('#lab-editor-commands').innerHTML = draft.commands.map((rule, index) => `<div class="lab-editor-row">${rowHeader('commands', index, 'Aturan')}<label class="editor-label">Perintah yang diterima<textarea class="editor-input lab-editor-code" data-lab-collection="commands" data-index="${index}" data-field="inputs" rows="3" required placeholder="Satu perintah per baris; sudo opsional">${escape(rule.inputs.join('\n'))}</textarea><small>Satu perintah per baris, maksimal 20 alias. Contoh: systemctl start nginx.</small></label>${input('commands', index, 'output', 'Respons terminal (boleh kosong)', 5000, true)}<label class="editor-label">Jenis respons<select class="editor-input" data-lab-collection="commands" data-index="${index}" data-field="kind">${option('info', 'Informasi', rule.kind)}${option('success', 'Berhasil', rule.kind)}${option('error', 'Gagal', rule.kind)}</select></label><fieldset class="lab-editor-choices"><legend>Jalankan hanya saat</legend><div data-lab-rule-reference="when" data-index="${index}"></div></fieldset><fieldset class="lab-editor-choices"><legend>Ubah kondisi menjadi</legend><div data-lab-rule-reference="effects" data-index="${index}"></div></fieldset><fieldset class="lab-editor-choices"><legend>Tandai misi selesai</legend><div data-lab-rule-reference="completes" data-index="${index}"></div></fieldset><fieldset class="lab-editor-choices"><legend>Batalkan hasil misi sebelumnya</legend><div data-lab-rule-reference="invalidates" data-index="${index}"></div></fieldset></div>`).join('');
        renderReferences(); renderControls(); icons();
    }
    function renderControls() {
        const busy = isBusy();
        $('#lab-editor-delete').hidden = !selected(); $('#lab-editor-copy').hidden = !selected();
        if (!draft) return;
        form.querySelectorAll('[data-lab-collection], [data-lab-condition], [data-lab-goal]').forEach(control => { control.disabled = busy; });
        form.querySelectorAll('[data-lab-add]').forEach(control => { const collection = control.dataset.labAdd; control.disabled = busy || !!draft && draft[collection].length >= (collection === 'commands' ? 100 : 20); });
        form.querySelectorAll('[data-lab-remove]').forEach(control => { control.disabled = busy || ['goals', 'commands'].includes(control.dataset.labRemove) && draft[control.dataset.labRemove].length === 1; });
        form.querySelectorAll('[data-lab-move]').forEach(control => { const next = Number(control.dataset.index) + Number(control.dataset.direction); control.disabled = busy || next < 0 || next >= draft[control.dataset.labMove].length; });
    }
    function fill(id = null, template = null) {
        selectedId = id;
        const existing = selected();
        draft = copy(template || existing || { title: '', summary: '', category_id: state.categories[0]?.id || '', lesson_id: null, difficulty: 'pemula', duration: 5, published: false, initial_message: 'Selamat datang di terminal latihan. Ketik help untuk melihat perintah.', success_message: 'Berhasil! Semua misi latihan sudah terpenuhi.', conditions: [], goals: [], commands: [], success_when: [] });
        draft.conditions ||= []; draft.goals ||= []; draft.commands ||= []; draft.success_when ||= [];
        if (!draft.goals.length) draft.goals.push(blankGoal());
        if (!draft.commands.length) draft.commands.push(blankRule());
        form.reset();
        scalarFields.forEach(name => { if (name === 'published') field(name).checked = !!draft[name]; else if (!['category_id', 'lesson_id'].includes(name)) field(name).value = draft[name] ?? ''; });
        field('category_id').innerHTML = ''; field('lesson_id').innerHTML = ''; refreshAssociations();
        $('#lab-editor-kicker').textContent = existing ? 'PERBARUI LAB' : template ? 'SALINAN LAB · BELUM DISIMPAN' : 'LAB BARU';
        $('#lab-editor-heading').textContent = existing?.title || (template ? `Salinan ${template.title}` : 'Rancang sebuah percobaan.');
        $('#lab-editor-url').textContent = existing ? `Alamat tetap: /labs/${existing.id}` : 'Alamat lab dibuat dari judul saat pertama kali disimpan.';
        $('#lab-editor-delete').hidden = !existing; $('#lab-editor-copy').hidden = !existing;
        showError(); renderRows(); renderList(); original = JSON.stringify(values());
        if (template) original = '';
    }
    function remapReferences(collection, previous, next) {
        if (previous === next) return;
        if (collection === 'conditions') {
            for (const rule of draft.commands) for (const group of ['when', 'effects']) rule[group] = rule[group].map(row => ({ ...row, condition_id: row.condition_id === previous ? next : row.condition_id }));
            draft.success_when = draft.success_when.map(row => ({ ...row, condition_id: row.condition_id === previous ? next : row.condition_id }));
        } else if (collection === 'goals') for (const rule of draft.commands) for (const group of ['completes', 'invalidates']) rule[group] = rule[group].map(id => id === previous ? next : id);
    }
    form.addEventListener('input', event => {
        const control = event.target, collection = control.dataset.labCollection;
        if (!collection || !draft) return;
        const index = Number(control.dataset.index), name = control.dataset.field, row = draft[collection][index];
        if (!row) return;
        const previousId = row.id;
        row[name] = name === 'initial' ? control.checked : name === 'inputs' ? control.value.split('\n').map(value => value.trim()).filter(Boolean) : control.value;
        if (name === 'id') { row._autoId = false; remapReferences(collection, previousId, row.id); }
        if ((name === 'title' || name === 'label') && row._autoId) {
            const id = slug(control.value);
            if (id && !draft[collection].some((item, rowIndex) => rowIndex !== index && item.id === id)) {
                row.id = id; remapReferences(collection, previousId, id);
                form.querySelector(`[data-lab-collection="${collection}"][data-index="${index}"][data-field="id"]`).value = id;
            }
        }
    });
    form.addEventListener('change', event => {
        const control = event.target;
        if (control.dataset.labCollection && ['id', 'title', 'label'].includes(control.dataset.field)) renderReferences();
        if (control.dataset.labCondition) {
            const group = control.dataset.labCondition, id = control.dataset.conditionId;
            const holder = group === 'success_when' ? draft : draft.commands[Number(control.dataset.index)];
            holder[group] = holder[group].filter(row => row.condition_id !== id);
            if (control.value !== '') holder[group].push({ condition_id: id, value: control.value === 'true' });
        }
        if (control.dataset.labGoal) {
            const group = control.dataset.labGoal, rule = draft.commands[Number(control.dataset.index)];
            rule[group] = rule[group].filter(id => id !== control.value);
            if (control.checked) rule[group].push(control.value);
        }
    });
    form.addEventListener('click', event => {
        const add = event.target.closest('[data-lab-add]'), remove = event.target.closest('[data-lab-remove]'), move = event.target.closest('[data-lab-move]');
        if (!draft || isBusy()) return;
        if (add) {
            const collection = add.dataset.labAdd, limit = collection === 'commands' ? 100 : 20;
            if (draft[collection].length >= limit) return showError(`Maksimal ${limit} ${collection === 'commands' ? 'aturan perintah' : collection === 'goals' ? 'misi' : 'kondisi'} per lab.`);
            draft[collection].push(collection === 'goals' ? blankGoal() : collection === 'commands' ? blankRule() : { id: nextId('conditions', 'kondisi'), label: '', initial: false, _autoId: true });
            renderRows();
            $(`#lab-editor-${collection}`).lastElementChild?.querySelector('input,textarea')?.focus();
        }
        if (remove) {
            const collection = remove.dataset.labRemove, index = Number(remove.dataset.index), removed = draft[collection][index];
            if (['commands', 'goals'].includes(collection) && draft[collection].length <= 1) return;
            draft[collection].splice(index, 1);
            if (collection === 'conditions') {
                for (const rule of draft.commands) for (const group of ['when', 'effects']) rule[group] = rule[group].filter(row => row.condition_id !== removed.id);
                draft.success_when = draft.success_when.filter(row => row.condition_id !== removed.id);
            } else if (collection === 'goals') for (const rule of draft.commands) for (const group of ['completes', 'invalidates']) rule[group] = rule[group].filter(id => id !== removed.id);
            renderRows();
        }
        if (move) {
            const collection = move.dataset.labMove, index = Number(move.dataset.index), next = index + Number(move.dataset.direction);
            if (next < 0 || next >= draft[collection].length) return;
            [draft[collection][index], draft[collection][next]] = [draft[collection][next], draft[collection][index]];
            renderRows();
        }
    });
    function checkedValues() {
        showError();
        if (!form.reportValidity()) return null;
        const payload = values();
        if (payload.commands.some(rule => !rule.inputs.length || rule.inputs.length > 20 || rule.inputs.some(command => command.length > 180))) { showError('Setiap aturan memerlukan 1–20 perintah, masing-masing maksimal 180 karakter.'); return null; }
        return payload;
    }
    async function load(preferred = selectedId) {
        const version = ++loadVersion, response = await request('/developer/labs');
        if (version !== loadVersion) return;
        labs = response.labs;
        fill(labs.some(lab => lab.id === preferred) ? preferred : null);
    }
    function notify(publicLabs) { onLabsChange(publicLabs); }
    form.addEventListener('submit', async event => {
        event.preventDefault(); if (isBusy()) return;
        const payload = checkedValues(); if (!payload) return;
        const current = selected(); if (current) payload.revision = current.revision;
        setBusy(true);
        try {
            const response = await request(current ? `/developer/labs/${encodeURIComponent(current.id)}` : '/developer/labs', payload, null, current ? 'PUT' : 'POST');
            labs = [...labs.filter(lab => lab.id !== response.lab.id), response.lab];
            notify(response.labs); fill(response.lab.id);
            toast(response.lab.published ? 'Lab tersimpan dan terbit di katalog.' : 'Draf lab tersimpan.');
            try { await load(response.lab.id); }
            catch (exception) { showError(`Lab tersimpan, tetapi daftar belum dapat dimuat ulang. ${exception.message}`); handleAuthError(exception); }
        } catch (exception) { showError(exception.message); handleAuthError(exception); }
        finally { setBusy(false); }
    });
    $('#lab-editor-preview').addEventListener('click', async () => {
        if (isBusy()) return;
        const payload = checkedValues(); if (!payload) return;
        setBusy(true);
        try {
            const response = await request('/developer/labs/preview', payload);
            const { mountLab } = await import('./lab.tsx');
            const lesson = state.lessons.find(item => item.id === payload.lesson_id);
            previewRoot?.unmount();
            $('#lab-editor-preview-root').className = 'lab-preview-root';
            previewRoot = mountLab($('#lab-editor-preview-root'), { ...response.lab, id: selectedId || 'preview', lessonId: lesson?.id || null, lessonTitle: lesson?.title || null, lessonUrl: lesson ? `/lessons/${encodeURIComponent(lesson.id)}` : null, backUrl: '/labs' });
            openDialog('#lab-editor-preview-dialog');
        } catch (exception) { showError(exception.message); handleAuthError(exception); }
        finally { setBusy(false); }
    });
    previewDialog.addEventListener('close', () => { previewRoot?.unmount(); previewRoot = null; $('#lab-editor-preview-root').replaceChildren(); });
    $('#lab-editor-delete').addEventListener('click', () => guard(() => {
        const current = selected(); if (!current) return;
        $('#lab-editor-delete-description').textContent = `“${current.title}” akan dihapus dari katalog. Materi terkait tetap tersedia.`;
        showError('', '#lab-editor-delete-error'); openDialog('#lab-editor-delete-dialog');
    }));
    $('#lab-editor-delete-confirm').addEventListener('click', async () => {
        const current = selected(); if (!current || isBusy()) return;
        setBusy(true); $('#lab-editor-delete-confirm').disabled = true;
        try {
            const response = await request(`/developer/labs/${encodeURIComponent(current.id)}`, { revision: current.revision }, null, 'DELETE');
            labs = labs.filter(lab => lab.id !== current.id); notify(response.labs);
            $('#lab-editor-delete-dialog').close(); fill(); toast('Lab dihapus dari katalog.');
        } catch (exception) { showError(exception.message, '#lab-editor-delete-error'); handleAuthError(exception); }
        finally { setBusy(false); $('#lab-editor-delete-confirm').disabled = false; }
    });
    $('#lab-editor-copy').addEventListener('click', () => guard(() => { const current = selected(); if (current) fill(null, { ...current, title: `${current.title} — salinan`.slice(0, 160), published: false }); }));
    $('#lab-editor-add').addEventListener('click', () => guard(() => { fill(); field('title').focus(); }));
    $('#lab-editor-search').addEventListener('input', renderList);
    $('#lab-editor-list').addEventListener('click', event => { const button = event.target.closest('[data-lab-select]'); if (button && button.dataset.labSelect !== selectedId) guard(() => fill(button.dataset.labSelect)); });
    window.addEventListener('atlas:library-change', refreshAssociations);
    return {
        load, isDirty,
        reset() { if (draft) fill(selectedId); },
        renderControls,
        clear() { ++loadVersion; labs = []; selectedId = null; draft = null; original = ''; $('#lab-editor-list').replaceChildren(); $('#developer-lab-count').textContent = '0'; previewDialog.close(); },
    };
}
