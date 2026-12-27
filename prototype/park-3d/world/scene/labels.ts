/* 设施标签：CSS2D 标签构建与 LOD / 避让 / 隐藏策略。 */
import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { ParkConfig } from "../../core/types";
import { garden } from "../garden";

export interface LabelRecord {
  el: HTMLButtonElement;
  anchor: THREE.Vector3;
  cn: number;
  en: number;
}

export interface LabelHooks {
  onPick(id: string, fromLabel: boolean): void;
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
  for (const f of config.facilities) {
    const anchor = anchors.get(f.id);
    if (!anchor) continue;
    const cat = config.categories[f.category];
    const el = document.createElement("button");
    el.type = "button";
    el.className = "poi-label";
    el.dataset.id = f.id;
    el.style.setProperty("--cat", cat?.color ?? "#ff7a6b");
    el.innerHTML = `<span class="poi-dot"></span><span class="poi-text"><b>${f.name}</b><i>${f.nameEn}</i></span>`;
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (ev.detail > 1) return;
      hooks.onPick(f.id, true);
    });
    el.addEventListener("dblclick", (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      hooks.onEnter?.(f.id);
    });
    el.addEventListener("pointerenter", () => hooks.onHover(f.id));
    el.addEventListener("pointerleave", () => hooks.onHover(null));
    const obj = new CSS2DObject(el);
    obj.position.copy(anchor).add(new THREE.Vector3(0, 1.4, 0));
    obj.center.set(0.5, 1.0);
    scene.add(obj);
    labels.set(f.id, { el, anchor: obj.position.clone(), cn: f.name.length, en: f.nameEn.length });
  }
}

export interface LabelLodArgs {
  labels: Map<string, LabelRecord>;
  selectedId: string | null;
  camera: THREE.PerspectiveCamera;
  proj: THREE.Vector3;
  container: HTMLElement;
}

export function updateLabelLod(args: LabelLodArgs): void {
  const { labels, selectedId, camera, proj, container } = args;
  const cam = camera.position;
  const narrow = window.innerWidth <= 820;
  const width = container.clientWidth,
    height = container.clientHeight;
  const occupied: { x: number; y: number; r: number }[] = [];
  camera.updateMatrixWorld();
  for (const [id, l] of labels) {
    const d = cam.distanceTo(l.anchor);
    l.el.classList.toggle("far", d > 275);
    l.el.classList.toggle("near", d < 150);
    let hide = false;
    // 小屏上贴近左右边缘的标签会被裁切，直接隐藏保持画面干净
    if (narrow && !hide) {
      proj.copy(l.anchor).project(camera);
      if (proj.x < -0.78 || proj.x > 0.78 || proj.y < -0.72) hide = true;
    }
    if (
      garden &&
      narrow &&
      d > 1000 &&
      !["gate", "polar_world", "center_lake", "jungle_coaster", "river_rafting", "dolphin_theater", "cinema_5d", "wetlands"].includes(id)
    )
      hide = true;
    if (!hide) {
      const w = width,
        h = height;
      proj.copy(l.anchor).project(camera);
      const x = ((1 + proj.x) * w) / 2;
      const y = ((1 - proj.y) * h) / 2;
      const r = Math.max(18 + l.cn * (narrow ? 5 : 6), narrow ? 0 : 15 + l.en * 2.35);
      const pitch = narrow ? 27 : 34;
      const offset = [0, -pitch, pitch].find(
        (delta) =>
          y + delta > pitch + (x < w * 0.23 || x > w * 0.59 ? 62 : 0) &&
          y + delta < h - 4 &&
          !occupied.some((rect) => Math.abs(rect.x - x) < r + rect.r && Math.abs(rect.y - y - delta) < pitch),
      );
      if (offset === undefined || x < r || x > w - r || Math.abs(proj.z) > 1) hide = true;
      else {
        l.el.style.translate = "0 " + offset + "px";
        occupied.push({ x, y: y + offset, r });
      }
    }
    if (l.el.tabIndex !== (hide ? -1 : 0)) l.el.tabIndex = hide ? -1 : 0;
    l.el.classList.toggle("hide", hide);
  }
}