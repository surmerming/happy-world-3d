import { tr } from "../../locale";
import { obscured } from "../realm/landmarks";
/* 设施标签：CSS2D 标签构建与 LOD / 避让 / 隐藏策略。 */
import { districtNames, regions } from "../realm/districts";
import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { ParkConfig } from "../../core/types";
import { garden, gardenSpan } from "../garden/pose";

// Clock, waves, snowflake, cloud, volcano, fir, candy and blossom.
const districtPaths: Record<(typeof regions)[number][0], string> = {
  gate: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2",
  lighthouse: "M2 9q2.5-5 5 0t5 0 5 0 5 0 M2 16q2.5-5 5 0t5 0 5 0 5 0",
  polar_world: "M12 2v20 M3 7l18 10 M3 17L21 7 M9 4l3 3 3-3 M9 20l3-3 3 3",
  cable_east: "M7 19a5 5 0 1 1 0-10 6 6 0 0 1 12 2 4 4 0 0 1-1 8Z",
  jungle_coaster:
    "M2 20 9 8h6l7 12Z M7 13l4 1 2-3 4 3 M12 4V2 M6 5 4 3 M18 5l2-2",
  treehouse: "M12 2 5 11h3l-5 7h18l-5-7h3Z M12 18v4",
  cheer_playland:
    "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M7 12 2 8v8Z M17 12l5-4v8Z",
  kitty:
    "M12 7C7-3 1 7 7 10-3 11 3 21 9 16 6 24 18 24 15 16 21 21 27 11 17 10 23 7 17-3 12 7Z M12 12h.1",
};

export interface LabelRecord {
  el: HTMLButtonElement;
  anchor: THREE.Vector3;
}

export interface LabelHooks {
  onPick(id: string, fromLabel: boolean): void;
  waitMinutes(id: string): number | undefined;
  onHover(id: string | null): void;
  /** 双击标题直接进入内部，跳过详情介绍 */
  onEnter?(id: string): void;
}

/** 标签挂在 Blender 导出的 anchor_{id} 空物体坐标上（CSS2DRenderer） */
export function buildLabels(
  scene: THREE.Scene,
  config: ParkConfig,
  anchors: Map<string, THREE.Vector3>,
  labels: Map<string, LabelRecord>,
  hooks: LabelHooks,
): void {
  let pending = 0;
  for (const f of config.facilities) {
    const anchor = anchors.get(f.id);
    if (!anchor) continue;
    const cat = config.categories[f.category];
    const el = document.createElement("button");
    el.type = "button";
    el.className = "poi-label";
    el.dataset.id = f.id;
    if (garden) {
      const region = regions.find(([id]) => id === f.id);
      if (region) {
        el.insertAdjacentHTML(
          "afterbegin",
          `<svg class="district-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${districtPaths[region[0]]}"/></svg>`,
        );
        el.style.setProperty(
          "--zone",
          "#" + region[3].toString(16).padStart(6, "0"),
        );
      }
    }
    el.style.setProperty("--cat", cat?.color ?? "#ff7a6b");
    el.insertAdjacentHTML(
      "beforeend",
      `<span class="poi-dot"></span><span class="poi-text"><b>${f.name}</b><i>${f.nameEn}</i></span>`,
    );
    if (garden) {
      const title = document.createElement("strong");
      title.textContent = districtNames.get(f.id) ?? "";
      title.style.pointerEvents = "none";
      el.append(title);
      const preview = document.createElement("span");
      preview.className = "place-preview";
      preview.id = "preview-" + f.id;
      preview.role = "tooltip";
      el.setAttribute("aria-describedby", preview.id);
      const heading = document.createElement("span");
      const summary = document.createElement("span");
      summary.textContent = f.summary;
      preview.append(heading, summary);
      el.append(preview);
      const describe = () => {
        const minutes = hooks.waitMinutes(f.id);
        const place = el.classList.contains("zone") ? f.name : cat.name;
        heading.textContent =
          minutes == null
            ? place
            : place +
              tr(
                ` · 模拟等候约 ${minutes} 分钟`,
                ` · Simulated wait ~${minutes} min`,
              );
      };
      el.addEventListener("pointerenter", describe);
      el.addEventListener("focus", describe);
    }

    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      clearTimeout(pending);
      if (ev.detail > 1) return;
      // Keep the target still while the browser resolves a double click.
      if (el.classList.contains("zone") && ev.detail === 1) {
        pending = window.setTimeout(() => hooks.onPick(f.id, true), 260);
      } else hooks.onPick(f.id, true);
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      clearTimeout(pending);
      hooks.onEnter?.(f.id);
    });
    el.addEventListener("pointerenter", () => hooks.onHover(f.id));
    el.addEventListener("pointerleave", () => hooks.onHover(null));
    const obj = new CSS2DObject(el);
    obj.position.copy(anchor).add(new THREE.Vector3(0, 1.4, 0));
    obj.center.set(0.5, 1.0);
    scene.add(obj);
    labels.set(f.id, { el, anchor: obj.position.clone() });
  }
}

export interface LabelLodArgs {
  labels: Map<string, LabelRecord>;
  filteredPlaces: Set<string> | null;
  selectedId: string | null;
  camera: THREE.PerspectiveCamera;
  proj: THREE.Vector3;
  container: HTMLElement;
  distance: number;
}

// Priority is independent of the facility data order. Always place a search hit first.
const landmarks = [
  "tide_eye",
  ...districtNames.keys(),
  "center_lake",
  "flower_wheel",
  "river_rafting",
];
const regional = [
  ...landmarks,
  "savanna",
  "cable_west",
  "treehouse",
  "kitty",
  "wetlands",
  "aquarium",
  "balloon",
  "dolphin_theater",
  "cinema_5d",
  "petting_zoo",
  "forest",
  "kids_driving_school",
];

type Bounds = Pick<DOMRect, "left" | "right" | "top" | "bottom">;

export function updateLabelLod(args: LabelLodArgs): void {
  const { labels, selectedId, camera, proj, container } = args;
  const cam = camera.position;
  const narrow = window.innerWidth <= 820;
  const width = container.clientWidth,
    height = container.clientHeight;
  const balloon = labels.get("balloon");
  const nearBalloon =
    selectedId === "balloon" && balloon && cam.distanceTo(balloon.anchor) < 150;
  const occupied: Bounds[] = [];
  // Compare the visible span with the initial garden framing, including portrait screens.
  const span =
    2 * args.distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const scale = span / gardenSpan(camera.aspect);
  const tier =
    args.filteredPlaces || !garden || scale < 0.63
      ? null
      : scale >= 0.9
        ? landmarks
        : regional;
  const order = new Set([
    ...(selectedId ? [selectedId] : []),
    ...(garden ? regional : []),
    ...labels.keys(),
  ]);
  const candidates = [];
  camera.updateMatrixWorld();
  for (const id of order) {
    const l = labels.get(id);
    if (!l) continue;
    const d = cam.distanceTo(l.anchor);
    if (garden)
      l.el.classList.toggle(
        "zone",
        tier === landmarks && districtNames.has(id),
      );
    l.el.classList.toggle("far", d > 275);
    l.el.classList.toggle("near", d < 150);
    candidates.push({ id, l, d });
  }
  // Read sizes together after CSS2DRenderer has attached and projected the buttons.
  for (const el of document.querySelectorAll(
    ".topbar, .zoom-ctl, .exp-dock, #legend, #detail.open",
  )) {
    occupied.push(el.getBoundingClientRect());
  }
  const sizes = candidates.map(({ l }) => [
    l.el.offsetWidth,
    l.el.offsetHeight,
  ]);
  for (const [index, { id, l, d }] of candidates.entries()) {
    const [w, h] = sizes[index];
    let hide =
      !w ||
      (garden &&
        id !== selectedId &&
        ((args.filteredPlaces && !args.filteredPlaces.has(id)) ||
          (tier && !tier.includes(id)) ||
          (tier !== landmarks && obscured(cam, l.anchor, id)) ||
          selectedId === "lighthouse" ||
          selectedId === "tide_eye" ||
          (selectedId === "ocean_wonder" && narrow && id === "center_lake") ||
          ((selectedId === "ocean_wonder" || selectedId === "polar_world") &&
            id.startsWith("ridge_")) ||
          (selectedId === "kitty" &&
            cam.distanceTo(labels.get("kitty")!.anchor) < 220) ||
          selectedId === "treehouse" ||
          selectedId?.startsWith("ridge_") ||
          selectedId === "zipline" ||
          selectedId === "alpine_slide" ||
          (id === "ridge_view" && d > 240) ||
          nearBalloon ||
          (selectedId === "river_rafting" &&
            ["underwater_restaurant", "beluga_theater"].includes(id)) ||
          (selectedId === "beluga_theater" && id === "river_rafting")));
    if (!hide) {
      proj.copy(l.anchor).project(camera);
      const anchorX = ((1 + proj.x) * width) / 2;
      const zone = tier === landmarks && districtNames.has(id);
      // Edge districts can slide inward while their anchor remains on screen.
      const x =
        (zone || args.filteredPlaces) && Math.abs(proj.x) <= 1
          ? THREE.MathUtils.clamp(anchorX, w / 2 + 8, width - w / 2 - 8)
          : anchorX;
      const y = ((1 - proj.y) * height) / 2;
      const pitch = h + 9;
      const offsets = zone
        ? [0, -pitch, pitch, -2 * pitch, 2 * pitch]
        : id === "center_lake" && d > 150
          ? [-pitch, 0, pitch]
          : [0, -pitch, pitch];
      const left = x - w / 2 - 7,
        right = x + w / 2 + 7;
      if (zone) {
        // Try the nearest free edge between neighbouring labels on compact maps.
        for (const r of occupied) {
          if (left >= r.right || right <= r.left) continue;
          for (const dy of [r.top - y - 5, r.bottom - y + h + 5]) {
            if (Math.abs(dy) <= pitch * 2) offsets.push(dy);
          }
        }
        offsets.sort((a, b) => Math.abs(a) - Math.abs(b));
      }
      hide = true;
      if (left >= 0 && right <= width && Math.abs(proj.z) <= 1) {
        for (const delta of offsets) {
          const bottom = y + delta + 4,
            top = y + delta - h - 4;
          if (
            top < 0 ||
            bottom > height ||
            occupied.some(
              (r) =>
                left < r.right &&
                right > r.left &&
                top < r.bottom &&
                bottom > r.top,
            )
          )
            continue;
          occupied.push({ left, right, top, bottom });
          l.el.style.translate = x - anchorX + "px " + delta + "px";
          if (garden) {
            // Keep the floating preview inside the stage without moving its click target.
            const half = Math.min(112, width / 2 - 8);
            l.el.style.setProperty(
              "--preview-shift",
              THREE.MathUtils.clamp(x, half + 8, width - half - 8) - x + "px",
            );
            l.el.classList.toggle("preview-below", top < 150);
          }
          hide = false;
          break;
        }
      }
    }
    if (l.el.tabIndex !== (hide ? -1 : 0)) l.el.tabIndex = hide ? -1 : 0;
    l.el.classList.toggle("hide", hide);
  }
}
