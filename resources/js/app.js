import { initializeEditor } from "./editor.js";
import { initializeLabCatalog } from "./lab-catalog.js";
import { initializeDeveloper } from "./developer.js";
import { initializeSubatlas } from "./subatlas.js";
import { initializeAtlasMap } from "./atlas-map.js";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";
import {
    createIcons,
    BookOpen,
    Compass,
    Library,
    WholeWord,
    Globe,
    Cpu,
    Shield,
    Terminal,
    Lightbulb,
    GraduationCap,
    Box,
    Server,
    Database,
    Network,
    Code,
    Wrench,
    ArrowUpRight,
    ArrowRight,
    ArrowLeft,
    ArrowDown,
    ChevronRight,
    Search,
    Menu,
    Sun,
    Moon,
    CircleHelp,
    Gamepad2,
    Orbit,
    Map as MapIcon,
    RotateCcw,
    MousePointer2,
    Mouse,
    Sparkles,
    ShieldCheck,
    X,
    Check,
    Clock3,
    Copy,
    CheckCheck,
    Layers,
    MoveRight,
    Plus,
    SquarePen,
    NotebookPen,
    LockKeyhole,
    LogIn,
    LogOut,
    Eye,
    Trash2,
    Info,
    Scan,
    Hand,
    ZoomIn,
    FlaskConical,
} from "lucide";

const iconSet = {
    BookOpen,
    Compass,
    Library,
    WholeWord,
    Globe,
    Cpu,
    Shield,
    Terminal,
    Lightbulb,
    GraduationCap,
    Box,
    Server,
    Database,
    Network,
    Code,
    Wrench,
    ArrowUpRight,
    ArrowRight,
    ArrowLeft,
    ArrowDown,
    ChevronRight,
    Search,
    Menu,
    Sun,
    Moon,
    CircleHelp,
    Gamepad2,
    Orbit,
    Map: MapIcon,
    RotateCcw,
    MousePointer2,
    Mouse,
    Sparkles,
    ShieldCheck,
    X,
    Check,
    Clock3,
    Copy,
    CheckCheck,
    Layers,
    MoveRight,
    Plus,
    SquarePen,
    NotebookPen,
    LockKeyhole,
    LogIn,
    LogOut,
    Eye,
    Trash2,
    Info,
    Scan,
    Hand,
    ZoomIn,
    FlaskConical,
};
const icons = () =>
    createIcons({ icons: iconSet, attrs: { "stroke-width": 1.7 } });
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const boot = JSON.parse($("#atlas-data").textContent);
const isLibraryPage = boot.page === "library";
const isSubatlasPage = boot.page === "subatlas";
const isLabPage = boot.page === "lab";
const isLabsPage = boot.page === "labs";
const isLabArea = isLabPage || isLabsPage;
const urls = { atlas: "/", library: "/library", ...boot.urls };
const state = {
    ...boot,
    category: boot.activeChapter || null,
    query: "",
    nav: isLabArea ? "lab" : isLibraryPage ? "library" : "explore",
    visibleLimit: 24,
    currentLesson: null,
};
const escape = (value) =>
    String(value).replace(
        /[&<>"']/g,
        (char) =>
            ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
            })[char],
    );
const categoryFor = (id) =>
    state.categories.find((category) => category.id === id);
let world;
let toastTimer;
let readerRequest;
let atlasPage = Math.max(1, Number.parseInt(new URLSearchParams(location.search).get("world"), 10) || 1);
const chaptersPerWorld = 6;
const readerCache = new window.Map();
const subatlas = initializeSubatlas({ state, icons, escape, libraryUrl });
const chapterMap = initializeAtlasMap({ icons, escape, urlFor: subatlasUrl });

function toast(message) {
    clearTimeout(toastTimer);
    $("#toast").textContent = message;
    $("#toast").hidden = false;
    toastTimer = setTimeout(() => {
        $("#toast").hidden = true;
    }, 4200);
}

async function request(url, data, signal, method = null) {
    const response = await fetch(url, {
        method: method || (data ? "POST" : "GET"),
        headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-CSRF-TOKEN": $('meta[name="csrf-token"]').content,
        },
        ...(data ? { body: JSON.stringify(data) } : {}),
        signal,
    });
    const result = await response.json().catch(() => ({}));
    if (result.csrf) $('meta[name="csrf-token"]').content = result.csrf;
    if (!response.ok) {
        const validation = Object.values(result.errors || {})
            .flat()
            .join(" ");
        const error = new Error(
            response.status === 419
                ? "Sesi berakhir. Muat ulang halaman untuk menyimpan perubahan."
                : validation ||
                  result.message ||
                  result.error ||
                  "Belum berhasil terhubung. Silakan coba lagi.",
        );
        error.status = response.status;
        throw error;
    }
    return result;
}

function libraryUrl(params = {}) {
    const url = new URL(urls.library, window.location.origin);
    Object.entries(params).forEach(([key, value]) => {
        if (value) url.searchParams.set(key, value);
    });
    return `${url.pathname}${url.search}`;
}

function subatlasUrl(id) {
    return (boot.subatlasUrl || "/subatlas/__category__").replace("__category__", encodeURIComponent(id));
}

function renderSettings() {
    const settings = state.settings;
    const set = (selector, value) => $$(selector).forEach(node => { node.textContent = value; });
    set("[data-site-name]", settings.name);
    set("[data-site-tagline]", settings.tagline);
    $$("[data-site-home]").forEach(node => node.setAttribute("aria-label", `${settings.name} beranda`));
    set("[data-intro-title]", settings.intro_title);
    set("[data-intro-highlight]", settings.intro_highlight);
    set("[data-intro-description]", settings.intro_description);
    document.title = `${isLabPage ? `${state.lab.title} — Lab interaktif` : isLabsPage ? "Lab interaktif" : isSubatlasPage ? `${categoryFor(state.activeChapter)?.name || "Bab"} — Sub-atlas` : isLibraryPage ? "Rak pengetahuan" : "Atlas penjelajahan"} — ${settings.name}`;
    $('meta[name="description"]').content = settings.intro_description;
    const palette = { atlas_background: "#e9e4d8", atlas_paper: "#fff4d9", atlas_cover: "#734b3b", atlas_accent: "#bd533d" };
    for (const [key, fallback] of Object.entries(palette)) {
        document.body.style.setProperty(`--${key.replaceAll("_", "-")}`, /^#[a-f\d]{6}$/i.test(settings[key] || "") ? settings[key] : fallback);
    }
    const background = document.body.style.getPropertyValue("--atlas-background");
    const channels = [1, 3, 5].map(index => Number.parseInt(background.slice(index, index + 2), 16) / 255)
        .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    // The 3D renderer brightens the scene; switch text before its dark surfaces lose contrast.
    document.body.dataset.atlasDarkBackground = String(0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2] < 0.12);
    world?.setSettings(settings);
}

function renderCategories() {
    const query = $("#category-search").value.trim().toLowerCase();
    const categories = state.categories.filter(category => `${category.name} ${category.description}`.toLowerCase().includes(query));
    $("#category-nav-count").textContent = state.categories.length;
    $("#category-nav").innerHTML = categories.length ? categories.map(category =>
        `<a href="${escape(isLibraryPage ? libraryUrl({ category: category.id }) : subatlasUrl(category.id))}" class="nav-item ${state.category === category.id ? "is-active" : ""}" data-category="${escape(category.id)}" ${state.category === category.id ? 'aria-current="page"' : ""} style="--accent:${category.color}"><span class="category-dot" style="background:${category.color}"></span><span>${escape(category.name)}</span><span class="nav-count">${category.count}</span></a>`
    ).join("") : '<p class="chapter-empty">Bab belum ditemukan.</p>';
    $("#library-nav-count").textContent = state.lessons.length;
    renderMap();
}

function renderMap() {
    chapterMap?.setCategories(state.categories);
}

function visibleWorldCategories() {
    return state.categories.slice((atlasPage - 1) * chaptersPerWorld, atlasPage * chaptersPerWorld).map((category, index) => ({...category, atlasIndex: (atlasPage - 1) * chaptersPerWorld + index + 1}));
}

function renderAtlasPagination(updateWorld = true) {
    if (!$("#atlas-page")) return;
    const pages = Math.max(1, Math.ceil(state.categories.length / chaptersPerWorld));
    atlasPage = Math.min(pages, Math.max(1, atlasPage));
    $("#atlas-page").innerHTML = Array.from({length: pages}, (_, index) => `<option value="${index + 1}">Dunia ${String(index + 1).padStart(2, "0")} · Bab ${index * chaptersPerWorld + 1}–${Math.min((index + 1) * chaptersPerWorld, state.categories.length)}</option>`).join("");
    $("#atlas-page").value = atlasPage;
    $("#atlas-previous").disabled = atlasPage <= 1;
    $("#atlas-next").disabled = atlasPage >= pages;
    $("#atlas-pagination").hidden = !state.categories.length;
    $("#atlas-page-caption").textContent = `${state.categories.length} bab · ${state.lessons.length} materi`;
    $("#atlas-world-label").textContent = `DUNIA ${String(atlasPage).padStart(2, "0")}`;
    $("#atlas-category-summary").textContent = `${state.categories.length} BAB · TERBUKA UNTUK SEMUA`;
    if (updateWorld) world?.setCategories(visibleWorldCategories(), {page: atlasPage});
}

function changeWorld(page, history = true) {
    atlasPage = page;
    renderAtlasPagination();
    if (history) {
        const url = new URL(location.href);
        if (atlasPage > 1) url.searchParams.set("world", atlasPage);
        else url.searchParams.delete("world");
        window.history.pushState({}, "", `${url.pathname}${url.search}`);
    }
}

function filteredLessons() {
    return state.lessons.filter(lesson => {
        const searchable = `${lesson.title} ${lesson.summary} ${lesson.tags.join(" ")} ${categoryFor(lesson.category_id)?.name || ""}`.toLowerCase();
        return (!state.category || lesson.category_id === state.category) && (!state.query || searchable.includes(state.query.toLowerCase()));
    });
}

function renderLessons() {
    subatlas?.render();
    if (!$("#lesson-grid")) return;
    const lessons = filteredLessons();
    const visible = lessons.slice(0, state.visibleLimit);
    $("#lesson-count").textContent = lessons.length;
    $("#library-title").firstChild.textContent = state.query ? "Hasil pencarian " : state.category ? `${categoryFor(state.category).name} ` : "Semua materi ";
    $("#library-description").textContent = state.query ? `Pengetahuan untuk “${state.query}”.` : state.category ? categoryFor(state.category).description : `${state.categories.length} bab pengetahuan, terbuka untuk semua.`;
    $("#lesson-grid").innerHTML = visible.length ? visible.map(lesson => {
        const category = categoryFor(lesson.category_id);
        return `<article class="lesson-card" style="--accent:${category.color}"><div class="lesson-card-top"><span class="lesson-icon"><i data-lucide="${category.icon}"></i></span>${state.developer ? `<button class="icon-button card-edit" data-edit-lesson="${escape(lesson.id)}" aria-label="Edit ${escape(lesson.title)}" title="Edit catatan"><i data-lucide="square-pen"></i></button>` : ""}</div><div class="lesson-meta">${escape(category.name)}<span>·</span>${lesson.draft ? "Catatan awal" : "Panduan praktis"}</div><h3 class="lesson-title"><button data-lesson="${escape(lesson.id)}">${escape(lesson.title)}</button></h3><p class="lesson-excerpt">${escape(lesson.summary)}</p><div class="lesson-footer"><span class="lesson-duration"><i data-lucide="clock-3"></i>${lesson.duration} menit baca</span><button class="lesson-open" data-lesson="${escape(lesson.id)}" aria-label="Baca ${escape(lesson.title)}"><i data-lucide="arrow-up-right"></i></button></div></article>`;
    }).join("") : `<div class="empty-state"><i data-lucide="book-open"></i><h3>${state.category && !state.query ? "Bab ini sedang disiapkan." : "Belum ada materi yang cocok."}</h3><p>${state.category && !state.query ? "Panduan untuk bab ini akan hadir di sini." : "Coba kata kunci lain atau buka semua bab pengetahuan."}</p><button class="button secondary" data-clear-filters>Lihat semua materi<i data-lucide="arrow-right"></i></button></div>`;
    $("#show-more").hidden = visible.length >= lessons.length;
    $("#active-category").hidden = !state.category;
    if (state.category) $("#active-category").innerHTML = `<span style="--accent:${categoryFor(state.category).color}">Bab ${escape(categoryFor(state.category).name)}<button aria-label="Hapus filter bab" data-clear-category><i data-lucide="x"></i></button></span>`;
    icons();
}

function setNavigation(nav) {
    state.nav = nav;
    $$(".main-navigation .nav-item").forEach((item) => {
        const active = item.dataset.nav === nav && !state.category;
        item.classList.toggle("is-active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });
    if ($("#breadcrumb-current")) $("#breadcrumb-current").textContent = state.category
        ? categoryFor(state.category)?.name || "Bab"
        : { explore: "Jelajahi dunia", library: "Rak pengetahuan", lab: "Lab interaktif" }[nav] || "Jelajahi dunia";
    closeSidebar(true);
}

let searchUrlTimer;
function syncLibraryUrl(mode = "push") {
    if (!isLibraryPage) return;
    clearTimeout(searchUrlTimer);
    const next = libraryUrl({
        category: state.category,
        q: state.query,
    });
    if (`${window.location.pathname}${window.location.search}` !== next)
        window.history[mode === "replace" ? "replaceState" : "pushState"]({}, "", next);
}

function restoreLibraryLocation() {
    if (!isLibraryPage) return;
    clearTimeout(searchUrlTimer);
    const params = new URLSearchParams(window.location.search);
    const category = params.get("category");
    state.category = categoryFor(category) ? category : null;
    state.query = (params.get("q") || "").trim();
    state.visibleLimit = 24;
    $("#global-search").value = state.query;
    setNavigation("library");
    renderCategories();
    renderLessons();
    if (params.has("search")) $("#global-search").focus();
}
window.addEventListener("popstate", () => {
    restoreLibraryLocation();
    if (boot.page === "explore") changeWorld(Number.parseInt(new URLSearchParams(location.search).get("world"), 10) || 1, false);
});
window.addEventListener("pageshow", (event) => {
    // Refresh shared content and developer authentication after history restoration.
    if (event.persisted) window.location.reload();
});

function selectCategory(id, scroll = true) {
    if (!categoryFor(id)) return;
    if (!isLibraryPage) {
        window.location.assign(subatlasUrl(id));
        return;
    }
    state.category = id;
    state.visibleLimit = 24;
    state.query = "";
    $("#global-search").value = "";
    setNavigation("library");
    renderCategories();
    renderLessons();
    syncLibraryUrl();
    if (scroll) $("#library").scrollIntoView({ behavior: "smooth", block: "start" });
}

function clearFilters() {
    if (!isLibraryPage) {
        window.location.assign(urls.library);
        return;
    }
    state.category = null;
    state.query = "";
    state.visibleLimit = 24;
    $("#global-search").value = "";
    setNavigation("library");
    renderCategories();
    renderLessons();
    syncLibraryUrl();
}

function openDialog(id) {
    closeSidebar(true);
    if (!$(id).open) $(id).showModal();
    document.body.classList.add("dialog-open");
}

async function openLesson(id) {
    readerRequest?.abort();
    readerRequest = new AbortController();
    const summary = state.lessons.find((lesson) => lesson.id === id);
    if (!summary) return;
    state.currentLesson = id;
    const category = categoryFor(summary.category_id);
    $("#reader-title").textContent = summary.title;
    $("#reader-summary").textContent = summary.summary;
    $("#reader-category").textContent = category.name;
    $("#reader-eyebrow").textContent =
        `${category.name} / ${summary.draft ? "CATATAN AWAL" : "PANDUAN PRAKTIS"}`;
    $("#reader-meta").textContent =
        `${summary.duration} menit baca · ${summary.difficulty}`;
    $("#reader-index").innerHTML = state.lessons
        .filter((lesson) => lesson.category_id === category.id)
        .map(
            (lesson, index) =>
                `<button class="reader-index-item ${lesson.id === id ? "is-active" : ""}" data-lesson="${lesson.id}"><span>0${index + 1}</span>${escape(lesson.title)}</button>`,
        )
        .join("");
    $("#reader-body").innerHTML =
        '<p class="reader-loading">Membuka halaman pengetahuan…</p>';
    updateReaderButtons();
    openDialog("#lesson-dialog");
    $(".reader-content").scrollTop = 0;
    icons();
    try {
        const entry =
            readerCache.get(id) ||
            (await request(
                `/lessons/${encodeURIComponent(id)}`,
                null,
                readerRequest.signal,
            ));
        readerCache.set(id, entry);
        if (state.currentLesson !== id) return;
        $("#reader-body").innerHTML = entry.html;
        $$("#reader-body pre").forEach((pre) => {
            const wrapper = document.createElement("div");
            wrapper.className = "code-block";
            pre.before(wrapper);
            wrapper.append(pre);
            const button = document.createElement("button");
            button.className = "copy-button";
            button.type = "button";
            button.textContent = "Salin kode";
            button.dataset.copy = "true";
            wrapper.prepend(button);
        });
    } catch (error) {
        if (error.name !== "AbortError")
            $("#reader-body").textContent = error.message;
    }
}

function updateReaderButtons() {
    const current = state.lessons.find(lesson => lesson.id === state.currentLesson);
    const sameChapter = state.lessons.filter(lesson => lesson.category_id === current?.category_id);
    const index = sameChapter.findIndex(lesson => lesson.id === state.currentLesson);
    $("#reader-next").hidden = index < 0 || index >= sameChapter.length - 1;
    const labs = (state.labs || []).filter(lab => lab.lesson_id === current?.id);
    const first = labs[0];
    $("#reader-lab").hidden = !first || (isLabPage && first.id === boot.lab?.id);
    $("#reader-lab").href = first?.url || urls.labs || '/labs';
    $("#reader-lab").setAttribute('aria-label', first ? `Coba di Lab: ${first.title}` : 'Coba di Lab');
    $("#reader-lab-links").innerHTML = labs.slice(1).filter(lab => !isLabPage || lab.id !== boot.lab?.id).map(lab => `<a class="button secondary" href="${escape(lab.url)}">${escape(lab.title)}<i data-lucide="flask-conical"></i></a>`).join('');
    icons();
}

function renderGlossary() {
    const query = $("#glossary-search").value.trim().toLowerCase();
    const terms = state.terms
        .filter((term) =>
            `${term.term} ${term.definition}`.toLowerCase().includes(query),
        )
        .sort((a, b) => a.term.localeCompare(b.term));
    $("#glossary-list").innerHTML = terms.length
        ? terms
              .map(
                  (term) =>
                      `<article><span>${escape(term.category)}</span><h3>${escape(term.term)}</h3><p>${escape(term.definition)}</p></article>`,
              )
              .join("")
        : '<p class="empty-state">Istilah belum ditemukan. Coba kata lain.</p>';
}

function closeSidebar(restoreFocus = false) {
    const wasOpen = $("#sidebar").classList.contains("is-open");
    $("#sidebar").classList.remove("is-open");
    $("#sidebar-scrim").classList.remove("is-visible");
    $("#menu-toggle").setAttribute("aria-expanded", "false");
    if (restoreFocus && wasOpen) $("#menu-toggle").focus();
}

function isPlainClick(event) {
    return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

document.addEventListener("click", async (event) => {
    const category = event.target.closest("[data-category]");
    const lesson = event.target.closest("[data-lesson]");
    const nav = event.target.closest("[data-nav]");
    const close = event.target.closest("[data-close]");
    if (category && (!category.matches("a[href]") || isPlainClick(event))) {
        if (isLibraryPage || !category.matches("a[href]")) {
            event.preventDefault();
            selectCategory(category.dataset.category);
        }
    }
    if (lesson) openLesson(lesson.dataset.lesson);
    if (close) $(`#${close.dataset.close}`).close();
    if (event.target.closest(".help-trigger")) openDialog("#help-dialog");
    if (event.target.closest("[data-close-sidebar]")) closeSidebar(true);
    if (event.target.closest("[data-clear-filters]")) clearFilters();
    if (event.target.closest("[data-clear-category]")) clearFilters();
    if (nav && (!nav.matches("a[href]") || isPlainClick(event))) {
        if (nav.dataset.nav === "glossary") {
            event.preventDefault();
            renderGlossary();
            openDialog("#glossary-dialog");
            return;
        }
        if (isLibraryPage && nav.dataset.nav === "library") {
            event.preventDefault();
            state.category = null;
            state.query = "";
            $("#global-search").value = "";
            state.visibleLimit = 24;
            setNavigation(nav.dataset.nav);
            renderCategories();
            renderLessons();
            syncLibraryUrl();
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
    }
    if (event.target.closest("[data-copy]")) {
        const button = event.target.closest("[data-copy]");
        try {
            await navigator.clipboard.writeText(
                button.parentElement.querySelector("code, pre").textContent,
            );
            button.textContent = "Tersalin ✓";
            setTimeout(() => {
                button.textContent = "Salin kode";
            }, 2000);
        } catch {
            toast("Pilih teks kode lalu salin secara manual.");
        }
    }
});

$("#reader-next").addEventListener("click", () => {
    const current = state.lessons.find(lesson => lesson.id === state.currentLesson);
    const chapter = state.lessons.filter(lesson => lesson.category_id === current?.category_id);
    const index = chapter.findIndex(lesson => lesson.id === state.currentLesson);
    if (chapter[index + 1]) openLesson(chapter[index + 1].id);
});
$("#daily-lesson").addEventListener("click", () => {
    const pool = state.lessons.filter(
        (lesson) => !lesson.draft,
    );
    if (!state.lessons.length) {
        toast("Rak pengetahuan menunggu catatan pertamamu.");
        return;
    }
    openLesson(
        (pool.length ? pool : state.lessons)[
            Math.floor(Math.random() * (pool.length || state.lessons.length))
        ].id,
    );
});
$("#show-more")?.addEventListener("click", () => {
    state.visibleLimit += 24;
    renderLessons();
});
$("#global-search")?.addEventListener("input", (event) => {
    state.query = event.target.value.trim();
    state.visibleLimit = 24;
    renderLessons();
    clearTimeout(searchUrlTimer);
    searchUrlTimer = setTimeout(() => syncLibraryUrl(), 350);
});
$("#global-search")?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        syncLibraryUrl();
        $("#library").scrollIntoView({ behavior: "smooth" });
    }
});
$("#global-search")?.addEventListener("blur", () => syncLibraryUrl());
$("#glossary-search").addEventListener("input", renderGlossary);
$("#menu-toggle").addEventListener("click", () => {
    const open = $("#sidebar").classList.toggle("is-open");
    $("#sidebar-scrim").classList.toggle("is-visible", open);
    $("#menu-toggle").setAttribute("aria-expanded", open);
    if (open) $("#sidebar a, #sidebar button")?.focus();
});
$("#sidebar-scrim").addEventListener("click", () => closeSidebar(true));
$$("dialog").forEach((dialog) => {
    dialog.addEventListener("close", () => {
        if (!$$("dialog").some((item) => item.open))
            document.body.classList.remove("dialog-open");
    });
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            const rect = dialog.getBoundingClientRect();
            if (
                event.clientX < rect.left ||
                event.clientX > rect.right ||
                event.clientY < rect.top ||
                event.clientY > rect.bottom
            )
                dialog.close();
        }
    });
});
document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if ($("#global-search")) $("#global-search").focus();
        else if ($("#subatlas-query")) $("#subatlas-query").focus();
        else window.location.assign(libraryUrl({ search: "1" }));
    }
    if (event.key === "Escape" && $("#sidebar").classList.contains("is-open") && !$$("dialog").some((dialog) => dialog.open)) {
        event.preventDefault();
        closeSidebar(true);
    }
    if (event.key === "Tab" && $("#sidebar").classList.contains("is-open") && !$$("dialog").some((dialog) => dialog.open)) {
        const focusable = $$("#sidebar a[href], #sidebar button:not([disabled])");
        const first = focusable[0], last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
        }
    }
});
function setTheme(theme) {
    document.body.dataset.theme = theme;
    $("#theme-toggle").innerHTML =
        `<i data-lucide="${theme === "dark" ? "moon" : "sun"}"></i>`;
    $("#theme-toggle").setAttribute(
        "aria-label",
        theme === "dark" ? "Ganti tema terang" : "Ganti tema gelap",
    );
    try {
        localStorage.setItem("atlas.theme", theme);
    } catch {}
    icons();
}
let savedTheme = "light";
try {
    savedTheme = localStorage.getItem("atlas.theme") || "light";
} catch {}
setTheme(savedTheme);
$("#theme-toggle").addEventListener("click", () =>
    setTheme(document.body.dataset.theme === "dark" ? "light" : "dark"),
);
function setView(map) {
    if (!$("#world-container")) return;
    $("#world-map").hidden = !map;
    document.body.dataset.atlasView = map ? "map" : "3d";
    $("#world-container").style.visibility = map ? "hidden" : "visible";
    world?.setActive(!map);
    $$(
        ".world-caption, .world-compass, #world-hint, #reset-camera, #mobile-controls, #camera-mode-switch, #camera-reticle, #atlas-pagination",
    ).forEach((element) => {
        element.classList.toggle("map-hidden", map);
    });
    $("#view-map").classList.toggle("is-active", map);
    $("#view-map").setAttribute("aria-pressed", map);
    $("#view-3d").classList.toggle("is-active", !map);
    $("#view-3d").setAttribute("aria-pressed", !map);
    $("#world-view-legend").hidden = map;
    $("#map-view-legend").hidden = !map;
    $("#atlas-world-label").textContent = map ? "PETA ATLAS" : `DUNIA ${String(atlasPage).padStart(2, "0")}`;
    $("#scene-status").textContent = map ? `${state.categories.length} bab siap dijelajahi` : "Dunia siap dijelajahi";
    if (map) chapterMap?.show();
    if (map) $("#world-loading").hidden = true;
}
$("#view-map")?.addEventListener("click", () => setView(true));
$("#view-3d")?.addEventListener("click", () => {
    if (world) setView(false);
    else
        toast(
            "Mode 3D tidak tersedia. Gunakan peta kategori untuk menjelajah.",
        );
});
$("#reset-camera")?.addEventListener("click", () => world?.resetCamera());
function renderCameraMode(mode = world?.cameraMode || "tpp") {
    document.body.dataset.cameraMode = mode;
    [["tpp", "#camera-tpp"], ["fpp", "#camera-fpp"]].forEach(([value, selector]) => {
        const button = $(selector);
        if (!button) return;
        button.classList.toggle("is-active", value === mode);
        button.setAttribute("aria-pressed", String(value === mode));
        button.disabled = !world;
    });
    const reticle = $("#camera-reticle");
    if (reticle) reticle.hidden = mode !== "fpp";
    const legend = $("#camera-look-legend");
    if (legend) legend.textContent = mode === "fpp" ? "Geser untuk melihat" : "Geser untuk memutar";
}
function chooseCameraMode(mode) {
    world?.setCameraMode(mode);
    world?.renderer.domElement.focus({ preventScroll: true });
}
$("#camera-tpp")?.addEventListener("click", () => chooseCameraMode("tpp"));
$("#camera-fpp")?.addEventListener("click", () => chooseCameraMode("fpp"));
$("#world-container")?.addEventListener("camera-mode-change", (event) => renderCameraMode(event.detail?.mode));
renderCameraMode();
$$("[data-move]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        world?.move?.(
            { forward: "up", backward: "down" }[button.dataset.move] ||
                button.dataset.move,
            true,
        );
    });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((type) =>
        button.addEventListener(type, () =>
            world?.move?.(
                { forward: "up", backward: "down" }[button.dataset.move] ||
                    button.dataset.move,
                false,
            ),
        ),
    );
});
$("#category-search").addEventListener("input", renderCategories);
$("#atlas-previous")?.addEventListener("click", () => changeWorld(atlasPage - 1));
$("#atlas-next")?.addEventListener("click", () => changeWorld(atlasPage + 1));
$("#atlas-page")?.addEventListener("change", event => changeWorld(Number(event.target.value)));
renderSettings();
renderCategories();
renderLessons();
renderAtlasPagination(false);
setNavigation(isLabArea ? "lab" : isLibraryPage ? "library" : "explore");
restoreLibraryLocation();
icons();

function onLibraryChange(data, selectedId = null, deletedId = null) {
    if (data) {
        state.categories = data.categories;
        state.lessons = data.lessons;
        if (data.settings) state.settings = data.settings;
        window.dispatchEvent(new CustomEvent("atlas:library-change", { detail: { lessons: state.lessons } }));
        readerRequest?.abort();
        readerCache.clear();
        if (deletedId === state.currentLesson) state.currentLesson = null;
        if (selectedId) {
            const lesson = state.lessons.find(lesson => lesson.id === selectedId);
            state.category = isLibraryPage ? lesson?.category_id || null : isSubatlasPage ? state.category : null;
            state.query = "";
            state.visibleLimit = 24;
            if ($("#global-search")) $("#global-search").value = "";
        }
    }
    if (state.category && !categoryFor(state.category)) state.category = null;
    renderSettings();
    renderCategories();
    renderLessons();
    renderAtlasPagination();
    setNavigation(isLabArea ? "lab" : isLibraryPage ? "library" : "explore");
    if (isLibraryPage) syncLibraryUrl("replace");
    if (selectedId) openLesson(selectedId);
    else if (data && $("#lesson-dialog").open && state.lessons.some(lesson => lesson.id === state.currentLesson)) openLesson(state.currentLesson);
}

initializeLabCatalog({ state, icons, escape });
window.addEventListener('atlas:labs-change', event => {
    state.labs = event.detail.labs;
    updateReaderButtons();
});

const editor = initializeEditor({state, request, icons, toast, openDialog, onLibraryChange});
initializeDeveloper({state, request, icons, toast, openDialog, onLibraryChange, requireDeveloper: editor.requireDeveloper, onAuthChange: editor.renderControls});

async function initializeWorld() {
    if (!$("#world-container")) return;
    try {
        const { TutorialWorld } = await import("./world.js");
        world = new TutorialWorld({
            container: $("#world-container"),
            categories: visibleWorldCategories(),
            settings: state.settings,
            page: atlasPage,
            onReady() {
                $("#world-loading").hidden = true;
                $("#scene-status").textContent = $("#world-map").hidden ? "Dunia siap dijelajahi" : `${state.categories.length} bab siap dijelajahi`;
            },
            onSelect: (id) => selectCategory(id),
            onProximity(entry) {
                $("#world-hint").innerHTML = entry
                    ? `<button class="interaction-button" data-category="${entry.id}"><kbd>E</kbd>Buka bab ${escape(entry.name)}<i data-lucide="arrow-right"></i></button>`
                    : '<span class="hint-spark">✦</span><span>Pilih sebuah portal untuk menjelajahi babnya</span>';
                icons();
            },
        });
        world.setActive($("#world-map").hidden);
        renderCameraMode();
        renderAtlasPagination(false);
    } catch (error) {
        $("#world-loading").hidden = true;
        $("#scene-status").textContent = "Peta pengetahuan";
        setView(true);
        $("#view-3d").disabled = true;
        console.warn(
            "WebGL tidak tersedia, peta kategori tetap dapat digunakan.",
            error,
        );
    }
}
$("#world-container")?.addEventListener("world-error", () => {
    setView(true);
    $("#scene-status").textContent = "Peta pengetahuan";
    $("#view-3d").disabled = true;
    toast("Grafis 3D terputus. Peta dan seluruh materi tetap tersedia.");
});
if (boot.page === "explore") initializeWorld();
