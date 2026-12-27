/* 右侧设施详情卡与图例选中态同步。 */
import type { Facility, ParkConfig } from "../core/types";
import type { ParkScene } from "../world/scene";
import { esc } from "./dom";

export interface DetailDeps {
  config: ParkConfig;
  facilities: Map<string, Facility>;
  detail: HTMLElement;
  legend: HTMLElement;
  legendList: HTMLElement;
  getWorld(): ParkScene | null;
  getSelected(): string | null;
  setSelected(id: string | null): void;
  openInterior(f: Facility, stop?: string): void;
  /** 双击标题直接进馆（无内部场景的设施回落到详情卡） */
  onEnter(id: string): void;
}

export interface DetailApi {
  renderDetail(f: Facility, stop?: string): void;
  selectFacility(id: string, opts?: { focus?: boolean; stop?: string }): void;
  closeDetail(): void;
  syncLegendActive(): void;
}

export function createDetail(deps: DetailDeps): DetailApi {
  const { config, facilities, detail, legend, legendList } = deps;

  function renderDetail(f: Facility, stop?: string): void {
    const cat = config.categories[f.category];
    const interiorCfg = f.interior ? config.interiors[f.interior] : null;
    const subject = interiorCfg?.hotspots?.find((h) => h.id === stop)?.title;
    detail.style.setProperty("--cat", cat.color);
    detail.innerHTML = `
      <button class="detail-close" type="button" aria-label="关闭">×</button>
      <div class="detail-badges">
        <span class="detail-cat">${esc(cat.name)}</span>
        ${interiorCfg ? `<span class="detail-play">可进入游玩</span>` : ""}
      </div>
      <h2 class="detail-title">${esc(f.name)}</h2>
      <p class="detail-en">${esc(f.nameEn)}</p>
      <p class="detail-summary">${esc(f.summary)}</p>
      <p class="detail-desc">${esc(f.desc)}</p>
      <div class="detail-hl"><span>亮点</span><ul>${f.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>
      <div class="detail-tags">${f.tags.map((t) => `<span>#${esc(t)}</span>`).join("")}</div>
      <div class="detail-actions">
        ${
          interiorCfg
            ? `<button class="btn-primary" id="enterInterior" type="button">${esc(subject ? "进馆观察 · " + subject : (interiorCfg.enterLabel ?? `进入内部 · ${interiorCfg.title ?? ""}`))}</button>`
            : `<span class="detail-note">外观导览 · 内部场景持续建设中</span>`
        }
        <button class="btn-ghost" id="detailFocus" type="button">镜头聚焦</button>
      </div>`;
    detail.classList.add("open");
    detail.querySelector(".detail-close")?.addEventListener("click", () => closeDetail());
    detail.querySelector("#detailFocus")?.addEventListener("click", () => {
      const world = deps.getWorld();
      if (world && !world.isRiding()) world.focusFacility(f.id);
    });
    detail.querySelector("#enterInterior")?.addEventListener("click", () => deps.openInterior(f, stop));
    // 双击标题 = 直接进入内部，不再看介绍
    const title = detail.querySelector<HTMLElement>(".detail-title");
    title?.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (interiorCfg) deps.openInterior(f, stop);
    });
    if (title) title.title = interiorCfg ? "双击直接进入内部" : "";
  }

  function syncLegendActive(): void {
    const selectedId = deps.getSelected();
    legendList.querySelectorAll<HTMLElement>(".legend-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.id === selectedId);
    });
  }

  function selectFacility(id: string, opts: { focus?: boolean; stop?: string } = {}): void {
    const f = facilities.get(id);
    const world = deps.getWorld();
    if (!f || !world) return;
    if (world.isRiding()) world.stopRide();
    deps.setSelected(id);
    world.select(id);
    if (opts.focus !== false) world.focusFacility(id);
    renderDetail(f, opts.stop);
    syncLegendActive();
    if (window.innerWidth <= 820) {
      legend.classList.add("collapsed");
      const toggle = legend.querySelector("#legendToggle");
      if (toggle) toggle.textContent = "展开";
    }
    const btn = legendList.querySelector<HTMLElement>(`.legend-item[data-id="${id}"]`);
    btn?.scrollIntoView({ block: "nearest" });
  }

  function closeDetail(): void {
    deps.setSelected(null);
    deps.getWorld()?.select(null);
    detail.classList.remove("open");
    syncLegendActive();
  }

  return { renderDetail, selectFacility, closeDetail, syncLegendActive };
}
