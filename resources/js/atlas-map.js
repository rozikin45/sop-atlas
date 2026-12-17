const positions = [[265, 255], [530, 190], [810, 285], [825, 535], [555, 470], [285, 530]];
const coastline = 'M156 203 C179 159 230 170 253 128 C285 86 337 119 380 98 C428 74 450 111 489 88 C547 55 579 100 630 92 C676 85 683 121 727 108 C775 96 789 147 833 157 C880 169 853 213 904 240 C957 268 927 313 950 349 C977 396 926 423 941 465 C958 509 907 537 899 580 C888 628 839 605 812 645 C779 688 728 649 692 670 C650 694 608 659 568 683 C526 709 492 671 451 680 C397 691 382 648 339 655 C287 664 279 623 236 610 C187 596 216 552 174 531 C133 512 157 472 130 442 C99 407 137 373 115 338 C88 291 151 280 140 245 C136 228 146 219 156 203 Z';

export function initializeAtlasMap(options) {
    const root = document.querySelector('#world-map');
    return root ? new AtlasMap(root, options) : null;
}

class AtlasMap {
    constructor(root, { escape, icons, urlFor }) {
        this.root = root;
        this.escape = escape;
        this.icons = icons;
        this.urlFor = urlFor;
        this.viewport = root.querySelector('#map-viewport');
        this.surface = root.querySelector('#map-world');
        this.searchInput = root.querySelector('#map-search');
        this.results = root.querySelector('#map-search-results');
        this.categories = [];
        this.scale = 1;
        this.x = 0;
        this.y = 0;
        this.points = new Map();
        this.pointers = new Map();
        this.suppressClickUntil = 0;
        this.initialized = false;
        this.bindControls();
        this.resizeObserver = new ResizeObserver(() => {
            if (!root.hidden && this.initialized) this.fit(this.matches?.length ? this.matches : this.categories, this.categories.length <= 6 || !!this.searchInput.value.trim());
        });
        this.resizeObserver.observe(this.viewport);
    }

    setCategories(categories) {
        const signature = JSON.stringify(categories.map(({ id, name, color, icon, count, description }) => [id, name, color, icon, count, description]));
        if (signature === this.signature) return;
        this.signature = signature;
        this.categories = categories.map((category, index) => ({ ...category, atlasIndex: index + 1 }));
        const regions = Math.max(1, Math.ceil(categories.length / 6));
        this.columns = Math.ceil(Math.sqrt(regions));
        this.rows = Math.ceil(regions / this.columns);
        this.width = this.columns * 1100 + 100;
        this.height = this.rows * 820 + 70;
        this.surface.style.width = this.width + 'px';
        this.surface.style.height = this.height + 'px';
        this.points.clear();
        this.categories.forEach((category, index) => {
            const region = Math.floor(index / 6);
            const [x, y] = positions[index % 6];
            this.points.set(category.id, { x: x + (region % this.columns) * 1100 + 50, y: y + Math.floor(region / this.columns) * 820 + 60 });
        });
        this.surface.innerHTML = this.renderTerrain(regions) + '<div class="map-pins" id="map-pins">' + this.categories.map(category => this.renderPin(category)).join('') + '</div>';
        this.root.querySelector('#map-empty').hidden = !!categories.length;
        this.root.querySelectorAll('.map-controls button').forEach(button => { button.disabled = !categories.length; });
        this.icons();
        this.search(false);
        this.initialized = false;
        if (!this.root.hidden) this.show();
    }

    renderTerrain(regions) {
        let svg = '<svg class="map-terrain" width="' + this.width + '" height="' + this.height + '" viewBox="0 0 ' + this.width + ' ' + this.height + '" aria-hidden="true"><defs><pattern id="atlas-map-grid" width="110" height="110" patternUnits="userSpaceOnUse"><path d="M110 0H0V110" class="map-grid-line" fill="none"/></pattern><symbol id="atlas-map-tree" viewBox="0 0 24 36"><path d="M12 2L3 17H7L1 28H23L17 17H21Z" fill="currentColor" fill-opacity=".13" stroke="currentColor" stroke-width="1"/><path d="M12 13V35" stroke="currentColor" stroke-width="1"/></symbol><symbol id="atlas-map-mountain" viewBox="0 0 65 48"><path d="M2 45L26 7L39 26L48 16L64 45" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/><path d="M17 21L26 7L33 18L27 16L23 22L21 18ZM39 26L48 16L54 27L49 24L46 28L44 24" fill="currentColor" fill-opacity=".24"/></symbol></defs><rect width="100%" height="100%" fill="url(#atlas-map-grid)"/>';
        for (let region = 0; region < regions; region++) {
            const x = region % this.columns * 1100 + 50;
            const y = Math.floor(region / this.columns) * 820 + 60;
            const count = this.categories.slice(region * 6, region * 6 + 6).length;
            const number = String(region + 1).padStart(2, '0');
            svg += '<g transform="translate(' + x + ' ' + y + ')"><defs><clipPath id="atlas-land-' + region + '"><path d="' + coastline + '"/></clipPath></defs><path class="map-land-outline" d="' + coastline + '"/><path class="map-coast" d="' + coastline + '"/><path class="map-land" d="' + coastline + '"/>';
            svg += '<g clip-path="url(#atlas-land-' + region + ')">';
            [1, .89, .78, .65, .53].forEach((scale, index) => {
                svg += '<path class="map-contour" transform="translate(' + (540 * (1 - scale)) + ' ' + (390 * (1 - scale)) + ') scale(' + scale + ')" d="' + coastline + '" opacity="' + (.7 - index * .07) + '"/>';
            });
            svg += '<path class="map-river-bank" d="M622 74C610 170 683 202 635 286S684 401 644 459S693 587 646 712"/><path class="map-river" d="M622 74C610 170 683 202 635 286S684 401 644 459S693 587 646 712"/>';
            const localPoints = positions.slice(0, count);
            let road = '';
            localPoints.forEach(([px, py], index) => {
                if (!index) { road = 'M' + px + ' ' + py; return; }
                const [lastX, lastY] = localPoints[index - 1];
                road += 'C' + (lastX + (px - lastX) * .4) + ' ' + (lastY - 45) + ' ' + (px - (px - lastX) * .4) + ' ' + (py + 45) + ' ' + px + ' ' + py;
            });
            if (road) svg += '<path class="map-road-edge" d="' + road + '"/><path class="map-road" d="' + road + '"/>';
            [[359, 333], [386, 320], [417, 337], [446, 327], [350, 363], [382, 355], [415, 368], [739, 415], [766, 400], [790, 420], [744, 446], [776, 444], [210, 422], [233, 409]].forEach(([tx, ty], index) => {
                svg += '<use class="map-tree" href="#atlas-map-tree" x="' + tx + '" y="' + ty + '" width="' + (index % 3 ? 19 : 23) + '" height="32"/>';
            });
            [[480, 325], [521, 340], [553, 312], [426, 575], [466, 586], [710, 154]].forEach(([mx, my]) => {
                svg += '<use class="map-mountain" href="#atlas-map-mountain" x="' + mx + '" y="' + my + '" width="65" height="48"/>';
            });
            svg += '<path class="map-bridge" d="M637 253L662 259M635 260L660 266M638 251L633 262M663 257L658 268"/><text class="map-region-kicker" x="520" y="616" text-anchor="middle">WILAYAH PENGETAHUAN</text></g>';
            svg += '<text class="map-region-title" x="550" y="756" text-anchor="middle">Dunia ' + number + '</text><text class="map-region-kicker" x="550" y="779" text-anchor="middle">' + count + ' BAB UNTUK DITEMUKAN</text>';
            [[48, 300], [1020, 210], [960, 640], [80, 650], [700, 30]].forEach(([wx, wy]) => {
                svg += '<path class="map-water-line" d="M' + wx + ' ' + wy + 'q8-5 16 0t16 0t16 0m-40 8q8-5 16 0t16 0"/>';
            });
            svg += '<text class="map-coordinate" x="80" y="48">' + String(region + 1).padStart(2, '0') + ' / A</text></g>';
        }
        return svg + '</svg>';
    }

    renderPin(category) {
        const { x, y } = this.points.get(category.id);
        const color = /^#[a-f\d]{6}$/i.test(category.color) ? category.color : '#758565';
        const icon = /^[a-z][a-z0-9-]*$/i.test(category.icon) ? category.icon : 'book-open';
        const e = this.escape;
        return '<a class="map-pin" data-category="' + e(category.id) + '" href="' + e(this.urlFor(category.id)) + '" style="left:' + x + 'px;top:' + y + 'px;--accent:' + color + '" aria-label="Bab ' + category.atlasIndex + ': ' + e(category.name) + ', ' + category.count + ' materi"><span class="map-pin-marker"><i data-lucide="' + icon + '"></i></span><span class="map-pin-label"><small>BAB ' + String(category.atlasIndex).padStart(2, '0') + '</small><strong>' + e(category.name) + '</strong><span>' + category.count + ' materi <i data-lucide="arrow-up-right"></i></span></span></a>';
    }

    show() {
        requestAnimationFrame(() => {
            if (this.root.hidden) return;
            if (!this.initialized) {
                this.fit(this.matches?.length ? this.matches : this.categories, true);
                this.initialized = true;
            }
        });
    }

    search(reposition = true) {
        const query = this.searchInput.value.trim().toLocaleLowerCase('id');
        this.matches = this.categories.filter(category => (category.name + ' ' + (category.description || '')).toLocaleLowerCase('id').includes(query));
        const matchingIds = new Set(this.matches.map(category => category.id));
        this.surface.querySelectorAll('.map-pin').forEach(pin => {
            const match = matchingIds.has(pin.dataset.category);
            pin.classList.toggle('is-muted', !!query && !match);
            pin.classList.toggle('is-match', !!query && match);
        });
        this.root.querySelector('#map-result-count').textContent = query ? this.matches.length + ' bab ditemukan' : this.categories.length + ' bab · ' + Math.ceil(this.categories.length / 6) + ' dunia untuk dijelajahi';
        this.results.hidden = !query;
        this.results.innerHTML = query ? (this.matches.length ? this.matches.map(category => '<a class="map-search-result" href="' + this.escape(this.urlFor(category.id)) + '" data-category="' + this.escape(category.id) + '"><strong>' + this.escape(category.name) + '</strong><small>Bab ' + String(category.atlasIndex).padStart(2, '0') + ' · ' + category.count + ' materi ↗</small></a>').join('') : '<p class="map-no-results">Belum ada bab yang cocok. Coba kata kunci lain.</p>') : '';
        if (reposition && !this.root.hidden && this.matches.length) this.fit(this.matches, !!query);
    }

    fit(categories = this.categories, readable = false) {
        const rect = this.viewport.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const mobile = rect.width <= 700;
        const left = mobile ? 24 : Math.min(355, rect.width * .28);
        const top = mobile ? Math.min(275, rect.height * .38) : 165;
        const right = mobile ? 24 : 90;
        const bottom = mobile ? 125 : 115;
        const points = categories.map(category => this.points.get(category.id)).filter(Boolean);
        const minX = points.length ? Math.min(...points.map(point => point.x)) - 175 : 100;
        const maxX = points.length ? Math.max(...points.map(point => point.x)) + 175 : 1100;
        const minY = points.length ? Math.min(...points.map(point => point.y)) - 155 : 100;
        const maxY = points.length ? Math.max(...points.map(point => point.y)) + 170 : 800;
        const availableWidth = Math.max(120, rect.width - left - right);
        const availableHeight = Math.max(120, rect.height - top - bottom);
        this.minScale = Math.min(.25, availableWidth / this.width, availableHeight / this.height);
        const fitted = Math.min(availableWidth / (maxX - minX), availableHeight / (maxY - minY), 1.25);
        this.scale = Math.max(this.minScale, readable && mobile && categories.length <= 6 ? Math.max(.5, fitted) : fitted);
        this.x = left + availableWidth / 2 - (minX + maxX) / 2 * this.scale;
        this.y = top + availableHeight / 2 - (minY + maxY) / 2 * this.scale;
        this.updateTransform();
    }

    updateTransform() {
        const { width, height } = this.viewport.getBoundingClientRect();
        if (width && height) {
            this.x = Math.max(100 - this.width * this.scale, Math.min(width - 100, this.x));
            this.y = Math.max(200 - this.height * this.scale, Math.min(height - 150, this.y));
        }
        this.surface.style.transform = 'translate(' + this.x + 'px,' + this.y + 'px) scale(' + this.scale + ')';
        this.surface.style.setProperty('--map-pin-scale', String(Math.min(1.6, Math.max(1, .7 / this.scale))));
        this.root.querySelector('#map-zoom-level').value = Math.round(this.scale * 100) + '%';
        this.root.querySelector('#map-zoom-in').disabled = !this.categories.length || this.scale >= 2.4;
        this.root.querySelector('#map-zoom-out').disabled = !this.categories.length || this.scale <= (this.minScale || .15);
    }

    bindControls() {
        this.searchInput.addEventListener('input', () => this.search());
        this.searchInput.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                this.searchInput.value = '';
                this.search();
            }
        });
        const zoom = factor => {
            const { width, height } = this.viewport.getBoundingClientRect();
            this.zoomAt(factor, width / 2, height / 2);
        };
        this.root.querySelector('#map-zoom-in').addEventListener('click', () => zoom(1.25));
        this.root.querySelector('#map-zoom-out').addEventListener('click', () => zoom(.8));
        this.root.querySelector('#map-fit').addEventListener('click', () => {
            this.searchInput.value = '';
            this.search(false);
            this.fit();
        });
        this.viewport.addEventListener('wheel', event => {
            event.preventDefault();
            if (!this.categories.length) return;
            const rect = this.viewport.getBoundingClientRect();
            this.zoomAt(Math.exp(-Math.max(-160, Math.min(160, event.deltaY)) * .002), event.clientX - rect.left, event.clientY - rect.top);
        }, { passive: false });
        this.viewport.addEventListener('keydown', event => {
            if (['+', '='].includes(event.key)) zoom(1.25);
            else if (event.key === '-') zoom(.8);
            else if (event.key === '0' || event.key === 'Home') this.fit();
            else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
                this.x += event.key === 'ArrowLeft' ? 65 : event.key === 'ArrowRight' ? -65 : 0;
                this.y += event.key === 'ArrowUp' ? 65 : event.key === 'ArrowDown' ? -65 : 0;
                this.updateTransform();
            } else return;
            event.preventDefault();
        });
        this.viewport.addEventListener('pointerdown', event => {
            if (event.button !== 0) return;
            this.pointerFocus = true;
            this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
                this.dragged = this.dragged || this.pointers.size > 1;
            if (!event.target.closest('a')) this.viewport.focus({ preventScroll: true });
        });
        this.viewport.addEventListener('pointermove', event => this.handlePointerMove(event));
        const release = event => {
            // Ignore the former implicit capture on a touched child when the
            // viewport takes over a drag; that pointer is still moving.
            if (event.type === 'lostpointercapture' && event.target !== this.viewport) return;
            if (!this.pointers.has(event.pointerId)) return;
            if (this.dragged) this.suppressClickUntil = performance.now() + 350;
            this.pointers.delete(event.pointerId);
            if (this.viewport.hasPointerCapture(event.pointerId)) this.viewport.releasePointerCapture(event.pointerId);
            if (!this.pointers.size) {
                this.dragged = false;
                this.viewport.classList.remove('is-dragging');
            }
        };
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => this.viewport.addEventListener(type, release));
        window.addEventListener('pointerup', release);
        window.addEventListener('blur', () => {
            this.pointers.clear();
            this.dragged = false;
            this.viewport.classList.remove('is-dragging');
        });
        this.viewport.addEventListener('click', event => {
            if (performance.now() < this.suppressClickUntil) {
                event.preventDefault();
                event.stopPropagation();
            }
        }, true);
        this.viewport.addEventListener('dragstart', event => event.preventDefault());
        document.addEventListener('keydown', () => { this.pointerFocus = false; });
        this.viewport.addEventListener('focusin', event => {
            const pin = event.target.closest('.map-pin');
            if (!pin) return;
            this.viewport.scrollLeft = 0;
            this.viewport.scrollTop = 0;
            // Keep a tapped marker under the finger until its click completes.
            // Keyboard focus can safely bring distant markers into view.
            if (this.pointerFocus) return;
            const point = this.points.get(pin.dataset.category);
            const rect = this.viewport.getBoundingClientRect();
            const px = this.x + point.x * this.scale;
            const py = this.y + point.y * this.scale;
            if (px < 110 || px > rect.width - 100 || py < 285 || py > rect.height - 135) {
                this.x = rect.width / 2 - point.x * this.scale;
                this.y = rect.height * .55 - point.y * this.scale;
                this.updateTransform();
            }
        });
    }

    handlePointerMove(event) {
        const previous = this.pointers.get(event.pointerId);
        if (!previous) return;
        const before = [...this.pointers.values()];
        this.pointers.set(event.pointerId, { ...previous, x: event.clientX, y: event.clientY });
        const after = [...this.pointers.values()];
        if (after.length >= 2) {
            this.dragged = true;
            const rect = this.viewport.getBoundingClientRect();
            const distance = points => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
            const mid = points => ({ x: (points[0].x + points[1].x) / 2 - rect.left, y: (points[0].y + points[1].y) / 2 - rect.top });
            const oldMid = mid(before);
            const newMid = mid(after);
            this.zoomAt(distance(after) / Math.max(1, distance(before)), oldMid.x, oldMid.y);
            this.x += newMid.x - oldMid.x;
            this.y += newMid.y - oldMid.y;
            this.updateTransform();
        } else {
            if (!this.dragged && Math.hypot(event.clientX - previous.startX, event.clientY - previous.startY) < 6) return;
            this.dragged = true;
            this.x += event.clientX - previous.x;
            this.y += event.clientY - previous.y;
            this.updateTransform();
        }
        if (!this.viewport.hasPointerCapture(event.pointerId)) this.viewport.setPointerCapture(event.pointerId);
        this.viewport.classList.add('is-dragging');
    }

    zoomAt(factor, x, y) {
        const next = Math.max(this.minScale || .15, Math.min(2.4, this.scale * factor));
        const ratio = next / this.scale;
        this.x = x - (x - this.x) * ratio;
        this.y = y - (y - this.y) * ratio;
        this.scale = next;
        this.updateTransform();
    }
}
