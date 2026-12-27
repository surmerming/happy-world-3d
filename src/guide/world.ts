// @ts-nocheck
/* 3D 动物园世界：渲染、相机、标签、拾取、小火车可视化 */
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildTreeGeos } from "./props";
import {
  ZOO, ANIMALS, ZONES, PARK, TERRITORIES, TERR_BY_ID, ZONE_BY_ID, S, toX, toZ,
  makeGroundTexture, buildIsland, buildTerritories, buildLake, buildTrees,
  buildTrack, buildTrain, buildStations, buildGate, buildOuterGreen, buildClouds,
} from "./scene";
import { photo } from "../catalog";

const photoUrl = (key, large = false) => photo(ANIMALS[key].id, large);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const DIM_COLOR = new T.Color(0x8b9082);
const HALF_FOV_TAN = Math.tan((38 * Math.PI) / 180 / 2);

export class ZooWorld {
  constructor(stage, hooks = {}) {
    this.stage = stage;
    this.hooks = hooks;
    this.pinLayer = stage.querySelector(".pins");
    this.canvas = stage.querySelector("canvas");
    this.lang = hooks.lang ? 1 : 0;
    this.state = { selectedId: null, hoverId: null, hoverSource: null, dimZone: null, rideIds: new Set(), rideDim: false, riding: false, rideView: "fp" };
    this.frameCbs = [];
    this.animated = [];
    this.camTween = null;
    this.fpFrom = null;
    this.fpBlendT = 0;
    this.orbitDragging = false;
    this.time = 0;
    this.lastT = 0;
    this.pointer = { x: 0, y: 0, inside: false, type: "mouse", dirty: false };
    this.down = null;
    this.raycaster = new T.Raycaster();
    this._v = new T.Vector3();

    const rect = stage.getBoundingClientRect();
    this.rect = { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };

    /* 渲染器 */
    this.renderer = new T.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.rect.width, this.rect.height, false);
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.17;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;

    /* 场景与灯光：更明亮、更柔和的皮克斯式布光 */
    this.scene = new T.Scene();
    const hemi = new T.HemisphereLight(0xfff8ea, 0x9dbb83, 1.06);
    this.scene.add(hemi);
    const sun = new T.DirectionalLight(0xfff3dc, 2.5);
    sun.position.set(58, 118, 82);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.radius = 3;
    const sc = sun.shadow.camera;
    sc.left = -102; sc.right = 102; sc.top = 94; sc.bottom = -94; sc.near = 20; sc.far = 340;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.35;
    sun.target.position.set(0, 0, 2);
    this.scene.add(sun, sun.target);
    const fill = new T.DirectionalLight(0xd6eaff, 0.62);
    fill.position.set(-72, 62, -82);
    this.scene.add(fill);
    this.scene.add(new T.AmbientLight(0xffffff, 0.26));

    /* 相机与控制 */
    this.camera = new T.PerspectiveCamera(38, this.rect.width / this.rect.height, 0.5, 1600);
    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 12;
    this.controls.maxDistance = 560;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = 1.36;
    this.controls.rotateSpeed = 0.56;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.85;
    this.controls.screenSpacePanning = false;
    this.controls.autoRotateSpeed = 0.55;
    this.controls.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.DOLLY, RIGHT: T.MOUSE.PAN };
    this.controls.touches = { ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN };
    this.controls.addEventListener("start", () => {
      this.orbitDragging = true;
      this.clearHover();
      this.hooks.onHover?.(null, null);
    });
    this.controls.addEventListener("end", () => {
      setTimeout(() => { this.orbitDragging = false; }, 40);
    });

    /* 搭建场景 */
    const trees = buildTreeGeos();
    this.trees = trees;
    const groundTex = makeGroundTexture(Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.scene.add(buildIsland(groundTex));
    this.lake = buildLake(trees);
    this.scene.add(this.lake.group);
    const terrs = buildTerritories(trees);
    this.scene.add(terrs.root);
    this.pads = terrs.pads;
    this.padMeshes = terrs.padMeshes;
    this.padById = new Map(this.pads.map((p) => [p.t.id, p]));
    this.animated = terrs.animated;
    this.scene.add(buildTrees(trees));
    this.scene.add(buildOuterGreen(trees));
    this.scene.add(buildClouds());
    this.track = buildTrack();
    this.scene.add(this.track.group);
    this.scene.add(buildStations(this.track));
    this.scene.add(buildGate());
    this.train = buildTrain(this.track);
    this.scene.add(this.train.root);
    this.trainSample = this.track.sampleAt(this.track.stations[0].d + 1.6);
    this.parkTrain();

    /* 标签 */
    this.pinList = [];
    this.pinByTerr = new Map();
    this.zonePins = [];
    this.buildPins();

    /* 事件 */
    this.bindEvents();
    this.setOverviewInstant(true);
    this.lastT = performance.now();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  aspect() {
    return this.rect.width / Math.max(1, this.rect.height);
  }

  /* ================= 标签 ================= */
  addPin(pin) {
    pin.el.classList.add("pin", pin.kind === "station" ? "pin-st" : "pin-" + pin.kind);
    pin.el.style.opacity = "";
    pin.el.style.transform = "translate3d(-999px,-999px,0)";
    this.pinLayer.appendChild(pin.el);
    this.pinList.push(pin);
    return pin;
  }

  localize(obj) {
    return this.lang ? obj.zh : (obj.en || obj.zh);
  }
  setLang(lang) {
    this.lang = lang ? 1 : 0;
    const sep = this.lang ? "、" : ", ";
    for (const t of TERRITORIES) {
      const pin = this.pinByTerr.get(t.id);
      if (!pin) continue;
      const label = this.localize(t);
      pin.el.setAttribute("aria-label", `${label}${sep}${t.animals.map((k) => this.localize(ANIMALS[k])).join(sep)}`);
      const nameEl = pin.el.querySelector(".pin-name");
      if (nameEl) nameEl.textContent = label;
      pin.w = this.lang ? Math.max(52, t.zh.length * 13.5 + 30) : Math.max(64, t.en.length * 7.4 + 30);
    }
    for (const pin of this.pinList) {
      if (pin.kind !== "station" || !pin.st) continue;
      const label = this.lang ? pin.st.zh : (pin.st.en || pin.st.zh);
      const span = pin.el.querySelector("span:last-child");
      if (span) span.textContent = label;
      pin.el.setAttribute("aria-label", label);
      pin.w = this.lang ? pin.st.zh.length * 12.5 + 44 : label.length * 7 + 44;
    }
    if (this.lakePin) {
      this.lakePin.el.innerHTML = this.lang ? `<b>天鹅湖</b><em>CENTRAL LAKE</em>` : `<b>Swan Lake</b><em>天鹅湖</em>`;
      this.lakePin.w = this.lang ? 120 : 132;
    }
  }

  buildPins() {
    // 领地图钉
    TERRITORIES.forEach((t) => {
      const zone = ZONE_BY_ID.get(t.zone);
      const el = document.createElement("button");
      el.type = "button";
      const label = this.localize(t);
      el.setAttribute("aria-label", `${label}${this.lang ? "，" : ", "}${t.animals.map((k) => this.localize(ANIMALS[k])).join(this.lang ? "、" : ", ")}`);
      el.style.setProperty("--zc", zone.color);
      el.dataset.id = t.id;
      el.dataset.zone = t.zone;
      const more = t.animals.length > 1 ? `<i class="pin-more">+${t.animals.length - 1}</i>` : "";
      const built = t.built ? '<i class="pin-3d">3D</i>' : "";
      el.innerHTML = `<span class="pin-badge"><img src="${photoUrl(t.animals[0])}" alt="" draggable="false" />${more}${built}</span><span class="pin-name">${label}</span>`;
      const pin = this.addPin({
        el, kind: "terr", id: t.id, zone: t.zone,
        anchor: new T.Vector3(toX(t.x), 3.0 + t.ry * S * 0.12, toZ(t.y)),
        w: this.lang ? Math.max(52, t.zh.length * 13.5 + 30) : Math.max(64, t.en.length * 7.4 + 30), h: 70, prio: 40, show: false, ride: false, sx: 0, sy: 0,
      });
      this.pinByTerr.set(t.id, pin);
      el.addEventListener("pointerenter", () => {
        if (this.state.riding || !pin.show) return;
        this.state.hoverSource = "pin";
        this.setHoverId(t.id);
        this.hooks.onHover?.(t.id, { x: pin.sx, y: pin.sy + (pin.ny || 0) - 6 });
      });
      el.addEventListener("pointerleave", () => {
        if (this.state.hoverSource === "pin" && this.state.hoverId === t.id) {
          this.clearHover();
          this.hooks.onHover?.(null, null);
        }
      });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.orbitDragging) return;
        this.hooks.onPick?.(t.id);
      });
    });
    // 展区名牌
    ZONES.forEach((z) => {
      const el = document.createElement("button");
      el.type = "button";
      el.style.setProperty("--zc", z.color);
      el.dataset.zone = z.id;
      el.innerHTML = `<span class="pz-wrap"><span class="pz-dot"><svg viewBox="0 0 16 16" fill="none"><path d="M3 13c2-5 5-7 10-9M13 4c-1 5-4 8-9 8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M6 11c1-2 2-3 4-4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg></span><span class="pz-zh">${z.zh}</span><em class="pz-en">${z.en.toUpperCase()}</em></span>`;
      // 名牌悬浮在展区外围：以展区重心为基准，再沿远离园区中心方向外推一点
      const cx = z.territories.reduce((s, t) => s + toX(t.x), 0) / z.territories.length;
      const cz = z.territories.reduce((s, t) => s + toZ(t.y), 0) / z.territories.length;
      const ox = cx, oz = cz - 2;
      const ol = Math.hypot(ox, oz) || 1;
      const anchor = z.id === "bird"
        ? new T.Vector3(toX(632), 13.2, toZ(958))
        : new T.Vector3(cx + (ox / ol) * 12, 13.2, cz + (oz / ol) * 12);
      const pin = this.addPin({
        el, kind: "zone", id: z.id, zone: z.id, anchor,
        w: z.zh.length * 15.5 + z.en.length * 6.6 + 76, h: 34, prio: 80, show: false, sx: 0, sy: 0, ny: 0,
      });
      this.zonePins.push(pin);
      el.addEventListener("pointerenter", () => { if (!this.state.riding) this.setDimZone(z.id); });
      el.addEventListener("pointerleave", () => this.setDimZone(null));
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.orbitDragging || this.state.riding) return;
        this.hooks.onZonePick?.(z.id);
      });
    });
    // 站点名牌
    this.track.stations.forEach((st) => {
      const el = document.createElement("button");
      el.type = "button";
      el.dataset.st = st.id;
      el.setAttribute("aria-label", this.lang ? st.zh : (st.en || st.zh));
      if (st.id === "main") el.classList.add("main");
      const stLabel = this.lang ? st.zh : (st.en || st.zh);
      el.innerHTML = `<span class="st-ico"><svg viewBox="0 0 24 24" fill="none"><rect x="4" y="6" width="13" height="10" rx="2.2" stroke="currentColor" stroke-width="2"/><path d="M17 9h2.2l1.8 3.2V16H17" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="8" cy="17.4" r="1.7" fill="currentColor"/><circle cx="14" cy="17.4" r="1.7" fill="currentColor"/></svg></span><span>${stLabel}</span>`;
      this.addPin({
        el, kind: "station", id: st.id, zone: st.zone || null, st,
        // 站台标签吸附到新轨道的实际站点位置
        anchor: new T.Vector3(st.tx, 4.4, st.tz),
        w: this.lang ? st.zh.length * 12.5 + 44 : stLabel.length * 7 + 44, h: 28, prio: 72, show: false, sx: 0, sy: 0,
      });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.orbitDragging) return;
        this.hooks.onStationPick?.(st.id);
      });
    });
    // 湖名
    {
      const el = document.createElement("div");
      el.innerHTML = this.lang ? `<b>天鹅湖</b><em>CENTRAL LAKE</em>` : `<b>Swan Lake</b><em>天鹅湖</em>`;
      this.lakePin = this.addPin({
        el, kind: "lake", id: "lake", zone: null,
        anchor: new T.Vector3(toX(884), 1.1, toZ(664)),
        w: this.lang ? 120 : 132, h: 42, prio: 12, show: false, sx: 0, sy: 0,
      });
    }
  }

  /* ================= 事件绑定 ================= */
  bindEvents() {
    const cv = this.canvas;
    cv.addEventListener("pointermove", (e) => {
      const r = cv.getBoundingClientRect();
      this.pointer.x = e.clientX - r.left;
      this.pointer.y = e.clientY - r.top;
      this.pointer.inside = true;
      this.pointer.type = e.pointerType || "mouse";
      this.pointer.dirty = true;
    });
    cv.addEventListener("pointerleave", () => {
      this.pointer.inside = false;
      if (this.state.hoverSource === "pad") {
        this.clearHover();
        this.hooks.onHover?.(null, null);
      }
    });
    cv.addEventListener("pointerdown", (e) => {
      this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    cv.addEventListener("pointerup", (e) => {
      const d = this.down;
      this.down = null;
      if (!d || this.state.riding) return;
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 || performance.now() - d.t > 650) return;
      const id = this.pickAt(e.clientX, e.clientY);
      if (id) this.hooks.onPick?.(id);
      else this.hooks.onEmptyPick?.();
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    this._onResize = () => this.resize();
    window.addEventListener("resize", this._onResize);
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.stage);
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    if (this._ro) this._ro.disconnect();
    if (this._onResize) window.removeEventListener("resize", this._onResize);
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
  }

  resize() {
    const rect = this.stage.getBoundingClientRect();
    const w = Math.max(1, rect.width), h = Math.max(1, rect.height);
    if (Math.abs(w - this.rect.width) < 1 && Math.abs(h - this.rect.height) < 1) return;
    this.rect.width = w; this.rect.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  pickAt(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / r.width) * 2 - 1;
    const ny = -((clientY - r.top) / r.height) * 2 + 1;
    this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
    const hits = this.raycaster.intersectObjects(this.padMeshes, false);
    if (hits.length) return hits[0].object.userData.territoryId;
    return null;
  }

  /* ================= 状态与高亮 ================= */
  setHoverId(id) {
    if (this.state.hoverId === id) return;
    this.state.hoverId = id;
    this.refreshPads();
  }
  clearHover() {
    this.state.hoverSource = null;
    if (this.state.hoverId === null) return;
    this.state.hoverId = null;
    this.refreshPads();
  }
  setSelected(id) {
    this.state.selectedId = id || null;
    this.refreshPads();
  }
  setDimZone(zoneId) {
    this.state.dimZone = zoneId || null;
    this.refreshPads();
  }
  setRideHighlight(ids, dim, activeZone = null) {
    this.state.rideIds = new Set(ids || []);
    this.state.rideDim = !!dim;
    for (const pin of this.pinByTerr.values()) pin.ride = this.state.rideIds.has(pin.id);
    this.refreshPads();
  }
  clearRideHighlight() {
    this.state.rideIds = new Set();
    this.state.rideDim = false;
    for (const pin of this.pinByTerr.values()) pin.ride = false;
    this.refreshPads();
  }
  refreshPads() {
    const st = this.state;
    for (const pad of this.pads) {
      const id = pad.t.id;
      pad.selected = id === st.selectedId;
      pad.hovered = id === st.hoverId;
      pad.ride = st.rideIds.has(id);
      pad.dim = (!!st.dimZone && pad.t.zone !== st.dimZone) || (st.rideDim && !pad.ride);
      pad.ring.visible = pad.selected;
      const pin = this.pinByTerr.get(id);
      if (pin) {
        pin.el.classList.toggle("selected", pad.selected);
        pin.el.classList.toggle("hover", pad.hovered);
        pin.el.classList.toggle("ride", pad.ride);
        pin.el.classList.toggle("dim", (!!st.dimZone && pad.t.zone !== st.dimZone) || (st.rideDim && !pad.ride));
      }
    }
    for (const zp of this.zonePins) {
      zp.el.classList.toggle("dim", !!st.dimZone && zp.id !== st.dimZone);
    }
  }

  /* ================= 相机 ================= */
  overviewPose() {
    const a = this.aspect();
    const f = Math.max(0.84, Math.min(2.08, Math.pow(1.62 / a, 0.88)));
    const target = new T.Vector3(0, 0, 3);
    const dir = new T.Vector3(0, 0.64, 0.77).normalize();
    const pos = target.clone().addScaledVector(dir, 150 * f);
    return { target, pos };
  }
  setOverviewInstant(instant = false) {
    const { target, pos } = this.overviewPose();
    this.camTween = null;
    this.camera.position.copy(pos);
    this.controls.target.copy(target);
    this.camera.lookAt(target);
    this.controls.enabled = !this.state.riding;
    this.controls.update();
  }
  flyTo(target, pos, duration = 680, after) {
    this.controls.autoRotate = false;
    this.hooks.onAutoRotateChange?.(false);
    this.camTween = { t0: performance.now(), dur: Math.max(1, duration), fp: this.camera.position.clone(), tp: pos.clone(), ft: this.controls.target.clone(), tt: target.clone(), after: after || null };
    this.controls.enabled = false;
  }
  flyOverview(duration = 680) {
    const { target, pos } = this.overviewPose();
    this.flyTo(target, pos, duration);
  }
  _shiftForPanel(target, pos, panelShift, dist) {
    if (!panelShift || this.rect.width <= 820) return;
    const a = this.aspect();
    const halfViewW = dist * HALF_FOV_TAN * a;
    const shift = halfViewW * (panelShift / this.rect.width);
    const fwd = target.clone().sub(pos).normalize();
    const right = new T.Vector3().crossVectors(fwd, new T.Vector3(0, 1, 0)).normalize();
    target.addScaledVector(right, shift);
    pos.addScaledVector(right, shift);
  }
  focusTerritory(t, opts = {}) {
    const wx = toX(t.x), wz = toZ(t.y);
    const rxW = t.rx * S, ryW = t.ry * S;
    const a = this.aspect();
    const panelShift = opts.panelShift || 0;
    const panelFrac = this.rect.width > 820 ? panelShift / this.rect.width : 0;
    const aspectEff = Math.max(0.5, a * (1 - panelFrac));
    const halfW = Math.max(rxW, ryW * Math.max(0.7, a) * 0.86) / 0.46;
    const dist = clamp(halfW / (HALF_FOV_TAN * aspectEff), 15, 62);
    const target = new T.Vector3(wx, 0.6, wz);
    const dir = new T.Vector3(0.18, 0.98, 0.84).normalize();
    const pos = target.clone().addScaledVector(dir, dist);
    this._shiftForPanel(target, pos, panelShift, dist);
    this.flyTo(target, pos, opts.duration ?? 740);
  }
  focusZone(z, opts = {}) {
    const ts = z.territories;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    ts.forEach((t) => {
      const wx = toX(t.x), wz = toZ(t.y), rxW = t.rx * S, ryW = t.ry * S;
      minX = Math.min(minX, wx - rxW); maxX = Math.max(maxX, wx + rxW);
      minZ = Math.min(minZ, wz - ryW); maxZ = Math.max(maxZ, wz + ryW);
    });
    const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const spanX = maxX - minX + 7, spanZ = maxZ - minZ + 7;
    const a = this.aspect();
    const panelShift = opts.panelShift || 0;
    const panelFrac = this.rect.width > 820 ? panelShift / this.rect.width : 0;
    const aspectEff = Math.max(0.5, a * (1 - panelFrac));
    const halfW = Math.max(spanX, spanZ * Math.max(0.7, a) * 0.72) / 2 / 0.72;
    const dist = clamp(halfW / (HALF_FOV_TAN * aspectEff), 28, 120);
    const target = new T.Vector3(cx, 0.4, cz);
    const dir = new T.Vector3(0, 0.92, 0.82).normalize();
    const pos = target.clone().addScaledVector(dir, dist);
    this._shiftForPanel(target, pos, panelShift, dist);
    this.flyTo(target, pos, opts.duration ?? 800);
  }
  zoomBy(f) {
    if (this.state.riding) return;
    this.camTween = null;
    this.controls.enabled = true;
    const off = this.camera.position.clone().sub(this.controls.target);
    const dist = clamp(off.length() * f, this.controls.minDistance, this.controls.maxDistance);
    this.camera.position.copy(this.controls.target).addScaledVector(off.normalize(), dist);
    this.controls.update();
  }
  toggleAutoRotate() {
    const on = !this.controls.autoRotate;
    this.controls.autoRotate = on;
    return on;
  }

  /* ================= 小火车 ================= */
  parkTrain() {
    const d = this.track.stations[0].d + 1.6;
    this.trainDist = d;
    this.train.applyPose(d, false, 0, 0);
    this.trainSample = this.track.sampleAt(d);
  }
  setTrainPose(dist, moving, elapsed, dt) {
    this.trainDist = dist;
    this.train.applyPose(dist, moving, elapsed, dt);
    this.trainSample = this.track.sampleAt(dist);
  }
  chaseTargets() {
    const s = this.trainSample;
    const fwd = new T.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    const portrait = this.rect.width < 700 && this.rect.height > this.rect.width;
    const back = portrait ? 25 : 22.5, up = portrait ? 17 : 15.2, ahead = portrait ? 2 : 2;
    const look = new T.Vector3(s.x, 2.1, s.z).addScaledVector(fwd, ahead);
    const pos = new T.Vector3(s.x, 0, s.z).addScaledVector(fwd, -back);
    pos.y = up;
    return { pos, look };
  }
  /* 第一人称：坐在车头上方，掠过栅栏看向前方弯道 */
  fpTargets() {
    const s = this.trainSample;
    const fwd = new T.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    const bob = Math.sin(this.time * 8.6) * 0.026 + Math.sin(this.time * 13.7) * 0.01;
    const pos = new T.Vector3(s.x, 2.94 + bob, s.z).addScaledVector(fwd, 1.86);
    const lookS = this.track.sampleAt(this.trainDist + 15);
    const look = new T.Vector3(lookS.x, 2.15, lookS.z);
    return { pos, look };
  }
  rideOverviewPose() {
    const { target, pos } = this.overviewPose();
    return { pos, look: target };
  }
  ridePose() {
    return this.state.rideView === "overview" ? this.rideOverviewPose() : this.fpTargets();
  }
  applyRideClasses() {
    const riding = this.state.riding;
    const fp = riding && this.state.rideView === "fp";
    const ov = riding && this.state.rideView === "overview";
    this.stage.classList.toggle("riding", riding);
    this.pinLayer.classList.toggle("riding", riding);
    this.stage.classList.toggle("fp", fp);
    this.pinLayer.classList.toggle("fp", fp);
    this.stage.classList.toggle("ride-ov", ov);
    this.pinLayer.classList.toggle("ride-ov", ov);
  }
  setRideView(mode) {
    if (!this.state.riding) return;
    const m = mode === "overview" ? "overview" : "fp";
    if (this.state.rideView === m) return;
    if (m === "fp") {
      // 从全图平滑俯冲回第一人称
      this.fpFrom = { pos: this.camera.position.clone(), look: this.controls.target.clone() };
      this.fpBlendT = performance.now();
    }
    this.state.rideView = m;
    this.applyRideClasses();
    this.hooks.onRideViewChange?.(m);
  }
  snapRideCamera() {
    this.fpFrom = null;
    const tg = this.ridePose();
    this.camera.position.copy(tg.pos);
    this.controls.target.copy(tg.look);
    this.camera.lookAt(tg.look);
    const fov = this.state.rideView === "fp" ? 62 : 38;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }
  beginChase() {
    this.camTween = null;
    this.controls.enabled = false;
    this.controls.autoRotate = false;
    this.hooks.onAutoRotateChange?.(false);
    this.clearHover();
    this.snapRideCamera();
  }
  setRiding(v) {
    this.state.riding = !!v;
    if (this.state.riding) {
      // 每次上车默认第一人称
      this.state.rideView = "fp";
      this.fpFrom = null;
      this.applyRideClasses();
      this.controls.enabled = false;
      this.clearHover();
      this.hooks.onHover?.(null, null);
      this.snapRideCamera();
      this.hooks.onRideViewChange?.("fp");
    } else {
      this.applyRideClasses();
      this.clearRideHighlight();
      this.parkTrain();
      this.controls.enabled = true;
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
    }
  }
  addFrame(cb) {
    this.frameCbs.push(cb);
  }

  /* ================= 投影与标签整理 ================= */
  updatePins() {
    const rect = this.rect;
    const camPos = this.camera.position;
    const v = this._v;
    const list = this.pinList;
    // 第一人称视角下不显示任何悬浮标签，保持沉浸感
    if (this.state.riding && this.state.rideView === "fp") {
      for (const p of list) {
        p.show = false;
        p.el.classList.remove("on");
        p.el.classList.add("hide");
      }
      return;
    }
    for (const p of list) {
      v.copy(p.anchor).project(this.camera);
      p.vis = v.z < 1 && v.z > -1 && v.x > -1.4 && v.x < 1.4 && v.y > -1.4 && v.y < 1.4;
      if (!p.vis) continue;
      p.sx = (v.x * 0.5 + 0.5) * rect.width;
      p.sy = (-v.y * 0.5 + 0.5) * rect.height;
    }
    const overlap = (r, placed) => {
      let worst = 0;
      for (const q of placed) {
        const ox = Math.min(r.x2, q.x2) - Math.max(r.x1, q.x1);
        const oy = Math.min(r.y2, q.y2) - Math.max(r.y1, q.y1);
        if (ox > 0 && oy > 0) {
          const area = ox * oy;
          const small = Math.min((r.x2 - r.x1) * (r.y2 - r.y1), (q.x2 - q.x1) * (q.y2 - q.y1));
          if (area / small > worst) worst = area / small;
        }
      }
      return worst;
    };
    const narrow = rect.width < 720;
    const ps = narrow ? 0.86 : 1;
    const topInset = rect.width <= 820 ? 124 : 64;
    if (narrow) {
      for (const p of list) {
        if (p.kind === "zone") p.sx = clamp(p.sx, 56, rect.width - 56);
        else if (p.kind === "station") p.sx = clamp(p.sx, 44, rect.width - 44);
      }
    }
    const effW = (p) => {
      if (!narrow) return p.w;
      if (p.kind === "terr") {
        const t = TERR_BY_ID.get(p.id);
        if (!t) return p.w;
        const label = this.lang ? t.zh : t.en;
        return Math.min(96, Math.max(48, label.length * (this.lang ? 11 : 5.8) + 26));
      }
      if (p.kind === "zone") {
        const z = ZONE_BY_ID.get(p.id);
        return z ? z.zh.length * 13.5 + 46 : p.w;
      }
      if (p.kind === "station") return p.id === "main" ? Math.min(p.w, 106) : 34;
      return p.w;
    };
    const makeRect = (p, w, h, dy = 0) => ({ x1: p.sx - (w * ps) / 2 - 2, x2: p.sx + (w * ps) / 2 + 2, y1: p.sy + dy - h * ps - 2, y2: p.sy + dy + 2 });
    const order = [];
    const st = this.state;
    for (const p of list) {
      p.show = false;
      p.ny = 0;
      if (!p.vis) continue;
      if (p.kind === "terr") {
        if (st.riding && st.rideView !== "overview" && !p.ride) continue;
        const forced = p.id === st.selectedId || p.id === st.hoverId;
        const dist = p.anchor.distanceTo(camPos);
        const builtBonus = TERR_BY_ID.get(p.id)?.built ? 26 : 0;
        p.prio = forced ? 100 : 40 + Math.max(0, 28 - dist * 0.15) + builtBonus + (p.ride ? 22 : 0);
        p.forced = forced;
      } else if (p.kind === "zone") {
        p.prio = st.riding ? 74 : 80; p.forced = false;
      } else if (p.kind === "station") {
        p.prio = st.riding ? 70 : 84; p.forced = false;
      } else {
        p.prio = 76; p.forced = false;
      }
      order.push(p);
    }
    order.sort((a, b) => b.prio - a.prio);
    const placed = [];
    const thFull = narrow ? 0.2 : 0.28;
    const thSlim = narrow ? 0.3 : 0.38;
    for (const p of order) {
      let mode = "full";
      let dy = 0;
      let r = makeRect(p, effW(p), p.h);
      // 超出屏幕边缘的非强制标签直接隐藏
      if (!p.forced && p.kind !== "lake" && (p.sx < 30 || p.sx > rect.width - 30)) continue;
      if (p.kind === "terr" && !p.forced && (p.sx < 18 || p.sx > rect.width - 18)) continue;
      if (p.kind === "zone" || p.kind === "station" || p.kind === "lake") {
        const minDy = Math.max(0, topInset - (p.sy - p.h * ps) + 4);
        const base = p.kind === "station" ? [minDy, minDy + 30, minDy + 56, minDy - 28] : [minDy, minDy + 36, minDy + 72, minDy - 36];
        let ok = false;
        for (const tdy of base) {
          const rr = makeRect(p, effW(p), p.h, tdy);
          if (rr.y1 < 6 || rr.y2 > rect.height - 6) continue;
          if (overlap(rr, placed) < 0.22) { dy = tdy; r = rr; ok = true; break; }
        }
        if (!ok) { mode = "hide"; }
      } else if (p.kind === "terr" && !p.forced) {
        if (r.y1 < topInset) mode = "hide";
        else if (overlap(r, placed) > thFull) {
          mode = "slim";
          r = makeRect(p, narrow ? 44 : 48, narrow ? 46 : 50);
          if (overlap(r, placed) > thSlim) mode = "hide";
        }
      } else if (p.kind === "lake") {
        if (overlap(r, placed) > 0.15) mode = "hide";
      }
      if (mode === "hide") continue;
      p.show = true;
      p.ny = dy;
      placed.push(r);
      p.el.classList.toggle("slim", mode === "slim");
      p.el.style.transform = `translate3d(${p.sx.toFixed(1)}px, ${(p.sy + dy).toFixed(1)}px, 0) translate(-50%, -100%)`;
      p.el.style.zIndex = String(Math.round(p.prio));
    }
    for (const p of list) {
      p.el.classList.toggle("on", !!p.show);
      p.el.classList.toggle("hide", !p.show);
    }
  }

  /* ================= 主循环 ================= */
  tick() {
    this.raf = requestAnimationFrame(this.tick);
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000 || 0.016);
    this.lastT = now;
    this.time += dt;
    const st = this.state;

    // 动物呼吸 / 漂浮
    for (const c of this.animated) {
      const sp = c.sea ? 1.15 : 0.75;
      c.mesh.position.y = c.baseY + Math.sin(this.time * sp + c.phase) * (c.sea ? 0.03 : 0.022);
      c.mesh.rotation.y = c.baseRot + Math.sin(this.time * 0.32 + c.phase) * 0.42;
    }
    this.lake.update(dt, this.time);

    // 领地垫层：缩放、发光、压暗
    for (const pad of this.pads) {
      const tgt = pad.hovered || pad.selected ? 1.03 : 1;
      const ns = pad.group.scale.x + (tgt - pad.group.scale.x) * Math.min(1, dt * 10);
      pad.group.scale.setScalar(ns);
      let inten = 0;
      if (pad.selected) inten = 0.36;
      else if (pad.hovered) inten = 0.26;
      else if (pad.ride) inten = 0.3 + Math.sin(this.time * 4.2) * 0.16;
      pad.mat.emissiveIntensity = inten;
      pad.mat.color.copy(pad.baseColor);
      if (pad.dim) pad.mat.color.lerp(DIM_COLOR, st.riding && st.rideView === "overview" ? 0.26 : 0.55);
      if (pad.ring.visible) {
        const s = 1 + Math.sin(this.time * 3.6) * 0.016;
        pad.ring.scale.set((pad.rxW + 0.5) * s, (pad.ryW + 0.5) * s, 1);
        pad.ring.material.opacity = 0.7 + Math.sin(this.time * 3.6) * 0.22;
      }
    }

    // 火车状态机回调
    for (const cb of this.frameCbs) cb(dt, now);

    // 鼠标悬浮拾取
    if (!this.orbitDragging && !st.riding && this.pointer.inside && this.pointer.type === "mouse") {
      if (this.pointer.dirty) {
        this.pointer.dirty = false;
        const r = this.canvas.getBoundingClientRect();
        const nx = (this.pointer.x / this.rect.width) * 2 - 1;
        const ny = -(this.pointer.y / this.rect.height) * 2 + 1;
        this.raycaster.setFromCamera({ x: nx, y: ny }, this.camera);
        const hits = this.raycaster.intersectObjects(this.padMeshes, false);
        if (hits.length) {
          const hit = hits[0];
          const id = hit.object.userData.territoryId;
          st.hoverSource = "pad";
          this.setHoverId(id);
          const pt = hit.point.clone();
          pt.y += 1.4;
          pt.project(this.camera);
          this.hooks.onHover?.(id, { x: (pt.x * 0.5 + 0.5) * r.width, y: (-pt.y * 0.5 + 0.5) * r.height });
        } else if (st.hoverSource === "pad") {
          st.hoverSource = null;
          this.setHoverId(null);
          this.hooks.onHover?.(null, null);
        }
      }
    } else if (st.hoverSource === "pad") {
      st.hoverSource = null;
      this.setHoverId(null);
      this.hooks.onHover?.(null, null);
    }

    // 相机
    if (this.camTween) {
      const tw = this.camTween;
      const p = clamp((now - tw.t0) / tw.dur, 0, 1);
      const e = easeInOut(p);
      this.camera.position.lerpVectors(tw.fp, tw.tp, e);
      this.controls.target.lerpVectors(tw.ft, tw.tt, e);
      this.camera.lookAt(this.controls.target);
      if (p >= 1) {
        this.camTween = null;
        if (!st.riding) this.controls.enabled = true;
        if (tw.after) tw.after();
      }
    } else if (st.riding) {
      const fp = st.rideView !== "overview";
      const tg = this.ridePose();
      if (fp) {
        // 第一人称：位置紧跟车头不滞后（高速也不穿帮），仅切视角时做 0.6s 俯冲过渡
        let blend = 1;
        if (this.fpFrom) {
          blend = clamp((now - this.fpBlendT) / 640, 0, 1);
          if (blend >= 1) this.fpFrom = null;
        }
        const e = easeInOut(blend);
        if (this.fpFrom) {
          this.camera.position.lerpVectors(this.fpFrom.pos, tg.pos, e);
          this.controls.target.lerpVectors(this.fpFrom.look, tg.look, e);
        } else {
          this.camera.position.copy(tg.pos);
          this.controls.target.lerp(tg.look, 1 - Math.exp(-dt * 16));
        }
        this.camera.lookAt(this.controls.target);
      } else {
        const k = 1 - Math.exp(-dt * 3.2);
        this.camera.position.lerp(tg.pos, k);
        this.controls.target.lerp(tg.look, 1 - Math.exp(-dt * 4));
        this.camera.lookAt(this.controls.target);
      }
      const wantFov = fp ? 62 : 38;
      const nf = this.camera.fov + (wantFov - this.camera.fov) * (1 - Math.exp(-dt * 4.6));
      if (Math.abs(nf - this.camera.fov) > 0.005) {
        this.camera.fov = nf;
        this.camera.updateProjectionMatrix();
      }
    } else if (this.controls.enabled) {
      this.controls.update();
    }

    this.updatePins();
    this.renderer.render(this.scene, this.camera);
  }
}