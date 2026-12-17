/** Dashboard authoring. The server owns validation, authentication, and file writes. */
export function initializeEditor({
    state,
    request,
    icons,
    toast,
    openDialog,
    onLibraryChange,
}) {
    const $ = (selector) => document.querySelector(selector);
    const $$ = (selector) => [...document.querySelectorAll(selector)];
    const form = $("#lesson-editor-form");
    form.noValidate = true;
    let editing = null;
    let saving = false;
    let loading = false;
    let initial = "";
    let pendingAction = null;
    let previewRequest = null;
    let previewVersion = 0;

    function showError(selector, message = "") {
        $(selector).textContent = message;
        $(selector).hidden = !message;
    }

    function values() {
        return {
            title: $("#editor-title").value.trim(),
            category_id: $("#editor-category").value,
            summary: $("#editor-summary").value.trim(),
            duration: Number($("#editor-duration").value),
            difficulty: $("#editor-difficulty").value,
            tags: [
                ...new Set(
                    $("#editor-tags")
                        .value.split(",")
                        .map((tag) => tag.trim())
                        .filter(Boolean),
                ),
            ],
            content: $("#editor-content").value,
            order: Number($("#editor-order").value),
            draft: $("#editor-draft").checked,
        };
    }

    function dirty() {
        return (
            $("#editor-dialog").open &&
            !saving &&
            JSON.stringify(values()) !== initial
        );
    }

    function renderControls() {
        if ($("#editor-login-button")) $("#editor-login-button").hidden = !!state.developer;
        if ($("#editor-create-button")) $("#editor-create-button").hidden = !state.developer;
        if ($("#editor-logout-button")) $("#editor-logout-button").hidden = !state.developer;
        $("#reader-edit").hidden = !state.developer;
        if ($("#editor-status")) $("#editor-status").innerHTML = state.developer
            ? '<i data-lucide="notebook-pen"></i>Mode developer aktif · kelola pengetahuan bersama.'
            : '<i data-lucide="notebook-pen"></i>Ruang pengetahuan untuk semua pembaca.';
        if ($("#developer-settings-button")) $("#developer-settings-button").hidden = !state.developer;
        document.dispatchEvent(new Event("atlas:developer-auth"));
        icons();
    }

    function requireDeveloper(action) {
        if (state.developer) {
            action();
            return;
        }
        pendingAction = action;
        showError("#editor-login-error");
        $("#editor-password").value = "";
        openDialog("#editor-login-dialog");
        $("#editor-password").focus();
    }

    async function tab(mode) {
        const preview = mode === "preview";
        $("#editor-content-panel").hidden = preview;
        $("#editor-preview").hidden = !preview;
        $$(".editor-tabs button").forEach((button) => {
            const selected = button.dataset.editorTab === mode;
            button.classList.toggle("is-active", selected);
            button.setAttribute("aria-selected", selected);
            button.tabIndex = selected ? 0 : -1;
        });
        previewRequest?.abort();
        if (!preview) return;
        const version = ++previewVersion;
        $("#editor-preview").textContent = "Menyiapkan pratinjau…";
        previewRequest = new AbortController();
        try {
            const response = await request(
                "/developer/preview",
                { content: $("#editor-content").value },
                previewRequest.signal,
            );
            if (version !== previewVersion || $("#editor-preview").hidden)
                return;
            $("#editor-preview").innerHTML =
                response.html ||
                "<p>Catatanmu akan tampil di sini setelah kamu mulai menulis.</p>";
        } catch (error) {
            if (error.name !== "AbortError")
                $("#editor-preview").textContent = error.message;
        }
    }

    async function openEditor(id = null) {
        if (loading) return;
        if (!state.categories.length) {
            toast("Tambahkan bab terlebih dahulu sebelum membuat catatan.");
            document.dispatchEvent(new Event("atlas:manage-chapters"));
            return;
        }
        loading = true;
        if ($("#editor-create-button")) $("#editor-create-button").disabled = true;
        let entry = null;
        try {
            if (id)
                entry = await request(
                    `/developer/lessons/${encodeURIComponent(id)}`,
                );
            editing = entry;
            form.reset();
            $("#editor-category").replaceChildren(
                ...state.categories.map((category) => {
                    const option = document.createElement("option");
                    option.value = category.id;
                    option.textContent = category.name;
                    return option;
                }),
            );
            $("#editor-title").value = entry?.title || "";
            $("#editor-content").value = entry?.content || "";
            $("#editor-category").value =
                entry?.category_id || state.category || state.categories[0].id;
            $("#editor-summary").value = entry?.summary || "";
            $("#editor-duration").value = entry?.duration || 5;
            $("#editor-difficulty").value = entry?.difficulty || "pemula";
            $("#editor-tags").value = entry?.tags.join(", ") || "";
            $("#editor-order").value =
                entry?.order ??
                Math.max(-1, ...state.lessons.map((lesson) => lesson.order)) +
                    1;
            $("#editor-draft").checked = entry?.draft || false;
            $("#editor-dialog-title").textContent = entry
                ? "Perbarui catatanmu."
                : "Tambah catatan baru.";
            $("#editor-delete-button").hidden = !entry;
            showError("#editor-save-error");
            await tab("write");
            initial = JSON.stringify(values());
            openDialog("#editor-dialog");
            $(".editor-form-layout").scrollTop = 0;
            $("#editor-title").focus();
        } catch (error) {
            if (error.status === 401) {
                state.developer = false;
                renderControls();
                requireDeveloper(() => openEditor(id));
            } else toast(error.message);
        } finally {
            loading = false;
            if ($("#editor-create-button")) $("#editor-create-button").disabled = false;
        }
    }

    function setSaving(active) {
        saving = active;
        $("#editor-save-button").disabled = active;
        $("#editor-save-button").classList.toggle("is-saving", active);
        $("#editor-save-button span").textContent = active
            ? "Menyimpan…"
            : "Simpan catatan";
        $("#editor-delete-button").disabled = active;
        // Keep the exact payload and its preview stable while the write is in flight.
        form.querySelectorAll(
            "input, textarea, select, [data-editor-tab]",
        ).forEach((control) => {
            control.disabled = active;
        });
    }

    $("#editor-create-button")?.addEventListener("click", () =>
        requireDeveloper(() => openEditor()),
    );
    $("#reader-edit").addEventListener("click", () =>
        requireDeveloper(() => openEditor(state.currentLesson)),
    );
    document.addEventListener("click", (event) => {
        const edit = event.target.closest("[data-edit-lesson]");
        if (edit) requireDeveloper(() => openEditor(edit.dataset.editLesson));
    });
    $("#editor-login-form").addEventListener("submit", async (event) => {
        event.preventDefault();
        const button = $('#editor-login-form button[type="submit"]');
        button.disabled = true;
        showError("#editor-login-error");
        try {
            await request("/developer/login", {
                password: $("#editor-password").value,
            });
            $("#editor-password").value = "";
            state.developer = true;
            $("#editor-login-dialog").close();
            renderControls();
            onLibraryChange(null);
            const action = pendingAction;
            pendingAction = null;
            action?.();
            toast("Mode developer aktif.");
        } catch (error) {
            showError("#editor-login-error", error.message);
        } finally {
            button.disabled = false;
        }
    });
    $("#editor-logout-button")?.addEventListener("click", async () => {
        $("#editor-logout-button").disabled = true;
        try {
            await request("/developer/logout", {});
            state.developer = false;
            renderControls();
            onLibraryChange(null);
            toast("Kamu sudah keluar dari mode developer.");
        } catch (error) {
            toast(error.message);
        } finally {
            $("#editor-logout-button").disabled = false;
        }
    });
    $$(".editor-tabs button").forEach((button) =>
        button.addEventListener("click", () => tab(button.dataset.editorTab)),
    );
    $(".editor-tabs").addEventListener("keydown", (event) => {
        if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        const mode = $("#editor-preview").hidden ? "preview" : "write";
        tab(mode);
        $(`[data-editor-tab="${mode}"]`).focus();
    });
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (saving) return;
        showError("#editor-save-error");
        if (!form.checkValidity()) {
            await tab("write");
            form.reportValidity();
            return;
        }
        const data = values();
        if (data.tags.length > 10 || data.tags.some((tag) => tag.length > 40)) {
            showError(
                "#editor-save-error",
                "Gunakan maksimal 10 tag, masing-masing tidak lebih dari 40 karakter.",
            );
            return;
        }
        if (editing) data.revision = editing.revision;
        setSaving(true);
        try {
            const response = await request(
                editing
                    ? `/developer/lessons/${encodeURIComponent(editing.id)}`
                    : "/developer/lessons",
                data,
                null,
                editing ? "PUT" : "POST",
            );
            initial = JSON.stringify(values());
            $("#editor-dialog").close();
            $("#lesson-dialog").close();
            onLibraryChange(response.data, response.lesson.id);
            toast(
                editing
                    ? "Perubahan tersimpan. Catatan sudah diperbarui."
                    : "Catatan baru siap dibaca semua penjelajah.",
            );
            editing = null;
        } catch (error) {
            showError(
                "#editor-save-error",
                error.status === 409
                    ? `${error.message} Salin tulisanmu sebelum memuat ulang catatan.`
                    : error.message,
            );
            if (error.status === 401) {
                state.developer = false;
                renderControls();
                pendingAction = () => {
                    state.developer = true;
                    renderControls();
                };
                showError(
                    "#editor-login-error",
                    "Masuk lagi untuk menyimpan tulisanmu. Tulisanmu tetap tersedia selama halaman ini terbuka.",
                );
                openDialog("#editor-login-dialog");
            }
        } finally {
            setSaving(false);
        }
    });
    $("#editor-delete-button").addEventListener("click", () => {
        if (!editing || saving) return;
        $("#delete-description").textContent = `“${editing.title}”`;
        showError("#editor-delete-error");
        openDialog("#delete-dialog");
    });
    $("#delete-confirm").addEventListener("click", async () => {
        if (!editing || saving) return;
        $("#delete-confirm").disabled = true;
        saving = true;
        try {
            const result = await request(
                `/developer/lessons/${encodeURIComponent(editing.id)}`,
                { revision: editing.revision },
                null,
                "DELETE",
            );
            $("#delete-dialog").close();
            $("#editor-dialog").close();
            $("#lesson-dialog").close();
            onLibraryChange(result.data, null, result.deleted);
            toast("Catatan dihapus dari rak pengetahuan.");
            editing = null;
        } catch (error) {
            showError("#editor-delete-error", error.message);
        } finally {
            saving = false;
            $("#delete-confirm").disabled = false;
        }
    });

    function guardClose(event) {
        if (saving) {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        if (dirty()) {
            event.preventDefault();
            event.stopImmediatePropagation();
            openDialog("#editor-discard-dialog");
        }
    }
    $("#editor-dialog").addEventListener("cancel", guardClose);
    document.addEventListener(
        "click",
        (event) => {
            if (event.target.closest('[data-close="editor-dialog"]')) {
                guardClose(event);
                return;
            }
            if (event.target === $("#editor-dialog")) {
                const rect = $("#editor-dialog").getBoundingClientRect();
                if (
                    event.clientX < rect.left ||
                    event.clientX > rect.right ||
                    event.clientY < rect.top ||
                    event.clientY > rect.bottom
                )
                    guardClose(event);
            }
        },
        true,
    );
    $("#editor-discard-confirm").addEventListener("click", () => {
        $("#editor-discard-dialog").close();
        $("#editor-dialog").close();
    });
    window.addEventListener("beforeunload", (event) => {
        if (dirty()) {
            event.preventDefault();
            event.returnValue = "";
        }
    });
    $("#editor-dialog").addEventListener("close", () => {
        previewRequest?.abort();
    });
    renderControls();
    return { renderControls, requireDeveloper, openEditor };
}
