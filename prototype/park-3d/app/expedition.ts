import { gelatoStop as createGelatoStop, gelatoCamera } from "./gelato-stop";
import { onGelatoWalk } from "../world/realm/gelato";
import { directions, escort } from "../world/realm/directions";
import { festivals } from "./festivals";
import { boat } from "../world/realm/river";
import { terrainWalk } from "../world/realm/terrain-walk";
import { months } from "../world/realm/calendar";
import { voyage, stops } from "../world/realm/voyage";
import { audio } from "../core/audio";
import * as T from "three";
import { tr } from "../locale";
import { requested } from "../core/quality";
import type { ParkScene } from "../world/scene";
import { regions } from "../world/realm/districts";
import {
  Model,
  rose,
  gold,
  ivory,
  teal,
  v,
  pathData,
} from "../world/realm/kit";
import "../styles/expedition.css";

const secrets = [
  ["gate", "钟楼的金钥匙", "Clock key"],
  ["center_lake", "沉睡的贝壳", "Sleeping shell"],
  ["tide_eye", "珍珠之光", "Pearl glow"],
  ["polar_world", "冰洞宝箱", "Ice chest"],
  ["aquarium", "鲸鱼之歌", "Whale song"],
  ["lighthouse", "灯塔信号", "Beacon"],
  ["underwater_restaurant", "船长的餐盘", "Captain’s plate"],
  ["wetlands", "翠鸟羽毛", "Kingfisher feather"],
  ["river_rafting", "水雾彩虹", "Rainbow mist"],
  ["kitty", "金色猫爪", "Golden paw"],
  ["flower_wheel", "云端花瓣", "Sky petal"],
  ["balloon", "气球邮票", "Balloon stamp"],
  ["treehouse", "精灵灯笼", "Fairy lantern"],
  ["jungle_coaster", "飞援爪印", "Sky paw"],
  ["petting_zoo", "南瓜种子", "Pumpkin seed"],
  ["fossil_dig", "失落脚印", "Lost footprint"],
  ["savanna", "斑马条纹", "Zebra stripes"],
  ["forest", "松果精灵", "Pine sprite"],
  ["cheer_playland", "糖霜皇冠", "Icing crown"],
  ["kids_driving_school", "赛车旗", "Race flag"],
  ["splash_pad", "鲸鱼泡泡", "Whale bubble"],
  ["carousel", "旋转金马", "Gold pony"],
  ["cinema_5d", "星际船票", "Star ticket"],
  ["polar_teacups", "方糖", "Sugar cube"],
  ["ridge_bridge", "彩虹桥", "Sky bridge"],
  ["ridge_garden", "星光花", "Starlight bloom"],
  ["cable_west", "松林车票", "Pine ticket"],
  ["cable_east", "云海车票", "Cloud ticket"],
  ["zipline", "风的翅膀", "Wind wings"],
  ["alpine_slide", "山谷回声", "Valley echo"],
];
const key = "park.stars.v2";
function readStars() {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return new Set(
      secrets
        .map(([id]) => id)
        .filter((id) => Array.isArray(data) && data.includes(id)),
    );
  } catch {
    return new Set<string>();
  }
}
export function expedition(
  w: ParkScene,
  root: T.Group,
  anchors: Map<string, T.Vector3>,
  close: () => void,
) {
  const sky = w.sky!,
    camera = w.camera,
    controls = w.controls,
    canvas = w.renderer.domElement;
  let festival: ReturnType<typeof festivals> | undefined;
  let priorSea = false;
  const ferry = boat(w.scene, camera);
  let terrain: ReturnType<typeof terrainWalk> | undefined,
    ground = 0.19;
  let returnWalk:
    | { point: T.Vector3; yaw: number; index: number; ground: number }
    | undefined;
  const journey = voyage(w.scene, camera);
  const host = document.getElementById("park-app")!,
    menu = document.createElement("dialog"),
    hud = document.createElement("div");
  menu.className = "expedition";
  hud.className = "exp-hud";
  hud.hidden = true;
  host.append(hud);
  menu.addEventListener("close", () => {
    if (!menu.open) menu.remove();
  });
  const toggle = document.createElement("button");
  toggle.id = "explore";
  toggle.textContent = "✦";
  toggle.title = tr("探索乐园", "Explore the park");
  toggle.setAttribute("aria-label", toggle.title);
  const dock = document.createElement("nav");
  dock.className = "exp-dock";
  dock.setAttribute("aria-label", toggle.title);
  toggle.textContent = "✦ " + tr("探索乐园", "Explore");
  dock.append(toggle);
  host.append(dock);
  const stars = readStars(),
    keys = new Set<string>(),
    player = v(0, 0, 103);
  const paths = pathData(root).flatMap((path) =>
    path.flatMap(([x, b], i) => {
      const [u, d] = path[i + 1] ?? path[i];
      const steps = Math.max(1, Math.ceil(Math.hypot(u - x, d - b) / 1.6));
      return Array.from({ length: steps }, (_, j) =>
        v(x + ((u - x) * j) / steps, 0, -b - ((d - b) * j) / steps),
      );
    }),
  );
  const walks = regions.map(([id, zh, en], i) => {
    const target = anchors.get(id)!;
    const origin =
      i === 0
        ? v(0, 0, 103)
        : paths.reduce((best, p) =>
            p.distanceToSquared(target) < best.distanceToSquared(target)
              ? p
              : best,
          );
    // Face down a usable stretch of path at arrival, keeping the camera on the path too.
    const desired = Math.atan2(target.x - origin.x, origin.z - target.z);
    let yaw = 0,
      score = -Infinity;
    if (i)
      for (let j = 0; j < 20; j++) {
        const angle = (j * Math.PI) / 10;
        let value = Math.cos(angle - desired);
        for (const d of [-4, -2, 2, 4, 6, 8, 10]) {
          const p = v(
            origin.x + d * Math.sin(angle),
            0,
            origin.z - d * Math.cos(angle),
          );
          if (paths.some((q) => q.distanceToSquared(p) < 3))
            value += d < 0 ? 1.2 : 1;
        }
        if (value > score) {
          score = value;
          yaw = angle;
        }
      }
    return { name: tr(zh, en), origin, yaw };
  });
  const gelatoStop = walks.length;
  walks.push({name: tr("海湾冰淇淋", "Bay Gelato"), origin: v(-139, 0, -6.4), yaw: 0});
  const actor = new Model();
  actor.drum(teal, 0, 0.85, 0, 0.32, 0.37, 0.8, 8);
  actor.oval(0xffcb93, 0, 1.56, 0, 0.39, 0.42, 0.39, 1);
  actor.drum(rose, 0, 1.94, 0, 0.25, 0.56, 0.22, 10);
  actor.oval(gold, 0, 0.92, 0.31, 0.26, 0.32, 0.17, 1);
  const avatar = actor.finish(w.scene, "Explorer");
  const legs: T.Mesh[] = [],
    arms: T.Mesh[] = [];
  for (const side of [-1, 1]) {
    const leg = new Model(),
      arm = new Model();
    leg.box(0x353956, 0, -0.23, 0, 0.23, 0.51, 0.23);
    leg.oval(ivory, 0, -0.43, -0.06, 0.15, 0.12, 0.24);
    arm.box(teal, 0, -0.17, 0, 0.17, 0.35, 0.19);
    arm.oval(0xffcb93, 0, -0.43, 0, 0.108, 0.2, 0.11, 1);
    const foot = leg.finish(avatar, "Boot"),
      hand = arm.finish(avatar, "Sleeve");
    foot.position.set(side * 0.16, 0.54, 0);
    hand.position.set(side * 0.37, 1.16, 0);
    legs.push(foot);
    arms.push(hand);
    actor.oval(0x312638, side * 0.14, 1.6, -0.35, 0.05, 0.074, 0.05);
  }
  const treats = createGelatoStop(arms[1]);
  actor.finish(avatar, "Eyes");
  let gait = 0;
  avatar.visible = false;
  const car = root.getObjectByName("RIDE__car")!;
  let mode = "",
    yaw = 0,
    elapsed = 0,
    stop = 0,
    drag: number | null = null,
    stored = true,
    tracking = false;
  const signal = new AbortController(),
    opts = { signal: signal.signal };
  const button = (
    parent: HTMLElement,
    id: string,
    label: string,
    click: () => void,
  ) => {
    const b = document.createElement("button");
    b.id = id;
    b.textContent = label;
    b.type = "button";
    b.onclick = click;
    parent.append(b);
    return b;
  };
  let planner: ReturnType<typeof directions> | undefined;

  let routeUpdate: ((dt: number) => void) | undefined;
  function navigate(id: string, name: string, arrive: () => void) {
    planner ??= directions(paths);
    const target = anchors.get(id)!;
    const guidance = escort(planner(target), target, avatar, camera);
    begin("route");
    avatar.visible = true;
    const bar = hud.querySelector("div")!,
      msg = bar.querySelector("output")!;
    let paused = false;
    const pause = button(bar, "routePause", tr("暂停", "Pause"), () => {
      paused = !paused;
      pause.textContent = paused ? tr("继续", "Resume") : tr("暂停", "Pause");
    });
    const visit = button(bar, "routeVisit", tr("直接前往", "Go now"), () => {
      end();
      arrive();
    });
    bar.append(bar.querySelector("#endExp")!);
    routeUpdate = (dt) => {
      const left = guidance.update(paused ? 0 : dt);
      const text =
        name + " · " + (left ? left + " m" : tr("已到附近", "Nearby"));
      if (msg.textContent !== text) msg.textContent = text;
      if (!left) {
        routeUpdate = undefined;
        w.focusFacility(id);
        pause.hidden = true;
        visit.textContent = tr("查看项目", "View");
      }
      if (!paused && left) gait += dt * 12;
      legs.forEach((leg, i) => {
        leg.rotation.x =
          paused || !left ? 0 : Math.sin(gait + i * Math.PI) * 0.68;
        arms[i].rotation.x = -leg.rotation.x * 0.75;
      });
    };
    routeUpdate(0);
  }
  function end() {
    routeUpdate = undefined;
    hud.classList.remove("thirds");
    if (!mode) return;
    if (journey.active) journey.clear();
    festival?.end();
    festival = undefined;
    if (mode === "boat") sky.immersive = priorSea;
    ferry.ship.visible = false;
    if (
      ["festival", "boat", "walk", "tour", "coaster", "voyage"].includes(mode)
    ) {
      audio.stopAmbience();
      audio.stopEffects();
    }
    const resume = journeyReturn();
    mode = "";
    tracking = false;
    keys.clear();
    drag = null;
    treats.reset();
    avatar.visible = false;
    hud.hidden = true;
    hud.replaceChildren();
    document.body.removeAttribute("data-exp");
    controls.enabled = true;
    if (resume) {
      begin("walk");
      returnWalk = undefined;
    } else w.resetView();
  }
  function journeyReturn() {
    return mode === "voyage" && returnWalk;
  }
  const progress = () =>
    tr("寻宝护照", "Star passport") +
    "  " +
    stars.size +
    " / 30" +
    (stars.size === 30
      ? "  🏆"
      : stars.size >= 20
        ? "  🥇"
        : stars.size >= 10
          ? "  🥈"
          : "");
  function trackStars() {
    hud.querySelectorAll(".treasure").forEach((b) => b.remove());
    for (const [i, [id, zh, en]] of secrets.entries()) {
      if (stars.has(id)) continue;
      const star = button(hud, "star-" + id, "✦", () => {
        stars.add(id);
        try {
          localStorage.setItem(key, JSON.stringify([...stars]));
        } catch {
          stored = false;
        }
        trackStars();
        if (stars.size === 30) document.getElementById("hint")!.hidden = true;
        hud.querySelector("output")!.textContent =
          tr(zh, en) +
          " · " +
          progress() +
          (stored ? "" : tr("（仅本次）", " (session only)"));
      });
      star.className = "treasure";
      star.title = tr(zh, en);
      star.hidden = true;
      star.dataset.n = String(i);
      star.setAttribute("aria-label", star.title);
    }
  }
  function focus(i: number) {
    const [id, zh, en] = secrets[i];
    w.focusSecret(anchors.get(id)!);
    hud.querySelector("output")!.textContent = tr(zh, en) + " · " + progress();
  }
  function begin(next: string, first = 0) {
    menu.close();
    close();
    mode = next;
    elapsed = 0;
    stop = first;
    document.body.dataset.exp = mode;
    hud.hidden = false;
    const bar = document.createElement("div");
    hud.append(bar);
    const msg = document.createElement("output");
    bar.append(msg);
    if (["walk", "tour", "coaster"].includes(mode)) audio.ensure();
    if (mode === "festival") {
      audio.ensure();
      festival = festivals(w, hud, bar, msg);
    } else if (mode === "boat") {
      priorSea = sky.immersive;
      sky.immersive = true;
      audio.ensure();
      audio.districtSound(1);
      ferry.reset(1);
      const pause = button(
        bar,
        "moor",
        tr("停船", "Stop"),
        () =>
          (pause.textContent = ferry.toggle()
            ? tr("停船", "Stop")
            : tr("继续", "Go")),
      );
      const restart = (branch: number) => {
        ferry.reset(branch);
        pause.textContent = tr("停船", "Stop");
      };
      button(bar, "stream", tr("溪流", "Creek"), () => restart(0));
      button(bar, "blossom", tr("花湾", "Blossoms"), () => restart(1));
      const pad = document.createElement("nav");
      hud.append(pad);
      for (const [key, label] of [
        ["a", "←"],
        ["d", "→"],
      ]) {
        const b = button(pad, "rudder-" + key, label, () => {});
        b.onpointerdown = (e) => {
          keys.add(key);
          b.setPointerCapture(e.pointerId);
        };
        b.onlostpointercapture = () => keys.delete(key);
      }
    } else if (mode === "voyage") {
      audio.ensure();
      const action = button(bar, "interact", "", () => {
        journey.trigger();
        if (stop === 3) audio.splash();
      });
      const visit = () => {
        action.textContent = tr(
          "呼唤 点亮 加速 水炮 问好",
          "Call Glow Boost Spray Wave",
        ).split(" ")[stop];
        journey.enter(stop);
        if (journey.travelling)
          bar
            .querySelectorAll("button:not(#endExp)")
            .forEach((b) => ((b as HTMLButtonElement).disabled = true));
        msg.textContent = stops[stop];
        audio.startAmbience(stop < 2 ? "aquarium" : "aviary");
      };
      visit();
      button(bar, "previousStop", "‹", () => {
        stop = (stop + stops.length - 1) % stops.length;
        visit();
      });
      button(bar, "nextStop", tr("下一站", "Next"), () => {
        stop = (stop + 1) % stops.length;
        visit();
      });
    } else if (mode === "walk") {
      const places = document.createElement("select");
      places.id = "walkPlace";
      places.setAttribute("aria-label", tr("漫步起点", "Walk from"));
      walks.forEach((walk) => places.add(new Option(walk.name)));
      bar.append(places);
      hud.append(treats.menu);
      const relocate = () => {
        treats.reset();
        const walk = walks[places.selectedIndex];
        player.copy(walk.origin);
        ground = 0.19;
        yaw = walk.yaw;
        keys.clear();
      };
      terrain ??= terrainWalk(root);
      places.onchange = relocate;
      relocate();
      if (returnWalk) {
        places.selectedIndex = returnWalk.index;
        player.copy(returnWalk.point);
        yaw = returnWalk.yaw;
        ground = returnWalk.ground;
      }
      button(bar, "nearby", tr("探秘", "Visit"), () => {
        const sites = [
          "aquarium",
          "polar_world",
          "cable_east",
          "lighthouse",
          "fossil_dig",
        ];
        const index = sites.reduce(
          (best, id, i) =>
            player.distanceToSquared(anchors.get(id)!) <
            player.distanceToSquared(anchors.get(sites[best])!)
              ? i
              : best,
          0,
        );
        returnWalk = {
          point: player.clone(),
          yaw,
          ground,
          index: places.selectedIndex,
        };
        end();
        begin("voyage", index);
      });
      avatar.visible = true;
      const pad = document.createElement("nav");
      hud.append(pad);
      for (const [dir, label] of [
        ["a", "↶"],
        ["w", "↑"],
        ["s", "↓"],
        ["d", "↷"],
      ]) {
        const b = button(pad, "walk-" + dir, label, () => {});
        b.onpointerdown = (e) => {
          b.setPointerCapture(e.pointerId);
          keys.add(dir);
        };
        b.onlostpointercapture = () => keys.delete(dir);
      }
      msg.textContent = tr("拖动转向", "Drag to turn");
    } else if (mode === "stars") {
      msg.textContent = progress();
      trackStars();
      button(bar, "hint", tr("下一条线索", "Hint"), () => {
        for (let k = 0; k < 30; k++) {
          const i = stop++ % 30;
          if (!stars.has(secrets[i][0])) {
            focus(i);
            break;
          }
        }
      }).hidden = stars.size === 30;
      if (stars.size < 30) {
        const i = secrets.findIndex(([id]) => !stars.has(id));
        focus(i);
        stop = i + 1;
      }
    } else if (mode === "tour") {
      audio.districtSound(0);
      w.focusFacility(regions[0][0]);
      msg.textContent = tr(regions[0][1], regions[0][2]);
    } else if (mode === "route") {
      msg.textContent = tr("步行导航", "Walking");
    } else if (mode === "photo") {
      const light = button(bar, "photoLight", "", () => {
        time(
          (["dawn", "day", "sunset", "night"].indexOf(
            w.scene.userData.lightMode,
          ) +
            1) %
            4,
        );
        sync();
      });
      function sync() {
        light.textContent =
          tr("时段 ", "Light ") +
          document.getElementById("sunset")!.textContent;
      }
      sync();
      const grid = button(bar, "grid", tr("九宫格", "Grid"), () =>
        grid.setAttribute(
          "aria-pressed",
          String(hud.classList.toggle("thirds")),
        ),
      );
      grid.setAttribute("aria-pressed", "false");
      button(bar, "followWhale", tr("跟拍鲸鱼", "Track whale"), () => {
        tracking = !tracking;
        if (tracking) sky.launch();
        else w.resetView();
      });
      button(bar, "capture", tr("保存照片", "Save photo"), () => {
        w.renderer.render(w.scene, camera);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = "happy-world.png";
        a.click();
      });
      button(
        bar,
        "hidePhoto",
        tr("隐藏工具", "Hide tools"),
        () => (bar.hidden = true),
      );
    } else msg.textContent = tr("汪汪飞援 · 车头", "Sky Pups · Front seat");
    button(bar, "endExp", tr("退出", "Exit"), end);
  }
  function time(i: number) {
    w.setSunset(i === 2, i === 3, i === 0);
    const b = document.getElementById("sunset")!;
    b.dataset.mode = ["dawn", "day", "sunset", "night"][i];
    b.textContent = ["◑", "☀", "◒", "☾"][i];
    b.setAttribute("aria-pressed", String(i !== 1));
    b.title = tr("切换时段", "Change time");
    b.setAttribute("aria-label", b.title);
  }
  function show() {
    if (w.isRiding() || mode) return;
    menu.innerHTML =
      "<header><h2>" +
      toggle.title +
      "</h2></header><section></section><footer></footer>";
    button(menu.querySelector("header")!, "closeExplore", "×", () =>
      menu.close(),
    ).setAttribute("aria-label", tr("关闭", "Close"));
    const list = menu.querySelector("section")!,
      settings = menu.querySelector("footer")!;
    for (const [id, label] of [
      ["walk", tr("自由漫步", "Free walk")],
      ["tour", tr("八区巡游", "Guided tour")],
      ["coaster", tr("汪汪飞援", "Sky Pups")],
      ["photo", tr("摄影模式", "Photography")],
      ["stars", progress()],
      ["festival", tr("节庆故事", "Festival tales")],
      ["boat", tr("天鹅船", "Swan ferry")],
    ])
      button(list, id, label, () => begin(id));
    button(list, "voyage", tr("秘境之旅 · 5 站", "Five hidden worlds"), () =>
      begin("voyage"),
    );
    button(list, "whale", tr("天空鲸鱼", "Sky whale"), () => {
      menu.close();
      close();
      w.resetView();
      sky.launch();
      w.playTide();
    });
    function select(
      id: string,
      title: string,
      values: string[],
      index: number,
      change: (i: number) => void,
    ) {
      const label = document.createElement("label"),
        s = document.createElement("select");
      s.id = id;
      label.textContent = title;
      values.forEach((text) => s.add(new Option(text)));
      s.selectedIndex = index;
      s.onchange = () => change(s.selectedIndex);
      label.append(s);
      settings.append(label);
    }
    select(
      "backdrop",
      tr("背景", "World"),
      [tr("精品沙盘", "Diorama"), tr("海岛世界", "Ocean")],
      +sky.immersive,
      (i) => (sky.immersive = !!i),
    );
    select(
      "daypart",
      tr("时段", "Time"),
      [
        tr("清晨", "Dawn"),
        tr("白天", "Day"),
        tr("黄昏", "Sunset"),
        tr("夜游", "Night"),
      ],
      ["dawn", "day", "sunset", "night"].indexOf(w.scene.userData.lightMode),
      time,
    );
    select(
      "season",
      tr("季节", "Season"),
      tr("春花 夏日 秋叶 冬雪", "Spring Summer Autumn Winter").split(" "),
      sky.season,
      (i) => (sky.season = i),
    );
    select(
      "weather",
      tr("天气", "Weather"),
      tr("晴朗 细雨 飘雪 薄雾", "Clear Rain Snow Mist").split(" "),
      sky.weather,
      (i) => (sky.weather = i),
    );
    select(
      "fest",
      tr("全年节庆", "Festival"),
      [
        tr("关闭", "Off"),
        tr("跟随月份", "Calendar"),
        ...months.map(([zh, en], i) => i + 1 + " · " + tr(zh, en)),
      ],
      +sky.festival,
      (i) => (sky.festival = i),
    );
    const levels = ["", "low", "medium", "high", "cinema"];
    select(
      "quality",
      tr("画质 · 重载", "Quality · reload"),
      tr("自动 流畅 标准 高清 电影", "Auto Low Medium High Cinema").split(" "),
      Math.max(0, levels.indexOf(requested ?? "")),
      (i) => {
        const u = new URL(location.href);
        if (i) u.searchParams.set("quality", levels[i]);
        else u.searchParams.delete("quality");
        location.assign(u.href);
      },
    );
    const log = document.createElement("p");
    log.textContent = stars.size
      ? secrets
          .filter(([id]) => stars.has(id))
          .map(([, zh, en]) => tr(zh, en))
          .join(" · ")
      : tr(
          "在寻宝模式下拉近镜头，点亮藏在景点里的星星。",
          "Zoom in during the hunt and tap stars to collect stamps.",
        );
    menu.append(log);
    host.append(menu);
    menu.showModal();
  }
  toggle.onclick = show;
  button(dock, "quickNight", tr("☾ 夜游", "☾ Night"), () => {
    if (w.isRiding() || mode) return;
    const night = w.scene.userData.lightMode !== "night";
    time(night ? 3 : 1);
    if (night) w.playTide();
  });
  button(dock, "quickPhoto", tr("摄影", "Photo"), () => {
    if (!w.isRiding() && !mode) begin("photo");
  });
  button(dock, "quickWalk", tr("漫步", "Walk"), () => {
    if (!w.isRiding() && !mode) begin("walk");
  });
  window.addEventListener(
    "keydown",
    (e) => {
      if (!mode) return;
      if (e.key === "Escape") {
        end();
        return;
      }
      keys.add(e.key.toLowerCase());
    },
    opts,
  );
  window.addEventListener(
    "keyup",
    (e) => keys.delete(e.key.toLowerCase()),
    opts,
  );
  window.addEventListener("blur", () => keys.clear(), opts);
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (mode === "walk" || journey.active) {
        drag = e.clientX;
        canvas.setPointerCapture(e.pointerId);
      }
    },
    opts,
  );
  canvas.addEventListener(
    "click",
    () => {
      if (mode === "photo") hud.querySelector("div")!.hidden = false;
    },
    opts,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (drag !== null) {
        if (journey.active) journey.turn((e.clientX - drag) * 0.009);
        else yaw += (e.clientX - drag) * 0.009;
        drag = e.clientX;
      }
    },
    opts,
  );
  canvas.addEventListener("lostpointercapture", () => (drag = null), opts);
  const point = v(0, 0, 0),
    direction = v(0, 0, 0);
  return {
    begin,
    navigate,
    get active() {
      return !!mode;
    },
    get locked() {
      return (
        !!routeUpdate ||
        tracking ||
        mode === "boat" ||
        mode === "walk" ||
        mode === "coaster" ||
        journey.active
      );
    },
    update(dt: number) {
      if (!mode) return;
      elapsed += dt;
      routeUpdate?.(dt);
      festival?.update(dt);
      if (mode === "boat") {
        audio.update(dt);
        const label = ferry.update(
          dt,
          elapsed,
          +keys.has("d") - +keys.has("a"),
        );
        const output = hud.querySelector("output")!;
        if (output.textContent !== label) output.textContent = label;
      }
      if (mode === "tour" || mode === "walk" || journey.active)
        audio.update(dt);
      if (journey.active) {
        journey.turn((+keys.has("d") - +keys.has("a")) * dt);
        const moving = journey.travelling;
        journey.update(dt);
        if (moving && !journey.travelling)
          hud.querySelectorAll("button").forEach((b) => (b.disabled = false));
      }
      if (tracking) {
        const whale = sky.whale;
        if (!whale.visible && elapsed > 0.2) {
          sky.launch();
        }
        if (whale.visible) {
          const distance = Math.max(54, 44 / camera.aspect);
          direction
            .set(0.28, 0.33, 1)
            .applyAxisAngle(camera.up, whale.rotation.y);
          camera.position
            .copy(whale.position)
            .addScaledVector(direction, distance);
          camera.lookAt(whale.position);
        }
      }
      if (mode === "coaster") {
        audio.wind(0.5, 0.4);
        audio.rumble(0.4);
      }
      if (mode === "walk") {
        let nearest = 0;
        for (let i = 1; i < walks.length; i++)
          if (
            player.distanceToSquared(walks[i].origin) <
            player.distanceToSquared(walks[nearest].origin)
          )
            nearest = i;
        audio.districtSound(nearest === gelatoStop ? 1 : nearest);
        yaw += (+keys.has("d") - +keys.has("a")) * dt * 1.9;
        direction.set(Math.sin(yaw), 0, -Math.cos(yaw));
        point
          .copy(player)
          .addScaledVector(
            direction,
            (+keys.has("w") - +keys.has("s")) * dt * 8,
          );
        const street = Math.abs(point.x) < 11 && point.z >= 20 && point.z < 142;
        const lakeRadius = Math.hypot(point.x / 54, (point.z + 12) / 34);
        const plaza = lakeRadius > 0.94 && lakeRadius < 1.14 && point.z > -40;
        const px = player.x,
          pz = player.z;
        const obstacle =
          Math.hypot(point.x - 8, point.z - 78) < 3.1 ||
          (Math.abs(point.x + 9) < 1.88 && Math.abs(point.z - 51) < 1.7);
        const path =
          onGelatoWalk(point.x, point.z) ||
          street ||
          plaza ||
          paths.some((p) => p.distanceToSquared(point) < 6.25);
        const floor = path ? 0.19 : terrain!(point.x, point.z);
        if (!obstacle && floor !== null && Math.abs(floor - ground) < 0.52) {
          player.copy(point);
          ground = floor;
        }
        const step = Math.hypot(px - player.x, pz - player.z);
        gait += step * 2.5;
        for (let i = 0; i < 2; i++) {
          legs[i].rotation.x = T.MathUtils.damp(
            legs[i].rotation.x,
            step > 0 ? Math.sin(gait + i * Math.PI) * 0.72 : 0,
            20,
            dt,
          );
          arms[i].rotation.x = -legs[i].rotation.x * 0.8;
        }
        const along =
          (player.x + 55.8) * Math.cos(2.6) - (player.z + 50) * Math.sin(2.6);
        const height =
          Math.hypot(player.x + 55.8, player.z + 50) < 7
            ? 0.4 + 1.13 * (1 - (along / 7) ** 2)
            : ground;
        treats.update(player);
        avatar.position.copy(player);
        avatar.position.y = height;
        avatar.rotation.y = -yaw;
        if (!gelatoCamera(camera, player, direction, ground)) {
          camera.position.copy(player).addScaledVector(direction, -4.7);
          camera.position.y = 3.6 + height;
          camera.lookAt(
            point.copy(player).addScaledVector(direction, 5).setY(1.25),
          );
        }
      } else if (mode === "coaster") {
        camera.position
          .set(0, 2.05, 1.5)
          .applyQuaternion(car.quaternion)
          .add(car.position);
        camera.lookAt(
          point
            .set(0, 1.9, 12)
            .applyQuaternion(car.quaternion)
            .add(car.position),
        );
      } else if (mode === "tour" && elapsed > 6) {
        elapsed = 0;
        stop = (stop + 1) % regions.length;
        const [id, zh, en] = regions[stop];
        audio.districtSound(stop);
        w.focusFacility(id);
        hud.querySelector("output")!.textContent = tr(zh, en);
      } else if (mode === "stars") {
        camera.updateMatrixWorld();
        for (const star of hud.querySelectorAll<HTMLElement>(".treasure")) {
          const i = Number(star.dataset.n),
            anchor = anchors.get(secrets[i][0])!;
          point.copy(anchor);
          point.x += Math.cos(i * 2) * 4;
          point.y += 1.5;
          const d = point.distanceTo(camera.position);
          point.project(camera);
          star.hidden =
            d > 127 ||
            Math.abs(point.x) > 0.95 ||
            Math.abs(point.y) > 0.89 ||
            Math.abs(point.z) > 1;
          if (!star.hidden) {
            star.style.left = (point.x + 1) * 50 + "%";
            star.style.top = (1 - point.y) * 50 + "%";
          }
        }
      }
      if (this.locked) {
        camera.fov = tracking ? 52 : 68;
        camera.updateProjectionMatrix();
      }
    },
    dispose() {
      journey.clear();
      signal.abort();
      dock.remove();
      menu.remove();
      hud.remove();
      avatar.removeFromParent();
      document.body.removeAttribute("data-exp");
    },
  };
}
