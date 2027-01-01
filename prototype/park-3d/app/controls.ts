import { tr } from "../locale";
/* 缩放按钮、全屏切换与全局键盘快捷键。 */
import type { InteriorScene } from "../interiors";
import type { ParkScene } from "../world/scene";
import { $ } from "./dom";

export interface ControlDeps {
  detail: HTMLElement;
  getWorld(): ParkScene | null;
  getInterior(): InteriorScene | null;
  closeDetail(): void;
}

export function setupControls(deps: ControlDeps): void {
  const { detail } = deps;

  const sunset = $("sunset");
  sunset.addEventListener("click", () => {
    const world = deps.getWorld();
    if (!world) return;
    const mode = sunset.dataset.mode === "sunset" ? "night" : sunset.dataset.mode === "night" ? "day" : "sunset";
    world.setSunset(mode === "sunset", mode === "night");
    sunset.dataset.mode = mode;
    sunset.textContent = mode === "day" ? "☀" : mode === "sunset" ? "◒" : "☾";
    sunset.setAttribute("aria-pressed", String(mode !== "day"));
    sunset.title = mode === "sunset" ? tr("切换到夜景", "Switch to night") : mode === "night" ? tr("切换到白天", "Switch to daylight") : tr("切换到夕阳", "Switch to sunset");
    sunset.setAttribute("aria-label", sunset.title);
  });
  // 全屏预览：兼容 Chrome 标准 Fullscreen API 与旧版 webkit 前缀
  const fullscreenBtn = $<HTMLButtonElement>("fullscreenBtn");
  const fsDoc = document as Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
  };
  const fsRoot = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => void;
  };
  const ICON_ENTER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>`;
  const ICON_EXIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h3a2 2 0 0 0 2-2V3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M21 16h-3a2 2 0 0 0-2 2v3" /></svg>`;
  const syncFullscreen = () => {
    const active = Boolean(document.fullscreenElement ?? fsDoc.webkitFullscreenElement);
    fullscreenBtn.innerHTML = active ? ICON_EXIT : ICON_ENTER;
    const label = active ? tr("退出全屏", "Exit fullscreen") : tr("全屏预览", "Fullscreen");
    fullscreenBtn.title = label;
    fullscreenBtn.setAttribute("aria-label", label);
    fullscreenBtn.setAttribute("aria-pressed", String(active));
    // 视口尺寸变化后通知场景重算画布与相机宽高比
    window.setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
  };
  fullscreenBtn.addEventListener("click", () => {
    const leave = () => {
      if (document.exitFullscreen) document.exitFullscreen().catch(() => undefined);
      else fsDoc.webkitExitFullscreen?.();
    };
    const enter = () => {
      if (fsRoot.requestFullscreen) fsRoot.requestFullscreen().catch(() => undefined);
      else fsRoot.webkitRequestFullscreen?.();
    };
    if (document.fullscreenElement ?? fsDoc.webkitFullscreenElement) leave();
    else enter();
  });
  document.addEventListener("fullscreenchange", syncFullscreen);
  document.addEventListener("webkitfullscreenchange", syncFullscreen);
  syncFullscreen();

  $("zoomIn").addEventListener("click", () => deps.getWorld()?.zoomBy(0.82));
  $("zoomOut").addEventListener("click", () => deps.getWorld()?.zoomBy(1.22));
  $("zoomReset").addEventListener("click", () => {
    const world = deps.getWorld();
    if (world) world.resetView();
  });

  window.addEventListener("keydown", (ev) => {
    if (document.body.dataset.exp || ev.target instanceof HTMLInputElement || document.querySelector("dialog[open]")) return;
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
