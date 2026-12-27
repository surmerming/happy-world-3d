/* 缩放按钮、标注开关与全局键盘快捷键。 */
import type { InteriorScene } from "../interiors";
import type { ParkScene } from "../world/scene";
import { $ } from "./dom";

export interface ControlDeps {
  stage: HTMLElement;
  detail: HTMLElement;
  getWorld(): ParkScene | null;
  getInterior(): InteriorScene | null;
  closeDetail(): void;
}

export function setupControls(deps: ControlDeps): void {
  const { stage, detail } = deps;

  const sunset = $("sunset");
  sunset.addEventListener("click", () => {
    const world = deps.getWorld();
    if (!world) return;
    const evening = sunset.getAttribute("aria-pressed") !== "true";
    world.setSunset(evening);
    sunset.setAttribute("aria-pressed", String(evening));
    sunset.title = evening ? "切换到白天" : "切换到夕阳";
  });
  const labelsToggle = $("labelsToggle");
  labelsToggle.addEventListener("click", () => {
    const hidden = stage.classList.toggle("labels-off");
    labelsToggle.setAttribute("aria-pressed", String(!hidden));
    labelsToggle.title = hidden ? "显示景点标注" : "隐藏景点标注";
  });
  $("zoomIn").addEventListener("click", () => deps.getWorld()?.zoomBy(0.82));
  $("zoomOut").addEventListener("click", () => deps.getWorld()?.zoomBy(1.22));
  $("zoomReset").addEventListener("click", () => {
    const world = deps.getWorld();
    if (world) world.resetView();
  });

  window.addEventListener("keydown", (ev) => {
    if (document.querySelector("dialog[open]")) return;
    if (ev.key === "Escape") {
      const interior = deps.getInterior();
      if (interior) interior.exit();
      else if (detail.classList.contains("open")) deps.closeDetail();
      return;
    }
    if (deps.getInterior()) return;
    if (ev.key === "r" || ev.key === "R") deps.getWorld()?.resetView();
  });
}
