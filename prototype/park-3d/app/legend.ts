/* 左下角导览图例：按分类列出设施，标记可进入游玩的设施。 */
import type { ParkConfig } from "../core/types";
import { garden } from "../world/garden";
import { $, esc } from "./dom";

export interface LegendDeps {
  config: ParkConfig;
  legend: HTMLElement;
  legendList: HTMLElement;
  onPick(id: string): void;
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
        `<div class="legend-cat" style="--cat:${cat.color}">${esc(cat.name)}</div>` +
        items
          .map(
            (f) =>
              `<button class="legend-item${f.interior ? " playable" : ""}" type="button" data-id="${f.id}" style="--cat:${cat.color}"><span class="li-dot"></span><span>${esc(f.name)}</span><span class="li-en">${esc(f.nameEn)}</span>${f.interior ? `<span class="li-play" title="可进入游玩">玩</span>` : ""}</button>`,
          )
          .join("")
      );
    })
    .join("");
  legendList.addEventListener("dblclick", (ev) => {
    const btn = (ev.target as HTMLElement).closest(".legend-item") as HTMLElement | null;
    if (btn?.dataset.id) {
      ev.preventDefault();
      deps.onEnter(btn.dataset.id);
    }
  });
  legendList.addEventListener("click", (ev) => {
    const btn = (ev.target as HTMLElement).closest(".legend-item") as HTMLElement | null;
    if (btn?.dataset.id) deps.onPick(btn.dataset.id);
  });
  if (garden || window.innerWidth <= 820) legend.classList.add("collapsed");
  const toggle = $("legendToggle");
  toggle.addEventListener("click", () => {
    legend.classList.toggle("collapsed");
    toggle.textContent = legend.classList.contains("collapsed") ? "展开" : "收起";
  });
  toggle.textContent = legend.classList.contains("collapsed") ? "展开" : "收起";
}