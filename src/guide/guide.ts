// @ts-nocheck
/* 3D 导览图交互控制器：详情面板、展区总览、搜索、小火车播报与站点、视角切换 */
import { ZooWorld } from "./world";
import { TERRITORIES, TERR_BY_ID, ZONE_BY_ID } from "./scene";
import { ANIMALS, ZONES } from "./data";
import {
  TERR_DESC_EN,
  ZONE_INTRO_EN,
  ZONE_INTRO_ZH,
  tx,
} from "./text";
import { photo } from "../catalog";

export interface GuideOptions {
  lang: number;
  onVisit: (animalId: number) => void;
  onOpenCatalog: () => void;
}

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );

export function mountGuide(root: HTMLElement, opts: GuideOptions) {
  const $ = (id) => root.querySelector("#" + id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const photoUrl = (key, large = false) => photo(ANIMALS[key].id, large);

  let lang = opts.lang ? 1 : 0;
  const L = (key, vars) => tx(lang, key, vars);
  const tName = (obj) => (lang ? obj.zh : obj.en || obj.zh);
  const stName = (st) => (lang ? st.zh : st.en || st.zh);
  const descOf = (t) => (lang ? t.desc : TERR_DESC_EN[t.id] || t.desc);
  const zoneIntroOf = (z) =>
    lang ? ZONE_INTRO_ZH[z.id] || "" : ZONE_INTRO_EN[z.id] || "";
  const listSep = () => (lang ? "、" : ", ");

  const stage = $("stage");
  const detail = $("detail");
  const tip = $("tip");
  const searchInput = $("search");
  const searchResults = $("searchResults");
  const nar = $("narration");
  const dock = $("trainDock");
  const btn = $("trainBtn");
  const btnLabel = $("trainBtnLabel");

  let world = null;
  let disposed = false;
  let loadingTimer = 0;
  let hintTimer = 0;
  const uiState = { selected: null, highlightAnimal: null, view: null };
  let activeZone = null;

  /* ================= 静态文案与列表 ================= */
  function applyStaticTexts() {
    $("brandTitle").textContent = L("brandTitle");
    $("brandSub").textContent = L("brandSub");
    searchInput.placeholder = L("searchPlaceholder");
    $("guideBook").setAttribute("aria-label", L("catalog"));
    $("guideBook").title = L("catalog");
    $("guideBookText").textContent = L("catalog");
    $("guideLang").setAttribute("aria-label", L("switchLang"));
    $("guideLang").title = L("switchLang");
    $("legendTitle").textContent = L("legendTitle");
    $("legendToggle").textContent = $("legend").classList.contains("collapsed")
      ? L("legendExpand")
      : L("legendCollapse");
    $("legendTrainKey").textContent = L("legendTrainKey");
    $("legendWalkKey").textContent = L("legendWalkKey");
    $("hint").textContent = L("hint");
    const zoomLabels = {
      zoomIn: "zoomIn",
      zoomOut: "zoomOut",
      zoomReset: "zoomReset",
      autoRotate: "autoRotate",
    };
    for (const id of Object.keys(zoomLabels)) {
      const label = L(zoomLabels[id]);
      $(id).setAttribute("aria-label", label);
      $(id).title = label;
    }
    $("viewSwitch").setAttribute("aria-label", L("viewGroupAria"));
    const fpBtn = $("viewSwitch").querySelector('button[data-view="fp"]');
    fpBtn.title = L("viewFpTt");
    $("viewFpLabel").textContent = L("viewFp");
    const ovBtn = $("viewSwitch").querySelector('button[data-view="overview"]');
    ovBtn.title = L("viewOvTt");
    $("viewOvLabel").textContent = L("viewOv");
    const loadFailed = $("loading").classList.contains("error");
    $("loadingTitle").textContent = loadFailed ? L("loadingError") : L("loadingTitle");
    $("loadingSub").textContent = loadFailed ? "" : L("loadingSub");
    $("tdPlay").setAttribute("aria-label", train.paused ? L("dockResume") : L("dockPlay"));
    $("tdSpeed").setAttribute("aria-label", L("dockSpeed"));
    $("tdExit").setAttribute("aria-label", L("dockExit"));
    $("stage").setAttribute("aria-label", lang ? "动物园 3D 导览地图" : "3D zoo guide map");
    $("trainBtnLabel").textContent = train.riding ? L("trainStop") : L("trainStart");
  }

  function markLegendZone(zoneId) {
    activeZone = zoneId || null;
    $("legendList")
      .querySelectorAll(".legend-row")
      .forEach((r) =>
        r.classList.toggle("active", r.dataset.zone === activeZone),
      );
  }

  function renderLegend() {
    const list = $("legendList");
    list.innerHTML = "";
    ZONES.forEach((z) => {
      const row = document.createElement("button");
      row.className = "legend-row";
      row.type = "button";
      row.dataset.zone = z.id;
      const count = z.territories.reduce((n, t) => n + t.animals.length, 0);
      row.innerHTML = `<i style="background:${z.color}"></i><span>${esc(tName(z))}</span><b>${esc(L("legendRowMeta", { t: z.territories.length, a: count }))}</b>`;
      row.addEventListener("mouseenter", () => world?.setDimZone(z.id));
      row.addEventListener("mouseleave", () => world?.setDimZone(null));
      row.addEventListener("click", () => showZone(z.id));
      list.appendChild(row);
    });
    markLegendZone(activeZone);
  }

  /* ================= 悬停提示 ================= */
  function panelShiftX() {
    return detail.classList.contains("open") && window.innerWidth > 820 ? 203 : 0;
  }
  function hoverTerritory(id, pt) {
    if (!id || !pt) {
      tip.classList.remove("show");
      return;
    }
    const t = TERR_BY_ID.get(id);
    if (!t) return;
    const names = t.animals.map((k) => tName(ANIMALS[k])).join(listSep());
    const zone = ZONE_BY_ID.get(t.zone);
    tip.innerHTML = `<b>${esc(tName(t))}</b><span>${esc(names)} · ${esc(tName(zone))}</span>`;
    const rect = stage.getBoundingClientRect();
    tip.style.left = clamp(pt.x, 130, rect.width - 130) + "px";
    tip.style.top = Math.max(72, pt.y) + "px";
    tip.classList.add("show");
  }

  /* ================= 详情面板 ================= */
  function nearestStation(t) {
    let best = null,
      bd = Infinity;
    world.track.stations.forEach((s) => {
      const d = (s.mapX - t.x) ** 2 + (s.mapY - t.y) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    });
    return best ? stName(best) : lang ? "入口总站" : "Main Station";
  }
  function neighborsOf(t) {
    return TERRITORIES.filter((o) => o.id !== t.id)
      .map((o) => ({
        o,
        gap: Math.hypot((o.x - t.x) / (o.rx + t.rx), (o.y - t.y) / (o.ry + t.ry)),
      }))
      .sort((a, b) => a.gap - b.gap)
      .slice(0, 4)
      .map((x) => x.o);
  }

  function renderTerritory(t, highlightKey) {
    const zone = ZONE_BY_ID.get(t.zone);
    const hero = photoUrl(t.animals[0], true);
    const cards = t.animals
      .map((k) => {
        const a = ANIMALS[k];
        const tag = t.built
          ? L("tagBuilt")
          : lang
            ? zone.zh.replace("乐园", "")
            : zone.en;
        return `<button class="animal-card" data-key="${k}" type="button" aria-label="${esc(L("openExhibit", { a: tName(a) }))}"${highlightKey === k ? ' style="border-color:#c07a26;background:#fbf1d8"' : ""}>
          <img src="${photoUrl(k)}" alt="${esc(tName(a))}" loading="lazy" />
          <div><strong>${esc(tName(a))}</strong><span>${esc(lang ? a.en : a.zh)}</span></div>
          <span class="ac-go"><span class="ac-tag">${esc(tag)}</span><em class="ac-arrow">›</em></span>
        </button>`;
      })
      .join("");
    const targetKey = t.animals[0];
    const enterLabel = t.built
      ? L("enterPanda")
      : L("enterExhibit", { a: tName(ANIMALS[targetKey]) });
    const meta = lang
      ? `${t.en} · ${t.animals.length} 种动物`
      : `${t.animals.length} species · ${t.zh}`;
    detail.innerHTML = `
      <div class="detail-hero">
        <img class="dh-bg" src="${hero}" alt="" />
        <div class="dh-top">
          <span class="dh-chip" style="color:${zone.color}">${esc(lang ? `${zone.zh} · ${zone.en}` : zone.en)}</span>
          <button class="dh-close" id="btnClose" type="button" aria-label="${esc(L("close"))}">✕</button>
        </div>
        <div class="dh-title">
          <h2>${esc(tName(t))}${t.built ? `<span style="font-size:12px;font-family:var(--sans);background:#f2c351;color:#5a3808;padding:3px 9px;border-radius:99px;letter-spacing:0.04em">${esc(L("builtBadge"))}</span>` : ""}</h2>
          <p>${esc(meta)}</p>
        </div>
      </div>
      <div class="detail-body">
        <p class="desc">${esc(descOf(t))}</p>
        <div class="sec-label">${esc(L("terrMembers", { n: t.animals.length }))}</div>
        <div class="animal-grid">${cards}</div>
        <div class="sec-label">${esc(L("terrNbr"))}</div>
        <div class="nbr-row">${neighborsOf(t)
          .map(
            (o) =>
              `<button class="nbr-chip" data-nbr="${o.id}" type="button"><img src="${photoUrl(o.animals[0])}" alt="" loading="lazy" />${esc(tName(o))}</button>`,
          )
          .join("")}</div>
        <div class="detail-actions">
          <button class="btn-primary" id="btnEnter" type="button">
            <svg viewBox="0 0 24 24" fill="none"><path d="M12 3l8 4.2v8.4L12 20l-8-4.4V7.2L12 3Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 12v8M4.4 7.4 12 12l7.6-4.6" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>
            ${esc(enterLabel)}
          </button>
          <button class="btn-ghost" id="btnRide" type="button">${esc(L("rideHere", { z: tName(zone) }))}</button>
        </div>
        <div class="ride-tip">
          <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="6" width="13" height="10" rx="2.2" stroke="currentColor" stroke-width="1.8"/><path d="M17 9h2.2l1.8 3.2V16H17" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8" cy="17.4" r="1.7" fill="currentColor"/><circle cx="14" cy="17.4" r="1.7" fill="currentColor"/></svg>
          <span>${esc(L("rideTip", { z: tName(zone), s: nearestStation(t) }))}</span>
        </div>
      </div>`;
    detail.classList.add("open");
    tip.classList.remove("show");
    $("btnClose").addEventListener("click", closeDetail);
    $("btnEnter").addEventListener("click", () =>
      opts.onVisit(ANIMALS[targetKey].id),
    );
    $("btnRide").addEventListener("click", () => rideToZone(zone.id));
    detail.querySelectorAll(".animal-card").forEach((b) => {
      b.addEventListener("click", () => opts.onVisit(ANIMALS[b.dataset.key].id));
    });
    detail.querySelectorAll(".nbr-chip").forEach((b) => {
      b.addEventListener("click", () =>
        selectTerritory(b.dataset.nbr, { focus: true }),
      );
    });
  }

  function renderZone(z) {
    const terrCount = z.territories.length;
    const animalCount = z.territories.reduce((n, t) => n + t.animals.length, 0);
    const heroKey =
      z.territories.find((t) => t.built)?.animals[0] ||
      z.territories[0].animals[0];
    const items = z.territories
      .map((t) => {
        const names = t.animals.map((k) => tName(ANIMALS[k])).join(listSep());
        return `<button class="zt-item" data-id="${t.id}" type="button">
          <img src="${photoUrl(t.animals[0])}" alt="" loading="lazy" />
          <div><strong>${esc(tName(t))}${t.built ? ' <span style="font-size:10px;color:#b07818;background:#fbeec5;padding:1px 6px;border-radius:99px;vertical-align:1px">3D</span>' : ""}</strong><span>${esc(names)}</span></div>
          <em>›</em>
        </button>`;
      })
      .join("");
    const sub = lang
      ? `${z.en} · ${terrCount} 块领地 · ${animalCount} 种动物`
      : `${z.en} · ${terrCount} habitats · ${animalCount} species`;
    detail.innerHTML = `
      <div class="detail-hero">
        <img class="dh-bg" src="${photoUrl(heroKey, true)}" alt="" />
        <div class="dh-top">
          <span class="dh-chip" style="color:${z.color}">${esc(L("zoneOverview"))}</span>
          <button class="dh-close" id="btnClose" type="button" aria-label="${esc(L("close"))}">✕</button>
        </div>
        <div class="dh-title">
          <h2>${esc(tName(z))}</h2>
          <p>${esc(sub)}</p>
        </div>
      </div>
      <div class="detail-body">
        <p class="desc">${esc(zoneIntroOf(z))}</p>
        <div class="sec-label">${esc(L("zoneTerrs", { n: terrCount }))}</div>
        <div class="zone-terr-list">${items}</div>
        <div class="detail-actions">
          <button class="btn-primary" id="btnZoneRide" type="button">
            <svg viewBox="0 0 24 24" fill="none"><rect x="4" y="6" width="13" height="10" rx="2.2" stroke="currentColor" stroke-width="1.8"/><path d="M17 9h2.2l1.8 3.2V16H17" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="8" cy="17.4" r="1.7" fill="currentColor"/><circle cx="14" cy="17.4" r="1.7" fill="currentColor"/></svg>
            ${esc(L("zoneRide", { z: tName(z) }))}
          </button>
          <button class="btn-ghost" id="btnBackMap" type="button">${esc(L("backOverview"))}</button>
        </div>
      </div>`;
    detail.classList.add("open");
    tip.classList.remove("show");
    $("btnClose").addEventListener("click", closeDetail);
    $("btnBackMap").addEventListener("click", () => {
      closeDetail();
      resetView();
    });
    $("btnZoneRide").addEventListener("click", () => rideToZone(z.id));
    detail.querySelectorAll(".zt-item").forEach((b) => {
      b.addEventListener("click", () =>
        selectTerritory(b.dataset.id, { focus: true }),
      );
    });
  }

  function selectTerritory(id, o = {}) {
    const t = TERR_BY_ID.get(id);
    if (!t) return;
    uiState.selected = id;
    uiState.highlightAnimal = o.highlightAnimal || null;
    uiState.view = { kind: "territory", id };
    markLegendZone(t.zone);
    world.setDimZone(null);
    world.setSelected(id);
    renderTerritory(t, uiState.highlightAnimal);
    if (o.focus)
      world.focusTerritory(t, {
        panelShift: panelShiftX(),
        duration: o.fromMap ? 520 : 740,
      });
  }
  function showZone(zoneId, o = {}) {
    const z = ZONE_BY_ID.get(zoneId);
    if (!z) return;
    uiState.selected = null;
    uiState.highlightAnimal = null;
    uiState.view = { kind: "zone", id: zoneId };
    markLegendZone(zoneId);
    world.setDimZone(null);
    world.setSelected(null);
    renderZone(z);
    if (o.focus !== false)
      world.focusZone(z, { panelShift: panelShiftX(), duration: 800 });
  }
  function closeDetail() {
    uiState.selected = null;
    uiState.highlightAnimal = null;
    uiState.view = null;
    detail.classList.remove("open");
    markLegendZone(null);
    world?.setSelected(null);
    world?.setDimZone(null);
    tip.classList.remove("show");
  }
  function resetView() {
    closeDetail();
    world.flyOverview(640);
  }

  /* ================= 搜索 ================= */
  let searchIndex = [];
  let activeIdx = -1;
  let currentResults = [];
  function buildSearchIndex() {
    searchIndex = [];
    ZONES.forEach((z) => {
      searchIndex.push({
        kind: "zone",
        id: z.id,
        zh: z.zh,
        en: z.en,
        img: photoUrl(z.territories[0].animals[0]),
        tag: L("zoneOverview"),
        text: `${z.zh} ${z.en}`,
      });
      z.territories.forEach((t) => {
        const zName = tName(z);
        searchIndex.push({
          kind: "territory",
          id: t.id,
          zh: t.zh,
          en: t.en,
          img: photoUrl(t.animals[0]),
          tag: lang
            ? `${zName} · ${t.animals.length} species`
            : `${zName} · ${t.animals.length} 种`,
          text: `${t.zh} ${t.en} ${z.zh} ${z.en}`,
        });
        t.animals.forEach((k) => {
          const a = ANIMALS[k];
          searchIndex.push({
            kind: "animal",
            id: t.id,
            animal: k,
            zh: a.zh,
            en: a.en,
            img: photoUrl(k),
            tag: tName(t),
            text: `${a.zh} ${a.en} ${k} ${t.zh} ${t.en} ${z.zh} ${z.en}`,
          });
        });
      });
    });
  }
  function renderSearch(q) {
    const query = q.trim().toLowerCase();
    if (!query) {
      hideSearch();
      return;
    }
    const scored = [];
    searchIndex.forEach((item) => {
      const zh = item.zh.toLowerCase(),
        en = item.en.toLowerCase(),
        text = item.text.toLowerCase();
      let score = -1;
      if (zh === query || en === query) score = 100;
      else if (zh.startsWith(query) || en.startsWith(query)) score = 80;
      else if (zh.includes(query) || en.includes(query)) score = 60;
      else if (text.includes(query)) score = 40;
      if (score > 0)
        scored.push({
          item,
          score:
            score +
            (item.kind === "animal" ? 4 : item.kind === "territory" ? 2 : 0),
        });
    });
    scored.sort((a, b) => b.score - a.score);
    currentResults = scored.slice(0, 9).map((s) => s.item);
    activeIdx = currentResults.length ? 0 : -1;
    if (!currentResults.length) {
      searchResults.innerHTML = `<div class="sr-empty">${esc(L("searchEmpty", { q }))}</div>`;
    } else {
      searchResults.innerHTML = currentResults
        .map(
          (it, i) => `
        <button class="sr-item${i === 0 ? " active" : ""}" data-i="${i}" type="button">
          <img src="${it.img}" alt="" />
          <div><strong>${esc(tName(it))}</strong><span>${esc(lang ? it.en : it.zh)}</span></div>
          <em>${esc(it.tag)}</em>
        </button>`,
        )
        .join("");
      searchResults.querySelectorAll(".sr-item").forEach((b) => {
        b.addEventListener("click", () => chooseSearch(Number(b.dataset.i)));
      });
    }
    searchResults.classList.add("open");
  }
  function chooseSearch(i) {
    const it = currentResults[i];
    if (!it) return;
    hideSearch();
    searchInput.blur();
    if (it.kind === "zone") showZone(it.id);
    else
      selectTerritory(it.id, {
        focus: true,
        highlightAnimal: it.kind === "animal" ? it.animal : null,
      });
  }
  function hideSearch() {
    searchResults.classList.remove("open");
    activeIdx = -1;
  }
  searchInput.addEventListener("input", () => renderSearch(searchInput.value));
  searchInput.addEventListener("focus", () => {
    if (searchInput.value.trim()) renderSearch(searchInput.value);
  });
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!currentResults.length) return;
      activeIdx =
        (activeIdx + (e.key === "ArrowDown" ? 1 : -1) + currentResults.length) %
        currentResults.length;
      searchResults
        .querySelectorAll(".sr-item")
        .forEach((b, i) => b.classList.toggle("active", i === activeIdx));
    } else if (e.key === "Enter") {
      e.preventDefault();
      chooseSearch(activeIdx < 0 ? 0 : activeIdx);
    } else if (e.key === "Escape") {
      hideSearch();
      searchInput.blur();
    }
  });
  const onDocPointerDown = (e) => {
    if (!e.target.closest || !e.target.closest(".search-wrap")) hideSearch();
  };
  document.addEventListener("pointerdown", onDocPointerDown);

  /* ================= 小火车 ================= */
  const train = {
    riding: false,
    paused: false,
    mult: 1,
    dist: 0,
    dwell: 0,
    currentStation: null,
    nextIdx: 1,
    pending: null,
    cooldown: 0,
    activeTerr: null,
    last: 0,
    elapsed: 0,
  };
  const announced = new Set();
  let narTimer = 0;
  let narAction = null;
  let narSpec = null;
  let stations = [];
  let Ltrack = 0;
  let events = [];
  const mod = (d) => ((d % Ltrack) + Ltrack) % Ltrack;

  function renderStations() {
    $("tdStations").innerHTML = stations
      .map(
        (st) =>
          `<button class="td-st" data-st="${st.id}" type="button"><i></i><span>${esc(stName(st))}</span></button>`,
      )
      .join("");
    $("tdStations")
      .querySelectorAll(".td-st")
      .forEach((b) => {
        b.addEventListener("click", () => goToStation(b.dataset.st));
      });
  }

  function highlightRide(ids, dim, activeZoneId) {
    world.setRideHighlight(ids, dim, activeZoneId || null);
  }
  function clearHighlight() {
    world.clearRideHighlight();
  }
  function applyNarration() {
    if (!narSpec) return;
    const resolve = (v) => (typeof v === "function" ? v() : v);
    const title = resolve(narSpec.title);
    $("narKind").textContent = L(narSpec.kindKey);
    $("narTitle").textContent = title;
    $("narText").textContent = resolve(narSpec.text);
    $("narImg").src = narSpec.img;
    $("narImg").alt = title;
    narAction = narSpec.action || null;
    nar.classList.add("show");
    nar.style.pointerEvents = narAction ? "auto" : "none";
    nar.style.cursor = narAction ? "pointer" : "default";
  }
  function showNarration(spec) {
    narSpec = spec;
    applyNarration();
    clearTimeout(narTimer);
    if (!spec.sticky) narTimer = setTimeout(hideNarration, 3800);
  }
  function hideNarration() {
    narSpec = null;
    nar.classList.remove("show");
    nar.style.pointerEvents = "none";
  }
  nar.addEventListener("click", () => {
    if (narAction) narAction();
  });

  function setDock() {
    const kind = train.paused
      ? L("dockPaused")
      : train.dwell > 0
        ? L("dockDwell")
        : L("dockMoving");
    $("tdKind").textContent = kind;
    if (train.dwell > 0 && train.currentStation) {
      const st = train.currentStation;
      const z = st.zone ? ZONE_BY_ID.get(st.zone) : null;
      $("tdNow").textContent = stName(st);
      $("tdSub").textContent = z
        ? L("dockHopOff", { z: tName(z) })
        : L("dockStart");
    } else if (train.activeTerr) {
      const t = TERR_BY_ID.get(train.activeTerr);
      const z = ZONE_BY_ID.get(t.zone);
      $("tdNow").textContent = L("dockPassing", { t: tName(t) });
      $("tdSub").textContent = L("dockBetween", {
        z: tName(z),
        a: t.animals.map((k) => tName(ANIMALS[k])).join(listSep()),
      });
    } else {
      $("tdNow").textContent = L("dockRiding");
      $("tdSub").textContent = L("dockNext", {
        s: stName(stations[train.nextIdx]),
      });
    }
    $("tdPlay").innerHTML = train.paused
      ? '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5l12 7-12 7V5Z"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
    $("tdPlay").setAttribute("aria-label", train.paused ? L("dockResume") : L("dockPlay"));
    $("tdSpeed").textContent = `${train.mult}×`;
    const cur = mod(train.dist);
    $("tdStations")
      .querySelectorAll(".td-st")
      .forEach((b) => {
        const st = stations.find((s) => s.id === b.dataset.st);
        const active =
          train.dwell > 0 &&
          train.currentStation &&
          train.currentStation.id === st.id;
        const passed = st.d <= cur + 2;
        b.classList.toggle("active", !!active);
        b.classList.toggle("passed", passed && !active);
      });
  }

  function broadcast(ev) {
    const t = TERR_BY_ID.get(ev.id);
    if (!t) return;
    train.activeTerr = t.id;
    train.cooldown = 1500;
    highlightRide([t.id], true, null);
    showNarration({
      kindKey: "onBoardPass",
      title: () => `${tName(t)} · ${lang ? t.en : t.zh}`,
      text: () =>
        L("passText", {
          names: t.animals.map((k) => tName(ANIMALS[k])).join(listSep()),
          desc: descOf(t),
        }),
      img: photoUrl(t.animals[0]),
      action: () => {
        stopTrain();
        selectTerritory(t.id, { focus: true });
      },
    });
    setDock();
  }

  function onStation(st) {
    train.currentStation = st;
    train.activeTerr = null;
    train.pending = null;
    train.cooldown = 700;
    const z = st.zone ? ZONE_BY_ID.get(st.zone) : null;
    const ids = z ? z.territories.map((t) => t.id) : [];
    highlightRide(ids, false, st.zone);
    const img = z
      ? photoUrl(
          (z.territories.find((t) => t.built) || z.territories[0]).animals[0],
          true,
        )
      : photoUrl("giant-panda", true);
    showNarration({
      kindKey: "onBoardStop",
      title: () => `${stName(st)} · ${lang ? st.en : st.zh}`,
      text: () => {
        const zz = st.zone ? ZONE_BY_ID.get(st.zone) : null;
        if (!zz) return L("arriveMain");
        return L("arriveZone", {
          names: zz.territories.map((t) => tName(t)).join(listSep()),
        });
      },
      img,
      action: () => alight(),
      sticky: true,
    });
    setDock();
  }

  function processCrossed(prev, cur) {
    const wrapped = cur < prev;
    const hit = [];
    for (const ev of events) {
      if (announced.has(ev.id)) continue;
      const ok = wrapped ? ev.d > prev || ev.d <= cur : ev.d > prev && ev.d <= cur;
      if (ok) hit.push(ev);
    }
    if (wrapped) {
      announced.clear();
      for (const ev of events) if (ev.d <= cur) announced.add(ev.id);
    }
    hit.forEach((ev) => {
      announced.add(ev.id);
      train.pending = ev;
    });
  }

  function startTrain() {
    if (train.riding) return;
    closeDetail();
    train.riding = true;
    train.paused = false;
    train.mult = 1;
    train.dist = stations[0].d;
    train.nextIdx = 1;
    train.dwell = 1400;
    train.activeTerr = null;
    train.pending = null;
    train.cooldown = 0;
    train.last = 0;
    announced.clear();
    world.setRiding(true);
    world.setTrainPose(train.dist, false, train.elapsed, 0);
    world.beginChase();
    dock.classList.add("open");
    btn.classList.add("riding");
    btnLabel.textContent = L("trainStop");
    onStation(stations[0]);
    setDock();
    $("hint").classList.remove("show");
  }
  function stopTrain() {
    train.riding = false;
    train.paused = false;
    train.dwell = 0;
    train.currentStation = null;
    train.activeTerr = null;
    train.pending = null;
    world.setRiding(false);
    dock.classList.remove("open");
    btn.classList.remove("riding");
    btnLabel.textContent = L("trainStart");
    hideNarration();
    clearTimeout(narTimer);
    clearHighlight();
    syncViewSwitch("fp");
    world.flyOverview(700);
    setDock();
  }
  function alight() {
    const st = train.currentStation;
    stopTrain();
    if (st && st.zone) showZone(st.zone, { focus: true });
    else resetView();
  }
  function goToStation(id) {
    const idx = stations.findIndex((s) => s.id === id);
    if (idx < 0) return;
    if (!train.riding) {
      startTrain();
      train.dwell = 0;
      hideNarration();
    }
    train.paused = false;
    train.dist = stations[idx].d;
    train.nextIdx = (idx + 1) % stations.length;
    train.dwell = 1700;
    train.activeTerr = null;
    train.pending = null;
    announced.clear();
    for (const ev of events) if (ev.d <= mod(train.dist)) announced.add(ev.id);
    world.setTrainPose(train.dist, false, train.elapsed, 0);
    world.beginChase();
    onStation(stations[idx]);
    setDock();
  }
  function rideToZone(zoneId) {
    const st = stations.find((s) => s.zone === zoneId);
    if (!st) return;
    closeDetail();
    goToStation(st.id);
  }
  function toggleTrain() {
    if (train.riding) stopTrain();
    else startTrain();
  }
  function handleStationPin(id) {
    const st = stations.find((s) => s.id === id);
    if (train.riding) {
      if (st) goToStation(id);
      return;
    }
    if (id === "main") startTrain();
    else if (st && st.zone) showZone(st.zone);
  }

  btn.addEventListener("click", toggleTrain);
  $("tdExit").addEventListener("click", stopTrain);
  $("tdPlay").addEventListener("click", () => {
    train.paused = !train.paused;
    if (train.paused) $("tdKind").textContent = L("dockPaused");
    setDock();
  });
  $("tdSpeed").addEventListener("click", () => {
    train.mult = train.mult === 1 ? 2 : train.mult === 2 ? 4 : 1;
    setDock();
  });

  /* ================= 小火车视角切换 ================= */
  function syncViewSwitch(mode) {
    const active = mode === "overview" ? "overview" : "fp";
    $("viewSwitch")
      .querySelectorAll("button")
      .forEach((b) => {
        const on = b.dataset.view === active;
        b.classList.toggle("on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
  }
  function setRideView(mode) {
    if (!train.riding) return;
    world.setRideView(mode);
    syncViewSwitch(mode);
    hideNarration();
  }
  $("viewSwitch")
    .querySelectorAll("button")
    .forEach((b) => {
      b.addEventListener("click", () => setRideView(b.dataset.view));
    });

  /* ================= 全局键盘 ================= */
  function onDocKeydown(e) {
    const typing = /INPUT|TEXTAREA/.test(
      (document.activeElement && document.activeElement.tagName) || "",
    );
    if (e.key === "Escape") {
      if (detail.classList.contains("open")) closeDetail();
      else hideSearch();
    }
    if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      searchInput.focus();
    }
    if (train.riding && !typing) {
      if (e.key === " ") {
        e.preventDefault();
        train.paused = !train.paused;
        setDock();
      } else if (e.key === "v" || e.key === "V") {
        e.preventDefault();
        setRideView(world.state.rideView === "fp" ? "overview" : "fp");
      }
    }
  }
  document.addEventListener("keydown", onDocKeydown);

  /* ================= 搭建 3D 世界 ================= */
  try {
    world = new ZooWorld(stage, {
      lang,
      onHover: (id, pt) => hoverTerritory(id, pt),
      onPick: (id) => selectTerritory(id, { focus: true, fromMap: true }),
      onEmptyPick: () => {
        if (detail.classList.contains("open")) closeDetail();
      },
      onZonePick: (id) => showZone(id),
      onStationPick: (id) => handleStationPin(id),
      onAutoRotateChange: (on) => $("autoRotate").classList.toggle("on", !!on),
      onRideViewChange: (mode) => syncViewSwitch(mode),
    });
  } catch (err) {
    console.error("[guide] 3D 初始化失败", err);
    $("loading").classList.add("error");
    applyStaticTexts();
    $("loadingCard").addEventListener("click", () => location.reload());
    return {
      setLang() {},
      dispose() {
        clearTimeout(narTimer);
        clearTimeout(hintTimer);
        document.removeEventListener("pointerdown", onDocPointerDown);
        document.removeEventListener("keydown", onDocKeydown);
      },
    };
  }
  // 供自动化测试与调试查看
  window.ZooWorld3D = world;

  stations = world.track.stations;
  Ltrack = world.track.L;
  events = world.track.events;

  world.addFrame((_dtSec, now) => {
    if (!train.riding) return;
    const dt = Math.min(60, now - train.last || 16);
    train.last = now;
    train.elapsed += dt;

    if (!train.paused) {
      if (train.dwell > 0) {
        train.dwell -= dt;
        if (train.dwell <= 0) {
          train.dwell = 0;
          train.currentStation = null;
          train.activeTerr = null;
          highlightRide([], false, null);
          hideNarration();
          setDock();
        }
      } else {
        train.cooldown = Math.max(0, train.cooldown - dt);
        let adv = (Ltrack / 64000) * train.mult * dt;
        const cur = mod(train.dist);
        const st = stations[train.nextIdx];
        let ahead = st.d - cur;
        if (ahead <= 0.001) ahead += Ltrack;
        if (ahead <= adv) {
          train.dist += ahead;
          processCrossed(cur, st.d);
          train.dwell = 1650;
          train.nextIdx = (train.nextIdx + 1) % stations.length;
          onStation(st);
          adv = 0;
        } else {
          train.dist += adv;
          processCrossed(cur, mod(train.dist));
        }
        if (train.cooldown <= 0 && train.pending && train.dwell <= 0) {
          const ev = train.pending;
          train.pending = null;
          broadcast(ev);
        }
      }
    }
    const moving = !train.paused && train.dwell <= 0;
    world.setTrainPose(train.dist, moving, train.elapsed, dt / 1000);
    $("tdBar").style.width = `${((mod(train.dist) / Ltrack) * 100).toFixed(2)}%`;
  });

  /* ================= 初始化界面 ================= */
  $("zoomIn").addEventListener("click", () => world.zoomBy(1 / 1.32));
  $("zoomOut").addEventListener("click", () => world.zoomBy(1.32));
  $("zoomReset").addEventListener("click", () => resetView());
  $("autoRotate").addEventListener("click", () => {
    const on = world.toggleAutoRotate();
    $("autoRotate").classList.toggle("on", on);
  });
  $("legendToggle").addEventListener("click", () => {
    const lg = $("legend");
    lg.classList.toggle("collapsed");
    $("legendToggle").textContent = lg.classList.contains("collapsed")
      ? L("legendExpand")
      : L("legendCollapse");
  });

  applyStaticTexts();
  renderLegend();
  renderStations();
  buildSearchIndex();
  setDock();
  syncViewSwitch("fp");

  const hideHint = () => $("hint").classList.remove("show");
  stage.addEventListener("pointerdown", hideHint, { once: true });
  loadingTimer = setTimeout(() => {
    $("loading").classList.add("done");
    $("hint").classList.add("show");
    hintTimer = setTimeout(hideHint, 6500);
  }, 320);

  function setLang(next) {
    const nl = next ? 1 : 0;
    if (nl === lang) return;
    lang = nl;
    world.setLang(lang);
    applyStaticTexts();
    renderLegend();
    renderStations();
    buildSearchIndex();
    if (uiState.view?.kind === "zone") {
      const z = ZONE_BY_ID.get(uiState.view.id);
      if (z) renderZone(z);
    } else if (uiState.view?.kind === "territory") {
      const t = TERR_BY_ID.get(uiState.view.id);
      if (t) renderTerritory(t, uiState.highlightAnimal);
    }
    if (narSpec && nar.classList.contains("show")) applyNarration();
    if (searchResults.classList.contains("open"))
      renderSearch(searchInput.value);
    setDock();
    $("hint").textContent = L("hint");
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(narTimer);
    clearTimeout(hintTimer);
    clearTimeout(loadingTimer);
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onDocKeydown);
    if (window.ZooWorld3D === world) window.ZooWorld3D = null;
    world?.dispose();
    world = null;
  }

  return { setLang, dispose };
}