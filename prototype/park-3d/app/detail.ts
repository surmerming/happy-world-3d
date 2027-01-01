import { regionById } from "../world/realm/landmarks";
import { stops as voyageStops } from "../world/realm/voyage";
import { garden } from "../world/garden/pose";
import { isDescent } from "../world/garden/descent";
import { tr } from "../locale";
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
    const cable = f.id.startsWith("cable_");
    const ridge = f.id.startsWith("ridge_");
    const scenic =
      f.id === "tide_eye" ||
      f.id === "lighthouse" ||
      f.id === "treehouse" ||
      isDescent(f.id) ||
      ridge ||
      cable ||
      f.id === "flower_wheel" ||
      f.id === "balloon";
    const interiorCfg = f.interior ? config.interiors[f.interior] : null;
    const destinations: Record<string, number> = {
      underwater_restaurant: 0,
      aquarium: 0,
      polar_world: 1,
      ridge_garden: 2,
      lighthouse: 3,
      fossil_dig: 4,
      jungle_coaster: -1,
    };
    const destination = garden ? destinations[f.id] : undefined;
    const zone = garden ? regionById.get(f.id) : undefined;
    const thrill =
      garden && (scenic || interiorCfg?.ride || f.id === "jungle_coaster")
        ? ["zipline", "jungle_coaster", "drop_tower"].includes(f.id)
          ? 5
          : ["alpine_slide", "river_rafting", "kids_driving_school"].includes(
                f.id,
              )
            ? 4
            : ["carousel", "flower_wheel", "balloon"].includes(f.id)
              ? 1
              : 2
        : 0;
    const queue = deps.getWorld()?.crowds?.byId.get(f.id);
    const subject = interiorCfg?.hotspots?.find((h) => h.id === stop)?.title;
    detail.style.setProperty("--cat", cat.color);
    detail.innerHTML = `
      <button class="detail-close" type="button" aria-label="${tr("关闭", "Close")}">×</button>
      <div class="detail-badges">
        <span class="detail-cat">${esc(cat.name)}</span>
        ${interiorCfg || scenic ? `<span class="detail-play">${tr("可进入游玩", "Open to visitors")}</span>` : ""}
      </div>
      <h2 class="detail-title">${esc(f.name)}</h2>
      <p class="detail-en">${esc(garden ? (zone ?? "") : f.nameEn)}${thrill ? " · " + tr("刺激度 ", "Thrill ") + "★".repeat(thrill) + "☆".repeat(5 - thrill) : ""}</p>
      ${queue ? `<output class="detail-line" data-line="${esc(f.id)}"></output>` : ""}
      ${garden ? `<canvas id="livePreview" width="320" height="160" aria-label="${tr("实时画面", "Live view")}"></canvas>` : ""}
      <p class="detail-summary">${esc(f.summary)}</p>
      <p class="detail-desc">${esc(f.desc)}</p>
      <div class="detail-hl"><span>${tr("亮点", "Highlights")}</span><ul>${f.highlights.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>
      <div class="detail-tags">${f.tags.map((t) => `<span>#${esc(t)}</span>`).join("")}</div>
      <div class="detail-actions">
        ${
          f.id === "kitty"
            ? `<button class="btn-primary" id="petKitty" type="button">${tr("摸摸大橘猫", "Pet the cat")}</button>`
            : f.id === "treehouse"
              ? `<button class="btn-primary" id="treeExplore" type="button">${tr("进入树屋", "Explore cabins")}</button><button class="btn-ghost" id="treeTrain" type="button">${tr("坐火车穿树洞", "Ride through the tree")}</button>`
              : isDescent(f.id)
                ? `<button class="btn-primary" id="boardDescent" type="button">${f.id === "zipline" ? tr("体验滑索", "Ride zipline") : tr("乘坐滑车", "Ride slide")}</button>`
                : ridge
                  ? `<button class="btn-primary" id="startRidge" type="button">${tr("山脊漫步", "Walk the ridge")}</button>`
                  : cable
                    ? `<button class="btn-primary" id="boardCable" type="button">${tr("乘坐缆车", "Ride cable car")}</button>`
                    : f.id === "tide_eye"
                      ? `<button class="btn-primary" id="boardTide" type="button">${tr("开始螺旋巡游", "Tour the spiral")}</button>`
                      : f.id === "lighthouse"
                        ? `<button class="btn-primary" id="boardLighthouse" type="button">${tr("乘坐海湾飞椅", "Ride sky swings")}</button>`
                        : f.id === "balloon"
                          ? `<button class="btn-primary" id="boardBalloon" type="button">${tr("乘坐热气球", "Ride balloon")}</button>`
                          : scenic
                            ? `<button class="btn-primary" id="boardWheel" type="button">${tr("乘坐摩天轮", "Ride Ferris wheel")}</button>`
                            : interiorCfg
                              ? `<button class="btn-primary" id="enterInterior" type="button">${esc(subject ? tr("进馆观察 · ", "Observe · ") + subject : (interiorCfg.enterLabel ?? `${tr("进入内部 · ", "Enter · ")}${interiorCfg.title ?? ""}`))}</button>`
                              : `<span class="detail-note">${tr("外观导览 · 内部场景持续建设中", "Exterior only")}</span>`
        }
        ${interiorCfg?.walk?.avenue ? `<button class="btn-ghost" id="enterAvenue" type="button">${tr("逛中心大街", "Explore Main Street")}</button>` : ""}
        ${cable ? `<button class="btn-ghost" id="startRidge" type="button">${tr("山脊漫步", "Walk the ridge")}</button>` : ""}
        ${f.id === "ridge_garden" || f.id === "ridge_view" || f.id === "cable_east" ? `<button class="btn-ghost" data-descent="zipline">${tr("高空滑索", "Zipline")}</button><button class="btn-ghost" data-descent="alpine_slide">${tr("高山滑车", "Alpine slide")}</button>` : ""}
        ${destination !== undefined ? `<button class="btn-ghost" id="extraRide" type="button">${destination === -1 ? tr("汪汪飞援 · 车头", "Sky Pups · Front seat") : voyageStops[destination]}</button>` : ""}
        ${garden && f.id === "aquarium" ? `<button class="btn-ghost" id="reefTrain" type="button">${tr("乘海底列车", "Ride reef train")}</button>` : ""}
        ${garden ? `<button class="btn-ghost" id="navigate">${tr("步行导航", "Walk here")}</button>` : ""}
        <button class="btn-ghost" id="detailFocus" type="button">${tr("镜头聚焦", "Focus")}</button>
      </div>`;
    detail.classList.add("open");
    detail
      .querySelector("#navigate")
      ?.addEventListener("click", () => deps.getWorld()?.navigate(f.id));
    detail.querySelector("#reefTrain")?.addEventListener("click", () => {
      closeDetail();
      deps.getWorld()?.startRide("reef");
    });
    const line = detail.querySelector<HTMLElement>(".detail-line");
    if (queue && line) {
      const refresh = () => {
        if (!line.isConnected || !detail.classList.contains("open")) return;
        line.textContent = tr(
          `模拟排队 · ${queue.people} 人 · 约 ${queue.minutes} 分钟`,
          `Simulated queue · ${queue.people} guests · ~${queue.minutes} min`,
        );
        setTimeout(refresh, 1000);
      };
      refresh();
    }
    if (destination !== undefined)
      detail
        .querySelector("#extraRide")
        ?.addEventListener("click", () =>
          deps.getWorld()?.openExpedition(destination),
        );
    detail
      .querySelector(".detail-close")
      ?.addEventListener("click", () => closeDetail());
    detail.querySelector("#detailFocus")?.addEventListener("click", () => {
      const world = deps.getWorld();
      if (world && !world.isRiding()) world.focusFacility(f.id);
    });
    detail
      .querySelectorAll<HTMLButtonElement>("[data-descent]")
      .forEach((button) => {
        button.onclick = () => deps.onEnter(button.dataset.descent!);
      });
    detail
      .querySelector("#petKitty")
      ?.addEventListener("click", () => deps.getWorld()?.petKitty());
    detail.querySelector("#treeTrain")?.addEventListener("click", () => {
      closeDetail();
      deps.getWorld()?.startRide("treehouse");
    });
    detail
      .querySelector(
        "#boardTide, #treeExplore, #boardWheel, #boardLighthouse, #boardBalloon, #boardCable, #boardDescent",
      )
      ?.addEventListener("click", () => deps.onEnter(f.id));
    detail.querySelector("#startRidge")?.addEventListener("click", () => {
      closeDetail();
      deps.getWorld()?.walkRidge(f.id);
    });
    detail
      .querySelector("#enterInterior")
      ?.addEventListener("click", () => deps.openInterior(f, stop));
    detail
      .querySelector("#enterAvenue")
      ?.addEventListener("click", () => deps.openInterior(f, "avenue"));
    // 双击标题 = 直接进入内部，不再看介绍
    const title = detail.querySelector<HTMLElement>(".detail-title");
    title?.addEventListener("dblclick", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      if (scenic) deps.onEnter(f.id);
      else if (interiorCfg) deps.openInterior(f, stop);
    });
    if (title)
      title.title =
        interiorCfg || scenic
          ? tr("双击直接进入内部", "Double-click to enter")
          : "";
  }

  function syncLegendActive(): void {
    const selectedId = deps.getSelected();
    legendList.querySelectorAll<HTMLElement>(".legend-item").forEach((el) => {
      el.classList.toggle("active", el.dataset.id === selectedId);
    });
  }

  function selectFacility(
    id: string,
    opts: { focus?: boolean; stop?: string } = {},
  ): void {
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
      if (toggle) toggle.textContent = tr("展开", "Open");
    }
    const btn = legendList.querySelector<HTMLElement>(
      `.legend-item[data-id="${id}"]`,
    );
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
