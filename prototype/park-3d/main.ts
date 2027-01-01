import { addResidents } from "./interiors/walk/residents";
import { applyEnglish } from "./locale/park";
import { tr, english, setupLanguage } from "./locale";
import { setupAtlas } from "./app/atlas";
import { garden, gardenDescriptions } from "./world/garden";
/* 欢乐天地 · 3D 导览图（原型）入口：数据驱动配置 + 外围场景 + 小火车 + 设施内部场景 + UI 抽屉。 */
import type { InteriorScene } from "./interiors";
import { ParkScene } from "./world/scene";
import type { ParkConfig } from "./core/types";
import { $, ASSET_BASE } from "./app/dom";
import { createDetail, type DetailApi } from "./app/detail";
import { buildLegend } from "./app/legend";
import { setupRideHud } from "./app/ride-hud";
import { createInteriorHost, type InteriorHostApi } from "./app/interior-host";
import { setupControls } from "./app/controls";

async function boot(): Promise<void> {
  setupLanguage();
  const config = (await fetch(`${ASSET_BASE}facilities.json`).then((r) => r.json())) as ParkConfig;
  if (garden) {
    for (const f of config.facilities) {
      if (f.id === "polar_world") f.tags = f.tags.filter(tag => tag !== "鲸鱼");
      if (f.id === "ocean_wonder") f.tags = ["七浪馆", "灯光秀", "珍珠", ...f.tags];
      const copy = gardenDescriptions[f.id];
      if (copy) [f.summary, f.desc, f.highlights] = copy;
    }
    config.facilities.unshift({
      id: "tide_eye", name: "潮汐之眼", nameEn: "TIDE EYE", category: "ocean",
      summary: "从瀑布上方出发，绕着发光的珍珠飞上螺旋廊顶。",
      desc: "沿外廊自动巡游，拖动画面可以环顾四周。点击「下一站」停在观景点，也可以随时点亮珍珠，启动灯光秀。",
      highlights: ["瀑布露台", "珍珠之窗", "云端全景"],
      tags: ["地标", "螺旋观景廊", "灯光秀"], viewDistance: 80,
    });
    const gate = config.interiors.gate;
    if (gate.walk) {
      gate.walk.avenue = { halfWidth: 9, endZ: -118 };
      gate.intro = "穿过金边大钟下的主拱门，沿中心大街逛到湖边，看湖心喷泉。";
      gate.walk.avoids = [
        [-10, -3, 4.7, 4.8], [10, -3, 4.7, 4.8],
        [-10, 4, 3.3, 1.7], [10, 4, 3.3, 1.7],
        [-7.8, 12, 2.5, 2.5], [7.8, 12, 2.5, 2.5],
        [8.8, -8.2, 2.2, 2.2], [5.4, 4.2, 2, 1.2],
      ];
      gate.hotspots = [
        ...(gate.hotspots ?? []).filter(h => h.id === "ticket" || h.id === "balloon"),
        { id: "arches", title: "三联拱门", at: [-4, 11, 0], desc: "数一数，四座塔楼之间有几道拱门？中间这道最高，也最宽，穿过去就是中心大街。" },
        { id: "clock", title: "金边大钟", at: [0, 17.9, 1.2], desc: "抬头看主拱门上的大钟，沿着金边数一圈，钟面上有十二个圆点。" },
        { id: "towers", title: "迎宾塔楼", at: [10, 18, 0], desc: "两边的塔楼矮一些，中间的高一些。看看青色的尖屋顶上，哪两面红旗离天空最近？" },
        { id: "portrait", title: "彩虹打卡相框", at: [5.4, 2.9, 5.4], desc: "站到彩虹相框后面拍一张，往旁边挪一挪，把身后的金边大钟也拍进来吧！" },
        { id: "avenue", title: "中心大街", at: [0, 3, -37], desc: "穿过道口，两排彩色商店之间就是中心大街。沿着大街向前走，就能到达中心湖。" },
        { id: "market", title: "彩棚商店街", at: [13, 4, -70], desc: "点店名就能进去逛逛。自由行走时，沿着招牌下的入口靠近，玻璃门会自动打开。" },
        { id: "lakeside", title: "湖畔观景台", at: [0, 2.5, -122], desc: "这里是中心大街的尽头。看湖心的水柱升起来，远处还能看到极地世界的雪山。" },
      ];
    }
    config.facilities.push({
      id: "treehouse", name: "精灵树屋王国", nameEn: "FAIRY TREEHOUSE", category: "nature",
      summary: "三座彩顶小屋藏在树冠下，小火车从巨树的根间穿过。",
      desc: "从青叶书屋出发，穿过两座吊桥，探索红顶星图馆和金顶花房。从花房另一侧走上露台，坐上螺旋滑梯，一路滑到池畔。",
      highlights: ["树屋漫游", "空中吊桥", "螺旋滑梯"],
      tags: ["树洞", "小火车", "精灵", "树屋", "蘑菇", "萤火虫", "滑梯", "吊桥"], viewDistance: 97,
    });
    config.facilities.push({
      id: "kitty", name: "猫咪梦乡", nameEn: "KITTY DREAMLAND", category: "family",
      summary: "嘘……大橘猫正枕着爪子，在樱花树下做美梦。",
      desc: "点点大橘猫，看它伸懒腰、打哈欠。小火车经过时，留意它悄悄睁开的那只眼睛。花丛里还藏着一只小熊猫，你找到了吗？",
      highlights: ["猫尾花门", "爱心花田", "蘑菇小屋"],
      tags: ["橘猫", "蝴蝶", "野餐", "樱花", "拍照"], viewDistance: 54,
    });
    config.facilities.push({
      id: "flower_wheel", name: "樱花湖畔", nameEn: "CHERRY LAKE", category: "ride",
      summary: "天鹅船划过摩天轮的倒影，小火车从樱花树下驶过。",
      desc: "坐上湖畔摩天轮，跟着吊舱缓缓升高。拖动画面环顾园区，看看能不能找到雪山、瀑布和过山车。",
      highlights: ["湖畔摩天轮", "天鹅船", "樱花小火车"],
      tags: ["湖畔", "天鹅船", "木栈道", "摩天轮", "樱花", "小火车", "风车"], viewDistance: 82,
    });
    config.facilities.push({
      id: "lighthouse", name: "鲸歌灯塔", nameEn: "WHALE BAY LIGHTHOUSE", category: "ride",
      summary: "坐上海湾飞椅，从红白灯塔旁飞过浪花和礁石。",
      desc: "沿木栈道登上塔台，坐进小鲸鱼座舱，跟着海鸥升空。留意脚下的隧道，小火车驶来时，灯塔会转向它，海鸥也会振翅迎接。",
      highlights: ["海湾飞椅", "礁石隧道", "旋转灯室"],
      tags: ["灯塔", "旋转飞椅", "海鸥", "小火车", "海湾"], viewDistance: 104,
    });
    config.facilities.push({
      id: "balloon", name: "观光热气球", nameEn: "HOT AIR BALLOON", category: "ride",
      summary: "从入口旁的草坪起飞，俯瞰整座乐园。",
      desc: "坐进吊篮，绕乐园飞行一周，再回到原地降落。拖动画面自由环顾，点击「看向园区」回正镜头，欣赏全景。",
      highlights: ["环园飞行", "自由环顾", "悬停拍照"],
      tags: ["热气球", "高空", "全景"], viewDistance: 54,
    });
    for (const east of [false, true]) {
      config.facilities.push({
        id: east ? "cable_east" : "cable_west", category: "ride",
        name: east ? "缆车·樱花站" : "缆车·松林站", nameEn: east ? "SAKURA SKYWAY" : "PINE SKYWAY",
        summary: east ? "从樱花站出发，越过雪峰，去松林站。" : "从松林站出发，越过雪峰，去樱花站。",
        desc: "坐上跨山观光缆车，从雪山背后寻找潮汐之眼里的珍珠。拖动画面环顾四周，抵达对站后，吊厢会绕站返回。",
        highlights: ["云海飞渡", "双向循环", "山脊观景"],
        tags: ["索道", "高空", "跨山观光缆车"], viewDistance: 68,
      });
    }
    for (const [id, name, nameEn, summary] of [
      ["ridge_bridge", "玻璃吊桥", "GLASS BRIDGE", "踏上透明桥面，看小火车从脚下穿过。"],
      ["ridge_garden", "云顶花园", "SKY GARDEN", "沿樱花树下的花径漫步，寻找绿顶小亭。"],
      ["ridge_view", "悬崖观景台", "CLIFF DECK", "走上半圆形露台，越过树梢眺望中心湖。"],
    ]) {
      config.facilities.push({id, name, nameEn, category: "nature", summary,
        desc: "山脊步道连接松林站和樱花站。沿途可以暂停、拖动画面环顾，也可以直接前往下一处景点。",
        highlights: ["玻璃吊桥", "云顶花园", "悬崖观景台"], tags: ["缆车", "山脊漫步", name], viewDistance: 70});
    }
    config.facilities.push({
      id: "zipline", name: "高空滑索", nameEn: "SKY ZIPLINE", category: "ride",
      summary: "从云顶花园起飞，掠过山间铁路，滑向森林西侧。",
      desc: "系好吊带，跟随滑轮沿钢索俯冲。拖动画面环顾，留意右手边的雪峰和远处的摩天轮。",
      highlights: ["树梢飞行", "第一人称", "自动缓停"], tags: ["云顶花园", "滑索"], viewDistance: 68,
    }, {
      id: "alpine_slide", name: "高山滑车", nameEn: "ALPINE SLIDE", category: "ride",
      summary: "从樱花站旁出发，沿双轨穿过山坡上的连续弯道。",
      desc: "坐进滑车，随弯道倾斜车身。按住减速按钮或空格键放慢车速，松开后继续下滑。",
      highlights: ["山间弯道", "第一人称", "手动减速"], tags: ["樱花站", "滑车"], viewDistance: 80,
    });
    config.assets.exterior = "garden.glb";
    document.body.classList.add("garden");
  }
  if (english) applyEnglish(config);
  addResidents(config);
  const facilities = new Map(config.facilities.map((f) => [f.id, f]));

  // 页头与标题统一取配置里的园区名，改名只需改 facilities.json
  const parkTitle = `${config.park.name} · 3D ${tr("导览图", "Guide")}`;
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
    if (id === "treehouse" && world) {
      detailApi.closeDetail();
      world.exploreTreehouse();
      return;
    }
    if (id.startsWith("ridge_") && world) {
      detailApi.closeDetail();
      world.walkRidge(id);
      return;
    }
    if ((id === "tide_eye" || id === "lighthouse" || id === "zipline" || id === "alpine_slide" || id === "flower_wheel" || id === "balloon" || id === "cable_west" || id === "cable_east") && world) {
      detailApi.closeDetail();
      world.boardScenicRide(id);
      return;
    }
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
    detail,
    getWorld: () => world,
    getInterior: () => interior,
    closeDetail: detailApi.closeDetail,
  });
  buildLegend({
    config,
    legend,
    legendList,
    onFilter: (ids) => world?.filterLabels(ids),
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
  if (world.train) $("railLegend").textContent = `${tr("小火车穿园线 · ", "Park train · ")}${world.train.stationCount} ${tr("站", "stops")}`;
  setupAtlas(
    config,
    (id, stop) => detailApi.selectFacility(id, { focus: true, stop }),
    (id, stop) => enterFacility(id, stop),
  );
  if (loadingBar) loadingBar.style.width = "100%";
  if (loadingText) loadingText.textContent = tr("欢乐天地已就绪", "Happy World is ready");
  // The scene animation callback is already queued. Allow one full frame to paint.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    loading.classList.add("done");
    window.setTimeout(() => {
      loading.style.display = "none";
    }, 520);
  }));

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
  if (loadingText) loadingText.textContent = tr("场景加载失败，请刷新重试", "Could not load the park. Please refresh.");
});
