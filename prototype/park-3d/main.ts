import { setupAtlas } from "./app/atlas";
import { garden, gardenDescriptions } from "./world/garden";
/* 欢乐天地 · 3D 导览图（原型）入口：数据驱动配置 + 外围场景 + 小火车 + 设施内部场景 + UI 抽屉。 */
import { InteriorScene } from "./interiors";
import { ParkScene } from "./world/scene";
import type { ParkConfig } from "./core/types";
import { $, ASSET_BASE } from "./app/dom";
import { createDetail, type DetailApi } from "./app/detail";
import { buildLegend } from "./app/legend";
import { setupRideHud } from "./app/ride-hud";
import { createInteriorHost, type InteriorHostApi } from "./app/interior-host";
import { setupControls } from "./app/controls";

async function boot(): Promise<void> {
  const config = (await fetch(`${ASSET_BASE}facilities.json`).then((r) => r.json())) as ParkConfig;
  if (garden) {
    for (const f of config.facilities) {
      const copy = gardenDescriptions[f.id];
      if (copy) [f.summary, f.desc, f.highlights] = copy;
    }
    config.assets.exterior = "garden.glb";
    document.body.classList.add("garden");
  }
  const facilities = new Map(config.facilities.map((f) => [f.id, f]));

  // 页头与标题统一取配置里的园区名，改名只需改 facilities.json
  const parkTitle = `${config.park.name} · 3D 导览图`;
  document.title = parkTitle;
  const brandTitle = document.querySelector<HTMLHeadingElement>(".brand-text h1");
  if (brandTitle) brandTitle.textContent = parkTitle;
  const brandSub = document.querySelector<HTMLParagraphElement>(".brand-text p");
  if (brandSub && config.park.subtitle) brandSub.textContent = config.park.subtitle;

  const stage = $("stage");
  const detail = $("detail");
  const legend = $("legend");
  const legendList = $("legendList");
  const layer = $("interiorLayer");

  let world: ParkScene | null = null;
  let interior: InteriorScene | null = null;
  let selectedId: string | null = null;

  let detailApi: DetailApi;
  let interiorHost: InteriorHostApi;
  /** 双击设施标题：直接进馆，跳过详情介绍卡 */
  const enterFacility = (id: string, stop?: string): void => {
    const f = facilities.get(id);
    if (!f) return;
    if (!f.interior) {
      detailApi.selectFacility(id, { focus: true, stop });
      return;
    }
    void interiorHost.open(f, stop);
  };
  detailApi = createDetail({
    config,
    facilities,
    detail,
    legend,
    legendList,
    getWorld: () => world,
    getSelected: () => selectedId,
    setSelected: (id) => {
      selectedId = id;
    },
    openInterior: (f, stop) => void interiorHost.open(f, stop),
    onEnter: (id) => enterFacility(id),
  });
  interiorHost = createInteriorHost({
    config,
    layer,
    getWorld: () => world,
    getInterior: () => interior,
    setInterior: (i) => {
      interior = i;
    },
    closeDetail: detailApi.closeDetail,
    onExitTo: (f) => detailApi.selectFacility(f.id, { focus: false }),
  });
  const rideHud = setupRideHud({
    config,
    getWorld: () => world,
    onBeforeRide: () => {
      detailApi.closeDetail();
    },
    onSelectFacility: detailApi.selectFacility,
  });
  setupControls({
    stage,
    detail,
    getWorld: () => world,
    getInterior: () => interior,
    closeDetail: detailApi.closeDetail,
  });
  buildLegend({
    config,
    legend,
    legendList,
    onPick: (id, stop?: string) => detailApi.selectFacility(id, { focus: true, stop }),
    onEnter: (id: string) => enterFacility(id),
  });

  // ---------------- 启动场景 ----------------
  const loading = $("loading");
  const loadingBar = $("loadingBar");
  const loadingText = $("loadingText");
  if (loadingBar) loadingBar.style.width = "32%";

  world = new ParkScene(stage, config, ASSET_BASE, {
    onPick: (id, fromLabel) => {
      if (!id) {
        if (!fromLabel) detailApi.closeDetail();
        return;
      }
      if (id === selectedId && detail.classList.contains("open")) {
        world?.focusFacility(id);
        return;
      }
      detailApi.selectFacility(id, { focus: true });
    },
    onEnter: (id) => enterFacility(id),
    onTrainState: (state) => rideHud.update(state),
  });

  await world.load();
  if (world.train) $("railLegend").textContent = `小火车穿园线 · ${world.train.stationCount} 站`;
  setupAtlas(
    config,
    (id, stop) => detailApi.selectFacility(id, { focus: true, stop }),
    (id, stop) => enterFacility(id, stop),
  );
  if (loadingBar) loadingBar.style.width = "100%";
  if (loadingText) loadingText.textContent = "欢乐天地已就绪";
  window.setTimeout(() => {
    loading.classList.add("done");
    window.setTimeout(() => {
      loading.style.display = "none";
    }, 520);
  }, 180);

  // 调试与自动化验证入口
  (window as unknown as { __park: unknown }).__park = {
    world,
    config,
    selectFacility: detailApi.selectFacility,
    openInterior: interiorHost.open,
    getInterior: () => interior,
  };
}

boot().catch((err) => {
  console.error("[park] 启动失败", err);
  const loadingText = document.getElementById("loadingText");
  if (loadingText) loadingText.textContent = "场景加载失败，请刷新重试";
});
