import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { BookOpen, Box, Server, Database, Network, Code, Wrench, Library, Layers, Map as MapIcon, Globe, Cpu, Shield, Terminal, Lightbulb, GraduationCap } from "lucide";
const PORTAL_ICONS = { "book-open": BookOpen, box: Box, server: Server, database: Database, network: Network, code: Code, wrench: Wrench, library: Library, layers: Layers, map: MapIcon, globe: Globe, cpu: Cpu, shield: Shield, terminal: Terminal, lightbulb: Lightbulb, "graduation-cap": GraduationCap };
const COLORS = {
    paper: "#fff4d9",
    edge: "#dfcda9",
    ink: "#292e29",
    ground: "#e9e4d8",
    cover: "#734b3b",
    red: "#bd533d",
};
/** A playable miniature dictionary built entirely from procedural geometry. */
export class TutorialWorld {
    constructor({
        container,
        categories = [],
        settings = {},
        page = 1,
        onSelect = () => {},
        onReady = () => {},
        onProximity = () => {},
    }) {
        this.container = container;
        this.categories = categories.slice(0, 6);
        this.page = Math.max(1, Math.trunc(Number(page)) || 1);
        this.settings = settings;
        const color = (value, fallback) => /^#[a-f\d]{6}$/i.test(value || "") ? value : fallback;
        this.colors = {
            ...COLORS,
            ground: color(settings.atlas_background, COLORS.ground),
            paper: color(settings.atlas_paper, COLORS.paper),
            cover: color(settings.atlas_cover, COLORS.cover),
            red: color(settings.atlas_accent, COLORS.red),
        };
        this.onSelect = onSelect;
        this.onProximity = onProximity;
        this.keys = new Set();
        this.portals = [];
        this.hits = [];
        this.resources = new Set();
        this.portalResources = new Set();
        this.paletteMaterials = { ground: new Set(), paper: new Set(), cover: new Set(), red: new Set() };
        this.listeners = [];
        this.elapsed = 0;
        this.walkTime = 0;
        this.jumpHeight = 0;
        this.jumpVelocity = 0;
        this.reducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(this.colors.ground);
        this.scene.fog = new THREE.Fog(this.colors.ground, 35, 75);
        this.cameraMode = "tpp";
        this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
        this.defaultTarget = new THREE.Vector3(2.1, 1.2, 3.5);
        this.camera.position.set(2.1, 6.2, 12.5);
        this.fppYaw = 0;
        this.fppPitch = -0.04;
        this.renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: "high-performance",
        });
        this.renderer.setPixelRatio(
            Math.min(window.devicePixelRatio || 1, 1.65),
        );
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.35;
        const canvas = this.renderer.domElement;
        canvas.tabIndex = 0;
        canvas.setAttribute(
            "aria-label",
            "Dunia atlas 3D. WASD atau panah: berjalan. Seret untuk melihat. V: ganti sudut pandang. Spasi: melompat. E: buka bab terdekat.",
        );
        canvas.style.cssText =
            "display:block;width:100%;height:100%;outline:none;touch-action:none;";
        container.appendChild(canvas);
        this.controls = new OrbitControls(this.camera, canvas);
        this.controls.target.copy(this.defaultTarget);
        this.controls.enableDamping = !this.reducedMotion;
        this.controls.dampingFactor = 0.07;
        this.controls.enablePan = false;
        this.controls.minPolarAngle = Math.PI * 0.19;
        this.controls.maxPolarAngle = Math.PI * 0.48;
        this.controls.minDistance = 4.2;
        this.controls.maxDistance = 18;
        this.controls.rotateSpeed = 0.5;
        this.controls.zoomSpeed = 0.65;
        this.controls.update();
        this.raycaster = new THREE.Raycaster();
        this.pointer = new THREE.Vector2();
        this.clock = new THREE.Clock();
        this.createLighting();
        this.createBook();
        this.createLandscape();
        this.createPortals();
        this.createCharacter();
        this.createParticles();
        this.resetCamera();
        this.bindEvents();
        this.resizeObserver = new ResizeObserver(() => this.resize());
        this.resizeObserver.observe(container);
        this.resize();
        this.renderer.setAnimationLoop(() => this.animate());
        queueMicrotask(() => {
            if (!this.disposed) onReady();
        });
    }
    material(color, extras = {}) {
        const m = new THREE.MeshStandardMaterial({
            color,
            roughness: 0.92,
            ...extras,
        });
        this.resources.add(m);
        return m;
    }
    paletteMaterial(role) {
        const material = this.material(this.colors[role]);
        this.paletteMaterials[role].add(material);
        return material;
    }
    setSettings(settings = {}) {
        if (this.disposed) return;
        this.settings = settings;
        const fields = { ground: "atlas_background", paper: "atlas_paper", cover: "atlas_cover", red: "atlas_accent" };
        for (const [role, field] of Object.entries(fields)) {
            const value = /^#[a-f\d]{6}$/i.test(settings[field] || "") ? settings[field] : COLORS[role];
            this.colors[role] = value;
            this.paletteMaterials[role].forEach(material => material.color.set(value));
        }
        this.scene.background.set(this.colors.ground);
        this.scene.fog.color.set(this.colors.ground);
        this.particles.visible = settings.atlas_particles !== false;
    }
    mesh(geometry, material, parent = this.scene, position = [0, 0, 0]) {
        const m = new THREE.Mesh(geometry, material);
        m.position.set(...position);
        m.castShadow = true;
        m.receiveShadow = true;
        parent.add(m);
        this.resources.add(geometry);
        return m;
    }
    box(size, material, parent, position) {
        return this.mesh(
            new THREE.BoxGeometry(...size),
            material,
            parent,
            position,
        );
    }
    roundedBox(w, h, d, r, material, parent, position) {
        const s = new THREE.Shape(),
            x = -w / 2,
            y = -h / 2;
        s.moveTo(x + r, y);
        s.lineTo(x + w - r, y);
        s.quadraticCurveTo(x + w, y, x + w, y + r);
        s.lineTo(x + w, y + h - r);
        s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        s.lineTo(x + r, y + h);
        s.quadraticCurveTo(x, y + h, x, y + h - r);
        s.lineTo(x, y + r);
        s.quadraticCurveTo(x, y, x + r, y);
        const g = new THREE.ExtrudeGeometry(s, {
            depth: d,
            bevelEnabled: false,
            curveSegments: 5,
        });
        g.translate(0, 0, -d / 2);
        return this.mesh(g, material, parent, position);
    }
    createLighting() {
        this.scene.add(new THREE.HemisphereLight("#fff9e8", "#c2c3ac", 2.8));
        const sun = new THREE.DirectionalLight("#fff4df", 3.7);
        sun.position.set(-8, 17, 9);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, {
            left: -13,
            right: 13,
            top: 13,
            bottom: -13,
            near: 1,
            far: 45,
        });
        sun.shadow.bias = -0.0005;
        sun.shadow.normalBias = 0.025;
        sun.shadow.radius = 4;
        this.scene.add(sun);
        const fill = new THREE.DirectionalLight("#f2dac5", 0.65);
        fill.position.set(10, 7, -10);
        this.scene.add(fill);
        const ground = this.mesh(
            new THREE.PlaneGeometry(200, 200),
            this.paletteMaterial("ground"),
            this.scene,
            [0, -0.58, 0],
        );
        ground.rotation.x = -Math.PI / 2;
        ground.castShadow = false;
    }
    pageHeight(x) {
        return 0.26 + 0.18 * Math.sin(Math.min(Math.abs(x) / 6.8, 1) * Math.PI);
    }
    createBook() {
        this.book = new THREE.Group();
        this.scene.add(this.book);
        const cover = this.paletteMaterial("cover"),
            edge = this.material(COLORS.edge),
            paper = this.paletteMaterial("paper");
        for (const side of [-1, 1]) {
            this.roundedBox(6.95, 9.6, 0.15, 0.12, cover, this.book, [
                side * 3.51,
                -0.35,
                0,
            ]).rotation.x = -Math.PI / 2;
            for (let i = 0; i < 9; i++) {
                const sheet = this.roundedBox(
                    6.7 - i * 0.012,
                    9.25 - i * 0.018,
                    0.046,
                    0.07,
                    i % 2 ? paper : edge,
                    this.book,
                    [side * 3.42, -0.24 + i * 0.052, 0],
                );
                sheet.rotation.x = -Math.PI / 2;
            }
            const g = new THREE.PlaneGeometry(6.8, 9.25, 46, 1);
            g.rotateX(-Math.PI / 2);
            const positions = g.attributes.position;
            for (let i = 0; i < positions.count; i++)
                positions.setY(
                    i,
                    this.pageHeight(positions.getX(i) + side * 3.4),
                );
            g.computeVertexNormals();
            this.mesh(g, paper, this.book, [side * 3.4, 0, 0]);
        }
        this.box(
            [0.15, 0.1, 9.34],
            this.material("#c2ac83"),
            this.book,
            [0, 0.21, 0],
        );
        this.box(
            [0.34, 0.025, 3.4],
            this.paletteMaterial("red"),
            this.book,
            [0.15, 0.23, 3.7],
        ).rotation.y = -0.09;
        this.box(
            [0.34, 0.48, 0.04],
            this.paletteMaterial("red"),
            this.book,
            [0.15, -0.01, 5.37],
        );
        this.pageLabel = this.pageText(
            `ATLAS / ${String(this.page).padStart(2, "0")}`,
            [-5.4, 0.47, -3.9],
            1.8,
            0.4,
        );
        this.pageText("DUNIA PENGETAHUAN", [3.8, 0.47, 3.91], 3.5, 0.42);
        this.pageText("01", [-5.8, 0.4, 4.07], 0.5, 0.4);
        this.pageText("02", [5.8, 0.4, 4.07], 0.5, 0.4);
        for (let j = 0; j < 4; j++)
            this.box(
                [1.85 - j * 0.16, 0.012, 0.023],
                this.material("#d9cdb2"),
                this.book,
                [-4.9, 0.46, 3.47 + j * 0.13],
            );
    }
    textTexture(text, color = "#4f5647", background = null, fontSize = 38) {
        const canvas = document.createElement("canvas");
        canvas.width = 768;
        canvas.height = 128;
        const ctx = canvas.getContext("2d");
        if (background) {
            ctx.fillStyle = background;
            ctx.fillRect(0, 0, 768, 128);
        }
        ctx.fillStyle = color;
        ctx.font = `600 ${fontSize}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(String(text).slice(0, 32), 384, 64, 733);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(
            4,
            this.renderer.capabilities.getMaxAnisotropy(),
        );
        this.resources.add(texture);
        return texture;
    }
    pageText(text, position, width, height) {
        const m = new THREE.MeshBasicMaterial({
            map: this.textTexture(text, "#8b816b"),
            transparent: true,
            depthWrite: false,
        });
        this.resources.add(m);
        const plane = this.mesh(
            new THREE.PlaneGeometry(width, height),
            m,
            this.book,
            position,
        );
        plane.rotation.x = -Math.PI / 2;
        plane.castShadow = false;
        return plane;
    }
    createLandscape() {
        const curve = new THREE.CatmullRomCurve3(
                [
                    [-5.15, 0.49, 1.9],
                    [-3.7, 0.49, 0.5],
                    [-1.9, 0.49, 0.8],
                    [0, 0.49, 0],
                    [2.1, 0.49, -0.2],
                    [4.7, 0.49, -1.4],
                ].map((p) => new THREE.Vector3(...p)),
            ),
            path = this.material("#cabca0");
        for (let i = 0; i < 57; i++) {
            const p = curve.getPoint(i / 56),
                dot = this.mesh(
                    new THREE.CircleGeometry(0.035, 8),
                    path,
                    this.book,
                    [p.x, this.pageHeight(p.x) + 0.012, p.z],
                );
            dot.rotation.x = -Math.PI / 2;
            dot.castShadow = false;
        }
        [
            [-6, -2.4, 0.82],
            [-2.1, -3.3, 0.66],
            [1.8, -3.65, 0.8],
            [6, -0.3, 0.65],
            [-6.05, 0.2, 0.6],
            [2.5, 2.75, 0.6],
            [-2.1, 2.8, 0.68],
        ].forEach((p, i) => this.tree(...p, i));
        this.bookStack(-5.4, -3.2, ["#d4ab59", "#618477", "#bb654b"], 0.68);
        this.bookStack(5.4, 3.15, ["#c47a57", "#e3c171"], 0.61);
        this.bookStack(-1.35, 3.3, ["#69807b", "#d4ab59"], 0.46);
        this.mesh(
            new THREE.CylinderGeometry(0.17, 0.22, 0.28, 8),
            this.material("#485b52"),
            this.book,
            [5.75, 0.57, -3.25],
        );
        this.mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8),
            this.material("#bda677"),
            this.book,
            [5.75, 0.76, -3.25],
        );
        const pencil = this.mesh(
            new THREE.CylinderGeometry(0.055, 0.055, 2.1, 6),
            this.material("#c89b48"),
            this.book,
            [3.55, 0.56, 3.6],
        );
        pencil.rotation.z = Math.PI / 2;
        pencil.rotation.y = -0.3;
        const point = this.mesh(
            new THREE.ConeGeometry(0.057, 0.23, 6),
            this.material("#655440"),
            this.book,
            [2.49, 0.56, 3.27],
        );
        point.rotation.z = Math.PI / 2;
        point.rotation.y = -0.3;
    }
    tree(x, z, scale, index) {
        const g = new THREE.Group();
        g.position.set(x, this.pageHeight(x), z);
        g.scale.setScalar(scale);
        this.book.add(g);
        const leaves = this.material(index % 2 ? "#839375" : "#667f68");
        this.mesh(
            new THREE.CylinderGeometry(0.035, 0.065, 0.75, 7),
            this.material("#907357"),
            g,
            [0, 0.38, 0],
        );
        this.mesh(
            new THREE.IcosahedronGeometry(0.47, 1),
            leaves,
            g,
            [0, 1.04, 0],
        ).scale.set(0.75, 1.28, 0.78);
        this.mesh(
            new THREE.IcosahedronGeometry(0.3, 0),
            leaves,
            g,
            [-0.22, 0.85, 0.1],
        );
        this.mesh(
            new THREE.CylinderGeometry(0.36, 0.4, 0.065, 24),
            this.material("#e1d5b9"),
            g,
            [0, 0.03, 0],
        );
    }
    bookStack(x, z, colors, scale) {
        const g = new THREE.Group();
        g.position.set(x, this.pageHeight(x), z);
        g.scale.setScalar(scale);
        g.rotation.y = -0.25;
        this.book.add(g);
        colors.forEach((color, i) => {
            const b = new THREE.Group();
            b.position.y = i * 0.26;
            b.rotation.y = i % 2 ? 0.16 : -0.13;
            g.add(b);
            this.box(
                [1.1, 0.19, 0.75],
                this.material("#f2e6cc"),
                b,
                [0, 0.12, 0],
            );
            const c = this.material(color);
            this.box([1.16, 0.04, 0.81], c, b, [0, 0.02, 0]);
            this.box([1.16, 0.04, 0.81], c, b, [0, 0.23, 0]);
            this.box([0.075, 0.25, 0.81], c, b, [-0.55, 0.12, 0]);
        });
    }
    iconTexture(name, color = "#fff1d0") {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 128;
        const ctx = canvas.getContext("2d");
        ctx.scale(128 / 28, 128 / 28);
        ctx.translate(2, 2);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.65;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (const [tag, attrs] of (PORTAL_ICONS[name] || BookOpen)[2]) {
            const n = (key) => Number(attrs[key] || 0);
            ctx.beginPath();
            if (tag === "path") ctx.stroke(new Path2D(attrs.d));
            else if (tag === "line") { ctx.moveTo(n("x1"), n("y1")); ctx.lineTo(n("x2"), n("y2")); ctx.stroke(); }
            else if (tag === "rect") { ctx.roundRect(n("x"), n("y"), n("width"), n("height"), n("rx")); ctx.stroke(); }
            else if (tag === "circle") { ctx.arc(n("cx"), n("cy"), n("r"), 0, Math.PI * 2); ctx.stroke(); }
            else if (tag === "ellipse") { ctx.ellipse(n("cx"), n("cy"), n("rx"), n("ry"), 0, 0, Math.PI * 2); ctx.stroke(); }
            else if (tag === "polyline" || tag === "polygon") {
                const points = attrs.points.trim().split(/[\s,]+/).map(Number);
                for (let i = 0; i < points.length; i += 2) i ? ctx.lineTo(points[i], points[i + 1]) : ctx.moveTo(points[i], points[i + 1]);
                if (tag === "polygon") ctx.closePath();
                ctx.stroke();
            }
        }
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        this.resources.add(texture);
        return texture;
    }
    portalShape(style, group, material, trim, w, h) {
        const paper = this.paletteMaterial("paper");
        const dark = this.material("#3a4238");
        if (style === "tower") {
            this.roundedBox(w * 0.9, h, 0.8, 0.08, material, group, [0, h / 2 + 0.1, 0]);
            this.box([w + 0.06, 0.13, 0.95], trim, group, [0, h + 0.1, 0]);
            for (let row = 0; row < 3; row++) {
                this.roundedBox(w * 0.67, 0.27, 0.035, 0.03, dark, group, [0, 0.94 + row * 0.32, 0.418]);
                for (let led = 0; led < 3; led++) this.mesh(new THREE.SphereGeometry(0.022, 6, 6), trim, group, [-0.28 + led * 0.1, 0.94 + row * 0.32, 0.446]);
            }
            this.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), trim, group, [0.35, h + 0.3, 0]);
        } else if (style === "crystal") {
            this.mesh(new THREE.CylinderGeometry(0.73, 0.86, 0.19, 8), trim, group, [0, 0.18, 0]);
            const crystal = this.mesh(new THREE.OctahedronGeometry(0.78, 0), material, group, [0, h / 2 + 0.18, 0]);
            crystal.scale.set(0.8, h / 1.65, 0.8);
            const halo = this.mesh(new THREE.TorusGeometry(0.76, 0.025, 6, 40), trim, group, [0, h * 0.55, 0]);
            halo.rotation.x = 0.65;
            halo.rotation.y = -0.35;
            this.roundedBox(0.63, 0.67, 0.055, 0.08, material, group, [0, h - 0.52, 0.4]);
        } else if (style === "archive") {
            this.roundedBox(w + 0.05, h, 0.71, 0.07, material, group, [0, h / 2 + 0.1, 0]);
            this.box([w - 0.22, h - 0.23, 0.035], dark, group, [0, h / 2 + 0.12, 0.375]);
            const spines = [paper, trim, material, this.material("#95a087")];
            for (let shelf = 0; shelf < 3; shelf++) {
                const y = 0.85 + shelf * 0.44;
                this.box([w - 0.15, 0.06, 0.22], trim, group, [0, y, 0.42]);
                for (let i = 0; i < 5; i++) this.box([0.14, 0.29 + (i % 2) * 0.06, 0.13], spines[(i + shelf) % spines.length], group, [-0.43 + i * 0.21, y + 0.19, 0.43]);
            }
            this.roundedBox(0.62, 0.62, 0.035, 0.05, material, group, [0, h - 0.52, 0.43]);
        } else {
            this.roundedBox(w, h, 0.61, 0.06, paper, group, [0.035, h / 2 + 0.1, 0]);
            this.roundedBox(w + 0.08, h + 0.06, 0.09, 0.065, material, group, [0, h / 2 + 0.1, 0.37]);
            this.roundedBox(w + 0.08, h + 0.06, 0.07, 0.06, material, group, [0, h / 2 + 0.1, -0.35]);
            this.box([0.15, h + 0.06, 0.75], material, group, [-w / 2 + 0.02, h / 2 + 0.1, 0]);
            for (let p = 0; p < 6; p++) this.box([0.014, h - 0.08, 0.61], trim, group, [w / 2 - 0.03 - p * 0.025, h / 2 + 0.1, 0]);
            this.box([w - 0.29, 0.025, 0.025], trim, group, [0, h - 0.18, 0.425]);
        }
        this.roundedBox(0.62, 0.92, 0.04, 0.28, dark, group, [0.05, 0.58, 0.418]);
    }
    createPortals() {
        const existingResources = new Set(this.resources);
        const layout = [
            [-4.5, -1.8, -0.12],
            [-0.95, -2.3, 0.08],
            [3.4, -2, -0.13],
            [-4, 1.9, 0.12],
            [0.7, 1.8, -0.13],
            [4.7, 1, 0.08],
        ];
        const colors = [
            "#be6047",
            "#698675",
            "#c9a64f",
            "#6c87a0",
            "#b58069",
            "#8d8961",
        ];
        this.categories.forEach((category, i) => {
            const [x, z, angle] = layout[i],
                color = category.color || colors[i],
                g = new THREE.Group();
            g.position.set(x, this.pageHeight(x), z);
            g.rotation.y = angle;
            this.book.add(g);
            const bodyMaterial = this.material(color),
                trim = this.material("#e7d2a4"),
                h = [2.25, 1.9, 2.55, 1.85, 2.1, 1.8][i],
                w = [1.42, 1.5, 1.35, 1.45, 1.35, 1.3][i];
            this.mesh(
                new THREE.CylinderGeometry(1.12, 1.16, 0.08, 48),
                this.material("#e7dcc0"),
                g,
                [0, 0.04, 0],
            );
            const ringMaterial = this.material(color, {
                    transparent: true,
                    opacity: 0.46,
                }),
                ring = this.mesh(
                    new THREE.TorusGeometry(1.08, 0.018, 5, 48),
                    ringMaterial,
                    g,
                    [0, 0.09, 0],
                );
            ring.rotation.x = Math.PI / 2;
            const style = ["book", "tower", "crystal", "archive"].includes(category.portal_style) ? category.portal_style : "book";
            this.portalShape(style, g, bodyMaterial, trim, w, h);
            const glowMaterial = this.material("#f9d78e", {
                emissive: "#bc873d",
                emissiveIntensity: 0.25,
            });
            this.roundedBox(0.3, 0.65, 0.015, 0.13, glowMaterial, g, [0.05, 0.47, 0.44]);
            this.box([0.8, 0.09, 0.5], trim, g, [0.05, 0.13, 0.66]);
            this.box([0.96, 0.055, 0.28], trim, g, [0.05, 0.095, 0.92]);
            const rgb = new THREE.Color(color);
            const iconInk = rgb.r * 0.2126 + rgb.g * 0.7152 + rgb.b * 0.0722 > 0.32 ? "#343d32" : "#fff1d0";
            const emblem = new THREE.MeshBasicMaterial({ map: this.iconTexture(category.icon, iconInk), transparent: true, depthWrite: false, toneMapped: false });
            this.resources.add(emblem);
            this.mesh(new THREE.PlaneGeometry(0.5, 0.5), emblem, g, [0, h - 0.52, 0.45]).castShadow = false;
            const nm = new THREE.MeshBasicMaterial({
                map: this.textTexture(String(Number.isInteger(category.atlasIndex) && category.atlasIndex > 0 ? category.atlasIndex : (this.page - 1) * 6 + i + 1).padStart(2, "0"), "#7c715b", null, 90),
                transparent: true,
                depthWrite: false,
            });
            this.resources.add(nm);
            const number = this.mesh(new THREE.PlaneGeometry(0.62, 0.3), nm, g, [0.7, 0.095, 0.72]);
            number.rotation.x = -Math.PI / 2;
            number.castShadow = false;
            const lm = new THREE.SpriteMaterial({
                map: this.textTexture(category.name, "#394333", "#f4eddc", 54),
                toneMapped: false,
                depthTest: false,
                transparent: true,
            });
            this.resources.add(lm);
            const label = new THREE.Sprite(lm);
            label.scale.set(2.55, 0.425, 1);
            label.position.set(0, h + 0.57, 0);
            label.renderOrder = 2;
            g.add(label);
            const diamondMaterial = this.material("#d5ad53", {
                    emissive: "#9b7427",
                    emissiveIntensity: 0.1,
                }),
                diamond = this.mesh(
                    new THREE.OctahedronGeometry(0.13),
                    diamondMaterial,
                    g,
                    [0.02, h + 0.17, 0],
                );
            const hm = new THREE.MeshBasicMaterial({
                transparent: true,
                opacity: 0,
                depthWrite: false,
            });
            this.resources.add(hm);
            const hit = this.box([w + 0.25, h + 0.3, 0.95], hm, g, [
                0,
                h / 2 + 0.15,
                0.1,
            ]);
            hit.castShadow = false;
            hit.receiveShadow = false;
            hit.userData.categoryId = category.id;
            this.hits.push(hit);
            const scale = Number(category.portal_scale);
            g.scale.setScalar(Number.isFinite(scale) ? THREE.MathUtils.clamp(scale, 0.8, 1.2) : 1);
            this.portals.push({
                category,
                group: g,
                ring,
                ringMaterial,
                bodyMaterial,
                diamond,
                diamondMaterial,
                glowMaterial,
                h,
                position: new THREE.Vector3(x, 0, z),
            });
        });
        // Every portal owns its geometry, materials and label textures. Keep the
        // static book and character alive while replacing a chapter page.
        this.portalResources = new Set(
            [...this.resources].filter((resource) => !existingResources.has(resource)),
        );
    }
    setCategories(categories, { page = 1 } = {}) {
        if (this.disposed) return;
        this.keys.clear();
        this.pointerDown = null;
        this.activeId = null;
        this.nearest = null;
        this.onProximity(null);
        this.portals.forEach(({ group }) => group.removeFromParent());
        this.portals = [];
        this.hits = [];
        this.portalResources.forEach((resource) => {
            resource.dispose?.();
            this.resources.delete(resource);
            Object.values(this.paletteMaterials).forEach(materials => materials.delete(resource));
        });
        this.portalResources.clear();
        this.categories = categories.slice(0, 6);
        this.page = Math.max(1, Math.trunc(Number(page)) || 1);
        const previousLabel = this.pageLabel.material.map;
        this.pageLabel.material.map = this.textTexture(
            `ATLAS / ${String(this.page).padStart(2, "0")}`,
            "#8b816b",
        );
        previousLabel.dispose();
        this.resources.delete(previousLabel);
        this.createPortals();
        this.resetCharacter();
        this.resetCamera();
        this.renderer.domElement.style.cursor = "grab";
    }
    resetCharacter() {
        this.keys.clear();
        this.jumpHeight = 0;
        this.jumpVelocity = 0;
        this.walkTime = 0;
        this.character.position.set(2.1, this.pageHeight(2.1), 3.5);
        this.character.rotation.y = Math.PI;
        this.characterModel.position.y = 0;
        Object.values(this.limbs).forEach((limb) => { limb.rotation.x = 0; });
        this.characterShadow.position.set(2.1, this.pageHeight(2.1) + 0.009, 3.5);
        this.characterShadow.scale.setScalar(1);
        this.characterShadow.material.opacity = 0.14;
    }
    createCharacter() {
        const ink = this.material(COLORS.ink),
            white = this.material("#fff9e7"),
            red = this.paletteMaterial("red");
        this.character = new THREE.Group();
        this.character.position.set(2.1, this.pageHeight(2.1), 3.5);
        this.character.scale.setScalar(1.15);
        this.book.add(this.character);
        this.characterModel = new THREE.Group();
        this.character.add(this.characterModel);
        this.mesh(
            new THREE.CapsuleGeometry(0.075, 0.45, 4, 8),
            ink,
            this.characterModel,
            [0, 0.78, 0],
        );
        this.mesh(
            new THREE.CylinderGeometry(0.048, 0.048, 0.17, 8),
            ink,
            this.characterModel,
            [0, 1.1, 0],
        );
        this.mesh(
            new THREE.SphereGeometry(0.235, 20, 16),
            ink,
            this.characterModel,
            [0, 1.35, 0],
        );
        this.mesh(
            new THREE.SphereGeometry(0.21, 20, 16),
            white,
            this.characterModel,
            [0, 1.35, 0.1],
        ).scale.z = 0.87;
        for (const x of [-0.068, 0.068])
            this.mesh(
                new THREE.SphereGeometry(0.019, 8, 6),
                ink,
                this.characterModel,
                [x, 1.36, 0.288],
            );
        const smile = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(-0.048, 1.278, 0.29),
            new THREE.Vector3(0, 1.246, 0.3),
            new THREE.Vector3(0.048, 1.278, 0.29),
        );
        this.mesh(
            new THREE.TubeGeometry(smile, 8, 0.008, 4, false),
            ink,
            this.characterModel,
        );
        this.mesh(
            new THREE.TorusGeometry(0.075, 0.052, 6, 14),
            red,
            this.characterModel,
            [0, 1.075, 0],
        ).rotation.x = Math.PI / 2;
        this.scarf = this.box(
            [0.13, 0.36, 0.025],
            red,
            this.characterModel,
            [-0.13, 0.96, -0.03],
        );
        this.scarf.rotation.z = -0.5;
        this.limbs = {};
        const limb = (name, x, y, length, arm = false) => {
            const pivot = new THREE.Group();
            pivot.position.set(x, y, 0);
            this.characterModel.add(pivot);
            this.mesh(
                new THREE.CapsuleGeometry(arm ? 0.036 : 0.044, length, 4, 7),
                ink,
                pivot,
                [0, -length / 2, 0],
            );
            if (arm)
                this.mesh(new THREE.SphereGeometry(0.051, 8, 6), white, pivot, [
                    0,
                    -length - 0.02,
                    0,
                ]);
            else
                this.mesh(new THREE.SphereGeometry(0.075, 10, 7), ink, pivot, [
                    0,
                    -length - 0.01,
                    0.04,
                ]).scale.set(0.8, 0.63, 1.6);
            this.limbs[name] = pivot;
            return pivot;
        };
        limb("leftLeg", -0.08, 0.52, 0.44);
        limb("rightLeg", 0.08, 0.52, 0.44);
        limb("leftArm", -0.12, 0.98, 0.4, true).rotation.z = -0.19;
        limb("rightArm", 0.12, 0.98, 0.4, true).rotation.z = 0.19;
        const sm = new THREE.MeshBasicMaterial({
            color: "#514a38",
            transparent: true,
            opacity: 0.13,
            depthWrite: false,
        });
        this.resources.add(sm);
        this.characterShadow = this.mesh(
            new THREE.CircleGeometry(0.3, 32),
            sm,
            this.book,
            [0, 0.275, 0.7],
        );
        this.characterShadow.rotation.x = -Math.PI / 2;
        this.characterShadow.castShadow = false;
        const pm = new THREE.SpriteMaterial({
            map: this.textTexture("KAMU", "#faf3de", "#3b443a", 68),
            depthTest: false,
            transparent: true,
        });
        this.resources.add(pm);
        const pin = new THREE.Sprite(pm);
        pin.position.set(0, 1.94, 0);
        pin.scale.set(0.88, 0.147, 1);
        pin.renderOrder = 3;
        this.character.add(pin);
        this.character.rotation.y = Math.PI;
    }
    createParticles() {
        const data = new Float32Array(42 * 3);
        for (let i = 0; i < 42; i++) {
            data[i * 3] = Math.sin(i * 13.17) * 9;
            data[i * 3 + 1] = 0.9 + ((i * 17) % 31) / 8;
            data[i * 3 + 2] = Math.cos(i * 7.37) * 6;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(data, 3));
        const m = new THREE.PointsMaterial({
            color: "#a99567",
            size: 0.035,
            transparent: true,
            opacity: 0.43,
            depthWrite: false,
        });
        this.resources.add(g);
        this.resources.add(m);
        this.particles = new THREE.Points(g, m);
        this.particles.visible = this.settings.atlas_particles !== false;
        this.scene.add(this.particles);
    }
    listen(target, event, handler, options) {
        target.addEventListener(event, handler, options);
        this.listeners.push(() =>
            target.removeEventListener(event, handler, options),
        );
    }
    acceptsKeyboard(event) {
        return (
            this.active !== false && this.container.style.visibility !== "hidden" &&
            !document.querySelector('dialog[open], [aria-modal="true"]') &&
            !event.target.closest?.(
                'input, textarea, select, [contenteditable="true"]',
            ) &&
            this.container.contains(document.activeElement)
        );
    }
    bindEvents() {
        const canvas = this.renderer.domElement,
            keys = {
                KeyW: "up",
                ArrowUp: "up",
                KeyS: "down",
                ArrowDown: "down",
                KeyA: "left",
                ArrowLeft: "left",
                KeyD: "right",
                ArrowRight: "right",
            };
        this.listen(window, "keydown", (event) => {
            if (!this.acceptsKeyboard(event) || event.ctrlKey || event.metaKey || event.altKey) return;
            if (keys[event.code]) {
                event.preventDefault();
                this.move(keys[event.code], true);
            }
            if (event.code === "Space") {
                event.preventDefault();
                if (!event.repeat) this.jump();
            }
            if (event.code === "KeyE" && !event.repeat) {
                event.preventDefault();
                this.interact();
            }
            if (event.code === "KeyV" && !event.repeat) {
                event.preventDefault();
                this.setCameraMode(this.cameraMode === "tpp" ? "fpp" : "tpp");
            }
        });
        this.listen(window, "keyup", (event) => {
            if (keys[event.code]) this.move(keys[event.code], false);
        });
        this.listen(window, "blur", () => this.keys.clear());
        this.listen(canvas, "blur", () => this.keys.clear());
        this.listen(document, "visibilitychange", () => {
            this.keys.clear();
            this.clock.getDelta();
        });
        this.listen(canvas, "pointerdown", (event) => {
            if (this.pointerDown) {
                this.pointerDown.dragged = true;
                return;
            }
            if (event.button !== 0) return;
            canvas.focus({ preventScroll: true });
            this.pointerDown = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, id: event.pointerId, dragged: false };
            if (this.cameraMode === "fpp") canvas.setPointerCapture?.(event.pointerId);
        });
        this.listen(canvas, "pointerup", (event) => {
            if (this.pointerDown?.id !== event.pointerId) return;
            const distance = Math.hypot(
                event.clientX - this.pointerDown.x,
                event.clientY - this.pointerDown.y,
            );
            const dragged = this.pointerDown.dragged;
            this.pointerDown = null;
            if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
            if (!dragged && distance < 6) {
                const portal = this.pick(event);
                if (portal) this.onSelect(portal.categoryId);
            }
        });
        this.listen(canvas, "pointermove", (event) => {
            if (this.pointerDown?.id === event.pointerId) {
                this.pointerDown.dragged ||= Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y) >= 6;
            }
            if (this.cameraMode === "fpp" && this.pointerDown?.id === event.pointerId && event.buttons) {
                const dx = event.clientX - this.pointerDown.lastX;
                const dy = event.clientY - this.pointerDown.lastY;
                this.pointerDown.lastX = event.clientX;
                this.pointerDown.lastY = event.clientY;
                this.fppYaw -= dx * 0.004;
                this.fppPitch = THREE.MathUtils.clamp(this.fppPitch - dy * 0.003, -1.05, 0.9);
                this.syncCamera();
                canvas.style.cursor = "grabbing";
                return;
            }
            canvas.style.cursor = this.pick(event) ? "pointer" : "grab";
        });
        this.listen(canvas, "pointerleave", () => {
            if (this.pointerDown && canvas.hasPointerCapture?.(this.pointerDown.id)) return;
            this.pointerDown = null;
        });
        for (const type of ["pointercancel", "lostpointercapture"]) {
            this.listen(canvas, type, () => { this.pointerDown = null; });
        }
        this.listen(canvas, "webglcontextlost", (event) => {
            event.preventDefault();
            this.renderer.setAnimationLoop(null);
            this.keys.clear();
            this.container.dispatchEvent(
                new CustomEvent("world-error", {
                    detail: "Koneksi grafis terputus. Gunakan peta atau daftar materi.",
                }),
            );
        });
    }
    pick(event) {
        const r = this.renderer.domElement.getBoundingClientRect();
        this.pointer.set(
            ((event.clientX - r.left) / r.width) * 2 - 1,
            -((event.clientY - r.top) / r.height) * 2 + 1,
        );
        this.raycaster.setFromCamera(this.pointer, this.camera);
        return (
            this.raycaster.intersectObjects(this.hits, false)[0]?.object
                .userData || null
        );
    }
    move(direction, active = true) {
        if (active && this.active !== false) this.keys.add(direction);
        else this.keys.delete(direction);
    }
    jump() {
        if (this.jumpHeight < 0.002) this.jumpVelocity = 3.8;
    }
    interact() {
        if (this.nearest) this.onSelect(this.nearest.category.id);
    }
    setActiveCategory(id) {
        this.activeId = id;
    }
    focusCategory(id) {
        const p = this.portals.find((item) => item.category.id === id);
        if (!p) return;
        this.activeId = id;
        if (this.cameraMode === "fpp") {
            this.fppYaw = Math.atan2(p.position.x - this.character.position.x, p.position.z - this.character.position.z);
            this.syncCamera();
        }
    }
    resetCamera() {
        this.camera.fov = this.cameraMode === "fpp" ? 70 : 48;
        this.camera.zoom = 1;
        this.camera.updateProjectionMatrix();
        if (this.cameraMode === "fpp") {
            this.fppYaw = this.character.rotation.y;
            this.fppPitch = -0.04;
        } else {
            this.controls.enabled = this.active !== false;
            this.controls.enableDamping = false;
            this.controls.update();
            this.controls.target.copy(this.followTarget());
            const behind = new THREE.Vector3(-Math.sin(this.character.rotation.y), 0, -Math.cos(this.character.rotation.y));
            this.camera.position.copy(this.controls.target).addScaledVector(behind, 9).add(new THREE.Vector3(0, 5, 0));
            this.controls.update();
            this.controls.enableDamping = !this.reducedMotion;
        }
        this.syncCamera();
    }
    setCameraMode(mode) {
        const next = mode === "fpp" ? "fpp" : "tpp";
        if (this.cameraMode === next) return;
        if (next === "fpp") {
            const direction = this.camera.getWorldDirection(new THREE.Vector3());
            this.character.rotation.y = Math.atan2(direction.x, direction.z);
        }
        this.cameraMode = next;
        this.keys.clear();
        this.pointerDown = null;
        this.character.visible = next !== "fpp";
        this.characterShadow.visible = next !== "fpp";
        this.controls.enabled = next === "tpp" && this.active !== false;
        if (next === "fpp") this.fppYaw = this.character.rotation.y;
        this.resetCamera();
        this.container.dataset.cameraMode = next;
        this.container.dispatchEvent(new CustomEvent("camera-mode-change", { detail: { mode: next } }));
    }
    setActive(active) {
        this.active = active;
        this.keys.clear();
        this.pointerDown = null;
        this.controls.enabled = active && this.cameraMode === "tpp";
    }
    followTarget() {
        return new THREE.Vector3(
            this.character.position.x,
            this.character.position.y + 0.88,
            this.character.position.z,
        );
    }
    syncCamera() {
        if (!this.character) return;
        if (this.cameraMode === "fpp") {
            this.camera.position.set(
                this.character.position.x,
                this.character.position.y + 1.48,
                this.character.position.z,
            );
            const direction = new THREE.Vector3(
                Math.sin(this.fppYaw) * Math.cos(this.fppPitch),
                Math.sin(this.fppPitch),
                Math.cos(this.fppYaw) * Math.cos(this.fppPitch),
            );
            this.camera.lookAt(this.camera.position.clone().add(direction));
        } else {
            // Moving the orbit target by the character's delta makes OrbitControls
            // carry the camera along while preserving the reader's chosen orbit.
            const target = this.followTarget();
            this.camera.position.add(target.clone().sub(this.controls.target));
            this.controls.target.copy(target);
        }
    }
    resize() {
        const w = Math.max(this.container.clientWidth, 1),
            h = Math.max(this.container.clientHeight, 1),
            a = w / h;
        this.camera.aspect = a;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h, false);
    }
    updateCharacter(delta) {
        const x =
                Number(this.keys.has("right")) - Number(this.keys.has("left")),
            z = Number(this.keys.has("down")) - Number(this.keys.has("up"));
        let moving = x !== 0 || z !== 0;
        if (this.active === false || document.querySelector('dialog[open], [aria-modal="true"]')) {
            this.keys.clear();
            moving = false;
        }
        if (moving) {
            const forward = new THREE.Vector3();
            if (this.cameraMode === "fpp") {
                forward.set(Math.sin(this.fppYaw), 0, Math.cos(this.fppYaw));
            } else {
                this.camera.getWorldDirection(forward);
                forward.y = 0;
                forward.normalize();
            }
            const up = new THREE.Vector3(0, 1, 0);
            const right = new THREE.Vector3().crossVectors(forward, up).normalize(),
                direction = right
                    .multiplyScalar(x)
                    .add(forward.multiplyScalar(-z))
                    .normalize(),
                candidate = this.character.position
                    .clone()
                    .addScaledVector(direction, delta * 2.55);
            candidate.x = THREE.MathUtils.clamp(candidate.x, -6.25, 6.25);
            candidate.z = THREE.MathUtils.clamp(candidate.z, -4.05, 4.05);
            if (
                !this.portals.some(
                    (p) =>
                        Math.hypot(
                            candidate.x - p.position.x,
                            candidate.z - p.position.z,
                        ) < 0.83 * (Number(p.category.portal_scale) || 1),
                )
            )
                this.character.position.copy(candidate);
            if (this.cameraMode === "fpp") this.character.rotation.y = this.fppYaw;
            else this.character.rotation.y = Math.atan2(direction.x, direction.z);
            this.walkTime += delta * 11;
        }
        const stride = moving ? Math.sin(this.walkTime) * 0.65 : 0;
        this.limbs.leftLeg.rotation.x = stride;
        this.limbs.rightLeg.rotation.x = -stride;
        this.limbs.leftArm.rotation.x = -stride * 0.75;
        this.limbs.rightArm.rotation.x = stride * 0.75;
        this.characterModel.position.y = moving
            ? Math.abs(Math.sin(this.walkTime)) * 0.045
            : this.reducedMotion
              ? 0
              : Math.sin(this.elapsed * 2.5) * 0.012;
        this.scarf.rotation.z =
            -0.5 + (this.reducedMotion ? 0 : Math.sin(this.elapsed * 4) * 0.08);
        if (this.jumpVelocity !== 0 || this.jumpHeight > 0) {
            this.jumpVelocity -= delta * 10;
            this.jumpHeight = Math.max(
                0,
                this.jumpHeight + this.jumpVelocity * delta,
            );
            if (this.jumpHeight === 0) this.jumpVelocity = 0;
        }
        this.character.position.y =
            this.pageHeight(this.character.position.x) + this.jumpHeight;
        if (this.cameraMode === "fpp") this.character.rotation.y = this.fppYaw;
        this.characterShadow.position.set(
            this.character.position.x,
            this.pageHeight(this.character.position.x) + 0.009,
            this.character.position.z,
        );
        this.characterShadow.scale.setScalar(1 + this.jumpHeight * 0.3);
        this.characterShadow.material.opacity = 0.14 / (1 + this.jumpHeight);
        let nearest = null,
            closest = 1.9;
        this.portals.forEach((p) => {
            const d = Math.hypot(
                this.character.position.x - p.position.x,
                this.character.position.z - p.position.z,
            );
            if (d < closest) {
                closest = d;
                nearest = p;
            }
        });
        if (this.nearest?.category.id !== nearest?.category.id) {
            this.nearest = nearest;
            this.onProximity(
                nearest
                    ? {
                          id: nearest.category.id,
                          name: nearest.category.name,
                          distance: closest,
                      }
                    : null,
            );
        }
    }
    animate() {
        if (this.disposed) return;
        const delta = Math.min(this.clock.getDelta(), 0.05);
        if (document.hidden || this.active === false) return;
        this.elapsed += delta;
        this.updateCharacter(delta);
        this.portals.forEach((p, i) => {
            const active =
                p.category.id === this.activeId || p === this.nearest;
            p.ringMaterial.opacity = active ? 0.95 : 0.38;
            p.ring.scale.setScalar(active ? 1.04 : 1);
            p.bodyMaterial.emissive.set(
                active ? p.category.color || this.colors.red : "#000000",
            );
            p.bodyMaterial.emissiveIntensity = active ? 0.09 : 0;
            if (!this.reducedMotion) {
                p.diamond.position.y =
                    p.h + 0.22 + Math.sin(this.elapsed * 1.8 + i) * 0.075;
                p.diamond.rotation.y += delta * 0.6;
                p.glowMaterial.emissiveIntensity =
                    0.23 + Math.sin(this.elapsed * 2 + i) * 0.06;
            }
        });
        if (!this.reducedMotion)
            this.particles.rotation.y = Math.sin(this.elapsed * 0.05) * 0.05;
        this.syncCamera();
        if (this.cameraMode === "tpp") this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
    destroy() {
        this.disposed = true;
        this.renderer.setAnimationLoop(null);
        this.resizeObserver.disconnect();
        this.listeners.forEach((remove) => remove());
        this.controls.dispose();
        this.resources.forEach((r) => r.dispose?.());
        this.renderer.dispose();
        this.renderer.domElement.remove();
    }
}
