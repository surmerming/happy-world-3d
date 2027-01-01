import { findPlace } from "./find-place";
import { tr } from "../locale";
/* 左下角导览图例：按分类列出设施，标记可进入游玩的设施。 */
import type { ParkConfig } from "../core/types";
import { garden } from "../world/garden";
import { $, esc } from "./dom";

export interface LegendDeps {
  config: ParkConfig;
  legend: HTMLElement;
  legendList: HTMLElement;
  onFilter(ids: Set<string> | null): void;
  onPick(id: string, stop?: string): void;
  /** 双击设施名直接进馆 */
  onEnter(id: string): void;
}

export function buildLegend(deps: LegendDeps): void {
  const { config, legend, legendList } = deps;
  legendList.innerHTML = Object.entries(config.categories)
    .map(([key, cat]) => {
      const items = config.facilities.filter((f) => f.category === key);
      if (!items.length) return "";
      return (
        `<div class="legend-cat" data-category="${key}" style="--cat:${cat.color}">${esc(cat.name)}</div>` +
        items
          .map(
            (f) =>
              `<button class="legend-item${f.interior || f.id === "flower_wheel" || f.id === "tide_eye" ? " playable" : ""}" type="button" data-id="${f.id}" style="--cat:${cat.color}"><span class="li-dot"></span><span>${esc(f.name)}</span><span class="li-en">${esc(f.nameEn)}</span>${f.interior || f.id === "flower_wheel" || f.id === "tide_eye" ? `<span class="li-play" title="${tr("可进入游玩", "Open to visitors")}">${tr("玩", "Go")}</span>` : ""}</button>`,
          )
          .join("")
      );
    })
    .join("");
  legendList.addEventListener("dblclick", (ev) => {
    const btn = (ev.target as HTMLElement).closest(
      ".legend-item",
    ) as HTMLElement | null;
    if (btn?.dataset.id) {
      ev.preventDefault();
      deps.onEnter(btn.dataset.id);
    }
  });
  legendList.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest(
      ".legend-item",
    ) as HTMLElement | null;
    if (btn?.dataset.id) deps.onPick(btn.dataset.id);
  });
  if (garden || window.innerWidth <= 820) legend.classList.add("collapsed");
  if (garden) findPlace(deps);
  const toggle = $("legendToggle");
  toggle.addEventListener("click", () => {
    legend.classList.toggle("collapsed");
    toggle.textContent = legend.classList.contains("collapsed")
      ? tr("展开", "Open")
      : tr("收起", "Close");
  });
  toggle.textContent = legend.classList.contains("collapsed")
    ? tr("展开", "Open")
    : tr("收起", "Close");
}
