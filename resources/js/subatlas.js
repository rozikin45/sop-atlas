/** A chapter map shares the reader and developer data with the main atlas. */
export function initializeSubatlas({ state, icons, escape, libraryUrl }) {
    const root = document.querySelector("#subatlas");
    if (!root) return null;
    const $ = selector => root.querySelector(selector);
    const pageSize = 12;
    let page = 1;
    let query = "";
    let drawing;
    let resizeObserver;

    function drawConnections() {
        cancelAnimationFrame(drawing);
        drawing = requestAnimationFrame(() => {
            const terrain = $("#subatlas-materials");
            const svg = $("#subatlas-connections");
            const box = terrain.getBoundingClientRect();
            const beacon = $("#subatlas-monument").getBoundingClientRect();
            const x = beacon.left - box.left + beacon.width / 2;
            const y = beacon.top - box.top + beacon.height / 2;
            svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
            svg.innerHTML = [...root.querySelectorAll(".material-landmark")].map(node => {
                const end = node.getBoundingClientRect();
                const endX = end.left - box.left + end.width / 2;
                const endY = end.top - box.top + end.height / 2;
                const bend = Math.max(35, (endX - x) * .48);
                return `<path d="M ${x} ${y} C ${x + bend} ${y}, ${endX - bend} ${endY}, ${endX} ${endY}" />`;
            }).join("");
        });
    }

    function surfaceColors(hex) {
        const valid = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#fffefa";
        const channels = [1, 3, 5].map(index => Number.parseInt(valid.slice(index, index + 2), 16) / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
        const dark = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2] < .32;
        return { ink: dark ? "#f4f2e9" : "#242822", muted: dark ? "#c3c8bc" : "#64695f" };
    }

    function render() {
        const category = state.categories.find(item => item.id === state.activeChapter);
        if (!category) {
            $("#subatlas-title").textContent = "Bab telah dipindahkan";
            $("#subatlas-description").textContent = "Kembali ke atlas utama untuk menemukan bab lainnya.";
            $("#subatlas-nodes").innerHTML = `<div class="subatlas-empty"><span>✦</span><h2>Masih banyak ruang untuk dijelajahi.</h2><p>Bab ini sudah dihapus. Temukan bab lain melalui atlas utama.</p><a class="button secondary" href="${escape(root.querySelector('.subatlas-back').getAttribute('href'))}">Kembali ke atlas<i data-lucide="arrow-right"></i></a></div>`;
            $("#subatlas-connections").innerHTML = "";
            $("#subatlas-beacon").hidden = true;
            $("#subatlas-pagination").hidden = true;
            $("#subatlas-total").textContent = "0";
            $("#subatlas-results").textContent = "Bab ini tidak tersedia lagi.";
            $("#subatlas-query").disabled = true;
            $("#subatlas-shelf").href = libraryUrl();
            $("#subatlas-shelf").innerHTML = 'Semua materi<i data-lucide="arrow-up-right"></i>';
            $("#subatlas-coordinate").textContent = "SUB-ATLAS · BAB TIDAK TERSEDIA";
            $("#editor-create-button").hidden = true;
            $("#developer-settings-button").hidden = true;
            $("#subatlas-materials").classList.add("is-empty");
            icons();
            return;
        }
        const terrainColors = surfaceColors(state.settings?.atlas_background);
        const cardColors = surfaceColors(state.settings?.atlas_paper);
        root.style.setProperty("--terrain-ink", terrainColors.ink);
        root.style.setProperty("--terrain-muted", terrainColors.muted);
        root.style.setProperty("--card-ink", cardColors.ink);
        root.style.setProperty("--card-muted", cardColors.muted);
        $("#subatlas-query").disabled = false;
        const chapterIndex = state.categories.findIndex(item => item.id === category.id) + 1;
        const lessons = state.lessons.filter(item => item.category_id === category.id);
        const matching = lessons.filter(item => `${item.title} ${item.summary} ${item.tags.join(" ")}`.toLocaleLowerCase("id").includes(query.toLocaleLowerCase("id")));
        const pages = Math.max(1, Math.ceil(matching.length / pageSize));
        page = Math.max(1, Math.min(page, pages));
        const start = (page - 1) * pageSize;
        const visible = matching.slice(start, start + pageSize);
        const styles = ["book", "tower", "crystal", "archive"];
        root.dataset.portalStyle = styles.includes(category.portal_style) ? category.portal_style : "book";
        root.style.setProperty("--chapter-color", /^#[0-9a-f]{6}$/i.test(category.color) ? category.color : "#5f7960");
        root.style.setProperty("--portal-scale", Math.max(.8, Math.min(1.2, Number(category.portal_scale) || 1)));
        $("#subatlas-title").textContent = category.name;
        $("#subatlas-description").textContent = category.description;
        $("#subatlas-total").textContent = lessons.length;
        $("#subatlas-coordinate").textContent = `SUB-ATLAS · BAB ${String(chapterIndex).padStart(2, "0")}`;
        $("#subatlas-shelf").href = libraryUrl({ category: category.id });
        $("#subatlas-beacon").hidden = !visible.length;
        $("#subatlas-beacon-name").textContent = category.name;
        $("#subatlas-monument").innerHTML = `<i data-lucide="${escape(category.icon)}"></i>`;
        $("#subatlas-results").textContent = query ? `${matching.length} dari ${lessons.length} materi` : `${lessons.length} materi · pilih titik untuk membaca`;
        $("#subatlas-nodes").innerHTML = visible.length ? visible.map((lesson, index) => {
            const number = lessons.indexOf(lesson) + 1;
            return `<article class="material-island" style="--node-order:${index}"><button type="button" class="material-landmark" data-lesson="${escape(lesson.id)}" aria-label="Baca ${escape(lesson.title)}"><i data-lucide="${escape(category.icon)}" aria-hidden="true"></i><span aria-hidden="true">${String(number).padStart(2, "0")}</span></button><div class="material-label"><span class="material-kind">${lesson.draft ? "CATATAN AWAL" : "MATERI"} ${String(number).padStart(2, "0")}</span><h2><button class="material-open" data-lesson="${escape(lesson.id)}">${escape(lesson.title)}<i data-lucide="arrow-up-right"></i></button></h2><p>${escape(lesson.summary)}</p><div class="material-meta"><span><i data-lucide="clock-3"></i>${Number(lesson.duration) || 1} menit</span>${state.developer ? `<button class="material-edit" data-edit-lesson="${escape(lesson.id)}" aria-label="Edit ${escape(lesson.title)}"><i data-lucide="square-pen"></i>Edit</button>` : ""}</div></div></article>`;
        }).join("") : `<div class="subatlas-empty"><span>✦</span><h2>${query ? "Belum ada titik yang cocok." : "Ruang untuk pengetahuan baru."}</h2><p>${query ? "Coba judul atau topik lainnya di bab ini." : "Materi pertama bab ini akan muncul sebagai titik di peta."}</p>${query ? '<button class="button secondary" data-subatlas-clear>Hapus pencarian<i data-lucide="x"></i></button>' : ""}</div>`;
        $("#subatlas-pagination").hidden = matching.length <= pageSize;
        $("#subatlas-previous").disabled = page <= 1;
        $("#subatlas-next").disabled = page >= pages;
        $("#subatlas-page-label").textContent = `Area ${String(page).padStart(2, "0")} / ${String(pages).padStart(2, "0")}`;
        $("#subatlas-materials").classList.toggle("is-empty", !visible.length);
        icons();
        drawConnections();
    }

    $("#subatlas-query").addEventListener("input", event => {
        query = event.target.value.trim();
        page = 1;
        render();
    });
    root.addEventListener("click", event => {
        if (!event.target.closest("[data-subatlas-clear]")) return;
        query = "";
        page = 1;
        $("#subatlas-query").value = "";
        render();
        $("#subatlas-query").focus();
    });
    function changePage(delta) {
        page += delta;
        render();
        $("#subatlas-materials").focus({ preventScroll: true });
        $("#subatlas-materials").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    }
    $("#subatlas-previous").addEventListener("click", () => changePage(-1));
    $("#subatlas-next").addEventListener("click", () => changePage(1));
    if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(drawConnections);
        resizeObserver.observe($("#subatlas-materials"));
    } else window.addEventListener("resize", drawConnections);
    document.fonts?.ready.then(drawConnections);
    return { render };
}
