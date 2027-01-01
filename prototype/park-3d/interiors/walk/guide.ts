import { residentByKey } from "./residents";
import { tr, english } from "../../locale";
import { constrainOcean, oceanRoute } from "./ocean";
import { lessons } from "./lessons";
/* 展区向导：一只 3D 卡通吉祥物「小柚」，沿着自动生成的游览路线在前面带路，
   相机跟在它身后，走到讲解点会停下来说一句介绍，省得游客自己按前后左右找路。
   角色与路线都由代码生成，不依赖额外模型文件。 */
import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { polarRoute } from "./polar";
import { audio } from "../../core/audio";
import type { GuideVoiceMap } from "./voice";
import type { WalkConfig } from "../../core/types";

export interface TourStop {
  id: string;
  title: string;
  desc: string;
  pos: THREE.Vector3;
}

// 从拱门穿过道口，沿大街两侧往返，在湖边掉头。
const gateRoute = [
  { id: "arches", x: -2, z: 15 },
  { id: "clock", x: -2, z: 10 },
  { id: "towers", x: -1, z: 5 },
  { id: "", x: -1, z: -4 },
  { id: "", x: -5, z: -18 },
  { id: "avenue", x: -5, z: -31 },
  { id: "market", x: -5, z: -66 },
  { id: "", x: -5, z: -107 },
  { id: "lakeside", x: -2, z: -115 },
  { id: "", x: 5, z: -107 },
  { id: "", x: 5, z: -65 },
  { id: "", x: 5, z: -20 },
  { id: "balloon", x: 4, z: -9 },
  { id: "", x: 2, z: -3 },
  { id: "portrait", x: 2, z: 6 },
  { id: "", x: 3, z: 15 },
  { id: "ticket", x: 0, z: 18 },
];

type Avoid = [number, number, number, number];

// Keep the guide on the ten-metre boardwalk, including at the two pond stops.
const savannaRoute = ([
  ["", 0], ["african-lion", 38], ["asian-elephant", 64], ["white-rhino", 91],
  ["zebra", 126], ["giraffe", 165], ["hippopotamus", 190], ["ostrich", 213],
  ["oryx", 264], ["meerkat", 309],
] as const).map(([id, degrees]) => {
  const angle = degrees * Math.PI / 180;
  return { id, x: -10 * Math.sin(angle), z: 10 * Math.cos(angle)};
});

// 跟 forest.glb 的林间环路一致，空站点只用于控制转弯。
const forestRoute = [
  { id: "tree", x: -1, z: 8.5 },
  { id: "giant-panda", x: -2, z: 8 },
  { id: "butterfly", x: -3, z: 7.2 },
  { id: "mushroom", x: -6.5, z: 4.2 },
  { id: "koala", x: -4, z: 3 },
  { id: "treehouse", x: -1.8, z: 3.8 },
  { id: "slide", x: 5, z: 4.8 },
  { id: "golden-snub-nosed-monkey", x: 4.8, z: 6.5 },
  { id: "lantern", x: 4, z: 8 },
];

// 沿喷泉外圈走，两侧从拱门中间穿过。
const splashRoute = [
  { id: "ball", x: -2.3, z: 5.2 },
  { id: "jets", x: -4.7, z: 6.6 },
  { id: "shade", x: -7.8, z: 5.3 },
  { id: "", x: -6.8, z: -2.4 },
  { id: "pads", x: -6.9, z: -5.6 },
  { id: "", x: 0, z: -6.4 },
  { id: "", x: 6.8, z: -5 },
  { id: "arch", x: 6.8, z: .7 },
  { id: "", x: 4.6, z: 4.4 },
  { id: "", x: 1, z: 5 },
];

// 沿餐桌外侧的环廊行走，西面临窗观鱼，南面回到露台。
const diningRoute = [
  { id: "dome", x: -2.4, z: 7 },
  { id: "", x: -5.7, z: 5.2 },
  { id: "", x: -7.7, z: 2.3 },
  { id: "fish", x: -8.2, z: -.5 },
  { id: "lamps", x: -7.7, z: -3.7 },
  { id: "", x: -5.1, z: -6.6 },
  { id: "chef", x: -1.8, z: -7.12 },
  { id: "", x: 4.8, z: -6.9 },
  { id: "", x: 7.8, z: -3.7 },
  { id: "", x: 7.6, z: 2.7 },
  { id: "", x: 5.6, z: 6.3 },
  { id: "patio", x: 1.4, z: 9.6 },
];

const UP = new THREE.Vector3(0, 1, 0);

export class WalkGuide {
  readonly group = new THREE.Group();
  readonly name = tr("小柚", "Yuzu");

  private curve: THREE.CatmullRomCurve3 | null = null;
  private length = 1;
  private stops: (TourStop & { u: number })[] = [];
  private stopIndex = 0;
  private stopShot?: number[];
  private holdT = 0;
  private u = 0;
  private speed = 3.0;
  private touring = true;
  private paused = false;
  private talkTarget: THREE.Vector3 | null = null;
  /** 讲完这一站要交给问答卡的讲解点 id */
  private pendingArrival?: string;

  private readonly pos = new THREE.Vector3();
  private readonly heading = new THREE.Vector3(0, 0, 1);
  private walkPhase = 0;
  private moving = 0;

  private legL!: THREE.Object3D;
  private legR!: THREE.Object3D;
  private armL!: THREE.Object3D;
  private armR!: THREE.Object3D;
  private body!: THREE.Object3D;
  private flag!: THREE.Object3D;

  private bubbleWrap: HTMLElement | null = null;
  private bubbleT = 0;
  private voiceMap: GuideVoiceMap | null = null;
  private voiceEl: HTMLAudioElement | null = null;
  private speaking = 0;
  private offMute: (() => void) | null = null;

  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camReady = false;

  private cfg: WalkConfig;
  private readonly avoids: Avoid[] = [];
  private bounds: [number, number, number] = [0, 0, 100];

  constructor(
    private readonly scene: THREE.Scene,
    cfg: WalkConfig,
    private readonly entry: THREE.Vector3,
  ) {
    this.cfg = cfg;
    if (cfg.avoid) this.avoids.push(cfg.avoid);
    if (cfg.avoids) this.avoids.push(...cfg.avoids);
    this.speed = Math.min(cfg.speed ?? 3.3, 3.0) * 1.02;
  }

  // ---------------- 造型 ----------------
  mount(content: HTMLElement): void {
    const g = this.group;
    g.name = "GUIDE__mascot";
    const mat = (color: string, roughness = 0.72) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.05 });
    const skin = mat("#ffb347");
    const skinDark = mat("#ff9a2e");
    const cream = mat("#fff3dc");
    const dark = mat("#2f2a26", 0.55);
    const pink = mat("#ffd9c2");
    const red = mat("#e8604c");
    const teal = mat("#3fb6a8");

    const add = (
      geo: THREE.BufferGeometry,
      material: THREE.Material,
      x: number,
      y: number,
      z: number,
      parent: THREE.Object3D = g,
    ) => {
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      parent.add(mesh);
      return mesh;
    };

    // 身体（大头圆滚滚的造型，脸直接长在身体上）
    this.body = new THREE.Group();
    g.add(this.body);
    const torso = add(new THREE.SphereGeometry(0.36, 26, 20), skin, 0, 0.46, 0, this.body);
    torso.scale.set(1, 1.08, 0.94);
    // 耳朵
    add(new THREE.SphereGeometry(0.125, 18, 14), skinDark, -0.245, 0.75, -0.02, this.body);
    add(new THREE.SphereGeometry(0.125, 18, 14), skinDark, 0.245, 0.75, -0.02, this.body);
    add(new THREE.SphereGeometry(0.07, 14, 12), pink, -0.245, 0.75, 0.06, this.body);
    add(new THREE.SphereGeometry(0.07, 14, 12), pink, 0.245, 0.75, 0.06, this.body);
    // 肚子与脸
    const belly = add(new THREE.SphereGeometry(0.2, 20, 16), cream, 0, 0.35, 0.2, this.body);
    belly.scale.set(1, 0.86, 0.62);
    const muzzle = add(new THREE.SphereGeometry(0.14, 18, 14), cream, 0, 0.3, 0.3, this.body);
    muzzle.scale.set(1.12, 0.82, 0.8);
    add(new THREE.SphereGeometry(0.045, 12, 10), dark, 0, 0.34, 0.42, this.body).scale.set(1.3, 0.85, 0.9);
    // 眼睛
    for (const sx of [-1, 1]) {
      add(new THREE.SphereGeometry(0.052, 14, 12), dark, sx * 0.13, 0.52, 0.32, this.body).scale.set(1, 1.15, 0.9);
      add(new THREE.SphereGeometry(0.016, 8, 8), cream, sx * 0.145, 0.545, 0.365, this.body);
      add(new THREE.SphereGeometry(0.05, 12, 10), pink, sx * 0.23, 0.43, 0.27, this.body).scale.set(1, 0.7, 0.5);
    }
    // 尾巴
    add(new THREE.SphereGeometry(0.09, 14, 12), skinDark, 0, 0.42, -0.33, this.body);
    // 背上的小书包（follow 视角下也能一眼认出它）
    const pack = add(new THREE.SphereGeometry(0.155, 16, 14), teal, 0, 0.5, -0.3, this.body);
    pack.scale.set(1, 1.1, 0.66);
    add(new THREE.SphereGeometry(0.06, 12, 10), cream, 0, 0.42, -0.42, this.body).scale.set(1.2, 0.8, 0.5);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.035, 0.2, 0.03), teal, sx * 0.14, 0.5, -0.13, this.body);

    // 手臂（右手举小旗，一眼就知道是导游）
    this.armL = new THREE.Group();
    this.armL.position.set(-0.33, 0.52, 0);
    this.body.add(this.armL);
    const armLGeo = new THREE.CapsuleGeometry(0.058, 0.16, 6, 10);
    add(armLGeo, skin, 0, -0.1, 0, this.armL).rotation.z = 0.28;
    this.armR = new THREE.Group();
    this.armR.position.set(0.33, 0.52, 0);
    this.body.add(this.armR);
    add(armLGeo, skin, 0, -0.1, 0, this.armR).rotation.z = -0.28;
    this.flag = new THREE.Group();
    this.flag.position.set(0.05, -0.2, 0.02);
    this.armR.add(this.flag);
    add(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 8), cream, 0, 0.24, 0, this.flag);
    const cloth = add(new THREE.BoxGeometry(0.02, 0.16, 0.24), red, 0, 0.46, 0.13, this.flag);
    cloth.scale.set(1, 1, 1);

    // 腿
    const legGeo = new THREE.CapsuleGeometry(0.075, 0.1, 6, 10);
    this.legL = new THREE.Group();
    this.legL.position.set(-0.14, 0.16, 0);
    g.add(this.legL);
    add(legGeo, skinDark, 0, -0.08, 0, this.legL);
    this.legR = new THREE.Group();
    this.legR.position.set(0.14, 0.16, 0);
    g.add(this.legR);
    add(legGeo, skinDark, 0, -0.08, 0, this.legR);

    // 头顶的小气泡（讲讲解词用）
    const wrap = document.createElement("div");
    wrap.className = "walk-guide-bubble";
    wrap.innerHTML = `<b data-guide-title></b><span data-guide-desc></span>`;
    this.bubbleWrap = wrap;
    const obj = new CSS2DObject(wrap);
    obj.position.set(0, 1.32, 0);
    obj.center.set(0.5, 1);
    // 树屋特写会把站在地面的小柚移出画面，讲解保留在左下角。
    if (this.scenicTour) {
      wrap.classList.add("scenic-caption");
      content.appendChild(wrap);
    } else g.add(obj);

    this.scene.add(g);
    g.visible = false;
  }

  // ---------------- 路线 ----------------
  /** 用讲解点串出一条闭合游览路线：按就近顺序连点、向中心收一点、避开障碍物 */
  planRoute(stops: TourStop[]): void {
    const route = this.cfg.avenue ? gateRoute
      : this.cfg.theme === "restaurant" ? diningRoute
      : this.cfg.theme === "splash" ? splashRoute
      : this.cfg.theme === "savanna" ? savannaRoute
      : this.cfg.theme === "forest" ? forestRoute
      : this.cfg.theme === "ocean" ? oceanRoute
      : this.cfg.theme === "polar" ? polarRoute : null;
    if (route) {
      const curve = new THREE.CatmullRomCurve3(
        route.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        true,
      );
      this.curve = curve;
      // getPointAt 按弧长采样，停靠点也按相同的弧长表定位。
      const samples = 120;
      curve.arcLengthDivisions = samples * route.length;
      const lengths = curve.getLengths();
      this.length = curve.getLength();
      route.forEach(({ id }, i) => {
        const stop = stops.find((s) => s.id === id);
        if (stop) this.stops.push({ ...stop, u: lengths[i * samples] / this.length });
      });
      this.group.visible = true;
      this.placeOnCurve(0);
      return;
    }
    const points: THREE.Vector3[] = stops.map((s) => s.pos.clone().setY(0));
    if (points.length < 2) {
      // 没有讲解点时就绕着场地中心走一圈
      const [cx, cz, r] = this.cfg.boundsCircle ?? [0, 0, 12];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        points.push(new THREE.Vector3(cx + Math.cos(a) * r * 0.7, 0, cz + Math.sin(a) * r * 0.7));
      }
    }
    const centroid = new THREE.Vector3();
    for (const p of points) centroid.add(p);
    centroid.multiplyScalar(1 / points.length);

    // 就近排序：从入口最近的讲解点开始，逐个串下去
    const rest = [...points];
    const ordered: { p: THREE.Vector3; idx: number }[] = [];
    let cursor = this.entry.clone().setY(0);
    while (rest.length) {
      let best = 0;
      let bestD = Infinity;
      for (let i = 0; i < rest.length; i++) {
        const d = rest[i].distanceToSquared(cursor);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      const p = rest.splice(best, 1)[0];
      ordered.push({ p, idx: points.indexOf(p) });
      cursor = p;
    }

    // 让路线离开展示墙/标签位置（默认往场地中心收 20%，走廊式展区用 cfg.tourInset 收更多）
    const inset = THREE.MathUtils.clamp(this.cfg.tourInset ?? 0.2, 0, 0.85);
    const routePts = ordered.map(({ p, idx }) => {
      if (this.cfg.theme === "service" && stops[idx]?.id === "heart") return new THREE.Vector3(0, 0, 2.5);
      const q = p.clone().lerp(new THREE.Vector3(centroid.x, 0, centroid.z), inset);
      const fixed = this.pushOut(q.x, q.z, 1.06);
      return new THREE.Vector3(fixed.x, 0, fixed.z);
    });

    const curve = new THREE.CatmullRomCurve3(routePts, true, "centripetal", 0.5);
    curve.arcLengthDivisions = 800;
    this.curve = curve;
    this.length = Math.max(curve.getLength(), 1);

    // 每个讲解点对应的路线位置（闭合曲线按控制点数量均匀分布再微调）
    this.stops = ordered.map(({ idx }, k) => {
      const base = k / routePts.length;
      let bestU = base;
      let bestD = Infinity;
      for (let j = -12; j <= 12; j++) {
        const u = (base + j * 0.004 + 1) % 1;
        const d = curve.getPointAt(u).distanceToSquared(points[idx].clone().setY(0));
        if (d < bestD) {
          bestD = d;
          bestU = u;
        }
      }
      return { ...stops[idx], u: bestU, pos: points[idx].clone() };
    });
    this.stops.sort((a, b) => a.u - b.u);
    this.stopIndex = 0;
    this.u = this.stops[0]?.u ?? 0;
    this.group.visible = true;
    this.placeOnCurve(0);
  }

  /** 把点推出所有禁行区域，并收在场地范围内 */
  private pushOut(x: number, z: number, margin: number): { x: number; z: number } {
    for (const [cx, cz, rx, rz] of this.avoids) {
      const nx = (x - cx) / (rx * margin);
      const nz = (z - cz) / (rz * margin);
      const v = nx * nx + nz * nz;
      if (v < 1) {
        const s = 1 / Math.max(0.06, Math.sqrt(v));
        x = cx + (x - cx) * s;
        z = cz + (z - cz) * s;
      }
    }
    if (this.cfg.theme === "ocean") return constrainOcean(x, z);
    const street = this.cfg.avenue;
    if (street && z < 0 && Math.abs(x) <= street.halfWidth) {
      return { x, z: Math.max(street.endZ, z) };
    }
    const b = this.cfg.boundsCircle;
    if (b) {
      const dx = x - b[0];
      const dz = z - b[1];
      const d = Math.hypot(dx, dz);
      const lim = b[2] * 0.96;
      if (d > lim) {
        x = b[0] + (dx / d) * lim;
        z = b[1] + (dz / d) * lim;
      }
    }
    return { x, z };
  }

  // ---------------- 状态 ----------------
  private get scenicTour(): boolean {
    return this.cfg.theme === "forest" || this.cfg.theme === "splash" || this.cfg.theme === "restaurant";
  }

  get isTouring(): boolean {
    return this.touring;
  }

  get position(): THREE.Vector3 {
    return this.pos;
  }

  get headingYaw(): number {
    return Math.atan2(this.heading.x, this.heading.z);
  }

  setTouring(on: boolean, fromPos?: THREE.Vector3): void {
    if (!this.curve) return;
    this.touring = on;
    this.pendingArrival = undefined;
    // 关闭自动带游时收起小导游，避免站在自由视角镜头前挡画面
    this.group.visible = on;
    this.camReady = false;
    if (on) {
      // 回到离游客最近的路线位置，接着带路
      if (fromPos) {
        let bestU = this.u;
        let bestD = Infinity;
        for (let i = 0; i < 180; i++) {
          const u = i / 180;
          const d = this.curve.getPointAt(u).distanceToSquared(fromPos.clone().setY(0));
          if (d < bestD) {
            bestD = d;
            bestU = u;
          }
        }
        this.u = bestU;
        this.stopIndex = this.stops.findIndex((s) => s.u >= bestU);
        if (this.stopIndex < 0) this.stopIndex = 0;
        this.placeOnCurve(0);
      }
      this.holdT = 0;
    }
    this.hideBubble();
  }

  /** 由外部暂停（比如游客打开了讲解卡） */
  setPaused(on: boolean): void {
    if (this.paused === on) return;
    this.paused = on;
    if (this.scenicTour && this.bubbleWrap) this.bubbleWrap.hidden = on;
    const el = this.voiceEl;
    if (!el || !el.src) return;
    if (on) el.pause();
    else if (!audio.isMuted && this.bubbleT > 0 && !el.ended) void el.play().catch(() => {});
  }

  startAt(id: string) {
    const index = this.stops.findIndex((s) => s.id === id);
    if (index < 0) return;
    this.u = this.stops[index].u;
    this.stopIndex = (index + 1) % this.stops.length;
    this.placeOnCurve(0);
  }

  private placeOnCurve(dt: number): void {
    const curve = this.curve;
    if (!curve) return;
    const p = curve.getPointAt(this.u);
    const t = curve.getTangentAt(this.u).setY(0).normalize();
    this.pos.set(p.x, 0, p.z);
    this.heading.lerp(t, dt > 0 ? Math.min(1, dt * 6) : 1).normalize();
    const yaw = Math.atan2(this.heading.x, this.heading.z);
    const floor = this.cfg.theme === "savanna" ? .16 : this.cfg.theme === "splash" ? (Math.abs(p.x) < .6 || Math.abs(p.z) < .4 ? .13 : .24) : 0;
    this.group.position.set(this.pos.x, this.cfg.theme === "restaurant" ? .12 : floor, this.pos.z);
    this.group.rotation.y = yaw;
  }

  update(dt: number, time: number): string | undefined {
    let arrival: string | undefined;
    const curve = this.curve;
    if (!curve || this.paused) return;
    const canWalk = this.touring && this.holdT <= 0 && !this.bubbleHold();

    if (canWalk) {
      const step = (this.speed * dt) / this.length;
      this.u = (this.u + step) % 1;
      this.placeOnCurve(dt);
      this.walkPhase += dt * this.speed * 2.4;
      this.moving += (1 - this.moving) * Math.min(1, dt * 7);
      // 到达讲解点：停下来说一句
      const next = this.stops[this.stopIndex];
      if (next) {
        const d = next.u - this.u;
        const near = d >= -Math.max(step, 0.002) && d < 0.012;
        if (near) {
          this.u = next.u;
          this.placeOnCurve(dt);
          // The ocean close-up card plays its own guide clip.
          if (this.cfg.theme === "ocean" && next.id !== "coral" && next.id !== "moon" &&
              !residentByKey.has("ocean/" + next.id)) {
            this.stopIndex = (this.stopIndex + 1) % this.stops.length;
            return next.id;
          }
          if (this.cfg.theme === "polar" || lessons[this.cfg.theme + "/" + next.id]) {
            this.pendingArrival = next.id;
          }
          const clip = this.voiceMap?.get(next.id);
          this.holdT = clip ? Math.max(3.8, clip.dur + 1.0) : 3.8;
          this.talkTarget = next.pos;
          this.stopShot = venueViews[this.cfg.theme + "/" + next.id];
          this.showBubble(next.title, next.desc, clip ? clip.dur : 0);
          this.playVoice(clip?.url);
          this.stopIndex = (this.stopIndex + 1) % this.stops.length;
        }
      }
    } else {
      this.moving += (0 - this.moving) * Math.min(1, dt * 6);
      if (this.holdT > 0) {
        // 停顿时转身朝向展品，像在给游客指认
        const target = this.talkTarget;
        if (target) {
          const yaw = Math.atan2(target.x - this.pos.x, target.z - this.pos.z);
          let diff = yaw - this.group.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          this.group.rotation.y += diff * Math.min(1, dt * 3.4);
        }
        this.holdT -= dt;
      }
    }

    // 讲解说完，再把这一站交给问答卡（极地世界的互动问答）
    if (this.holdT <= 0 && this.pendingArrival) {
      arrival = this.pendingArrival;
      this.pendingArrival = undefined;
      this.hideBubble();
      this.stopVoice();
    }

    // 走路动画：两条腿前后摆、身体上下起伏、旗子轻晃
    const swing = Math.sin(this.walkPhase) * 0.5 * this.moving;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.7;
    this.armR.rotation.x = swing * 0.5;
    this.body.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.035 * this.moving;
    this.body.rotation.z = Math.sin(this.walkPhase) * 0.045 * this.moving;
    this.flag.rotation.z = 0.18 + Math.sin(time * 1.6) * 0.08 * (0.4 + this.moving);
    if (!this.moving) this.body.position.y = Math.sin(time * 1.4) * 0.012;
    // 说话时轻轻点头，配合讲解语音
    this.speaking += ((this.voiceEl && !this.voiceEl.paused && !this.voiceEl.ended ? 1 : 0) - this.speaking) * Math.min(1, dt * 6);
    if (this.speaking > 0.01) {
      this.body.rotation.x = Math.sin(time * 9.5) * 0.05 * this.speaking;
      this.flag.rotation.z += Math.sin(time * 11) * 0.05 * this.speaking;
    } else {
      this.body.rotation.x = 0;
    }

    if (this.bubbleT > 0) {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0 && this.holdT <= 0) this.hideBubble();
    }
    return arrival;
  }

  /** 气泡还在展示时不要走开 */
  private bubbleHold(): boolean {
    return this.bubbleT > 0;
  }

  /** 相机跟在身后；look 的偏航/俯仰作为游客自由环顾的偏移 */
  applyCamera(dt: number, camera: THREE.PerspectiveCamera, lookYaw: number, lookPitch: number): void {
    const back = this.heading.clone().multiplyScalar(-1);
    const desired = this.pos.clone().addScaledVector(back, 3.2).addScaledVector(UP, 1.92);
    const fixed = this.pushOut(desired.x, desired.z, 1.0);
    desired.set(fixed.x, desired.y, fixed.z);
    const look = this.pos.clone().addScaledVector(UP, 0.82);
    if (this.cfg.avenue && this.pos.z < -20) {
      look.y += THREE.MathUtils.smoothstep(-this.pos.z, 20, 30) * 0.72;
    }
    if (this.cfg.theme === "ocean") {
      // Look over the guide's shoulder toward the tank along the curved walk.
      desired.x += this.pos.x * 0.24;
      desired.z += (this.pos.z - 0.5) * 0.24;
      if (this.pos.z > 9 && Math.abs(this.pos.x) < 3) {
        desired.x = 0;
        desired.z = this.pos.z + 4.5;
        look.x = 0;
        look.z = 1;
      }
      desired.y = 2.25;
      look.y = 2.75;
      const outside = this.pushOut(desired.x, desired.z, 1);
      desired.set(outside.x, desired.y, outside.z);
    }
    if (this.cfg.theme === "aquarium") desired.x = THREE.MathUtils.clamp(desired.x, -0.8, 0.8);
    if (this.scenicTour && this.stops.length) {
      // 林间各站高差很大，沿路程插值，避免每站结束时镜头猛然回落到地面。
      const next = this.stops[this.stopIndex];
      const prev = this.stops[(this.stopIndex + this.stops.length - 1) % this.stops.length];
      const span = next.u > prev.u ? next.u - prev.u : 1 + next.u - prev.u;
      const t = THREE.MathUtils.smoothstep((this.u - prev.u + 1) % 1, 0, span);
      const frame = (id: string) => {
        const shot = venueViews[this.cfg.theme + "/" + id];
        const eye = new THREE.Vector3().fromArray(shot);
        const aim = new THREE.Vector3().fromArray(shot, 3);
        if (camera.aspect < 0.85) {
          if (this.cfg.theme === "restaurant") {
            if (id === "dome") eye.set(0, 2.55, 11.7);
            else if (id === "patio") eye.set(-4.1, 2.7, 10.4);
            else eye.sub(aim).multiplyScalar(1.22).add(aim);
          } else if (id === "tree") {
            eye.set(1.9, 5.8, 12.6);
            aim.set(1.9, 6.5, 0);
          } else if (id === "ball") {
            eye.set(0, 4.3, 10.6);
          } else if (id === "pads") {
            eye.set(-3.5, 24, 2);
          } else eye.sub(aim).multiplyScalar(this.cfg.theme === "splash" ? 1.29 : 1.38).add(aim);
        }
        return { eye, aim };
      };
      const a = frame(prev.id), b = frame(next.id);
      desired.lerpVectors(a.eye, b.eye, t);
      look.lerpVectors(a.aim, b.aim, t);
    } else if (this.holdT > 0 && this.stopShot) {
      desired.fromArray(this.stopShot);
      look.fromArray(this.stopShot, 3);
      if (camera.aspect < 0.85 && this.cfg.theme === "ocean") {
        desired
          .sub(look)
          .setLength(this.stopShot === venueViews["ocean/moon"] ? 11 : 10)
          .add(look);
      }
      if (camera.aspect < 0.85 && this.cfg.theme === "gate" && desired.z > 0) {
        if (this.stopShot === venueViews["gate/arches"]) {
          desired.set(0, 6.5, 30);
          look.set(0, 10, -3);
        } else if (!this.cfg.avenue) {
          desired.set(0, 8, 25);
          look.set(0, 6, -2);
        }
      }
    }
    if (this.cfg.theme === "savanna" && this.holdT > 0 && this.talkTarget) {
      look.copy(this.talkTarget);
      look.y *= .56;
      desired.y = 2.4;
    }
    if (!this.camReady) {
      this.camReady = true;
      this.camPos.copy(desired);
      this.camLook.copy(look);
    } else {
      this.camPos.lerp(desired, 1 - Math.exp(-5.5 * dt));
      this.camLook.lerp(look, 1 - Math.exp(-8 * dt));
    }
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
    camera.rotateY(lookYaw * 0.8);
    camera.rotateX(lookPitch * 0.7);
  }

  showBubble(title: string, desc: string, speech = 0): void {
    if (!this.bubbleWrap) return;
    const t = this.bubbleWrap.querySelector("[data-guide-title]");
    const d = this.bubbleWrap.querySelector("[data-guide-desc]");
    if (t) t.textContent = title;
    if (d) d.textContent = this.scenicTour ? desc : this.clip(desc, english ? 180 : 52);
    this.bubbleWrap.classList.add("show");
    // 有配音就跟着配音走，没有就按默认时长显示
    this.bubbleT = speech > 0 ? speech + 1.4 : 4.6;
  }

  /** 讲解语音：预生成的 mp3，静音开关跟着 park 的总音效开关走 */
  setVoice(map: GuideVoiceMap): void {
    this.voiceMap = map;
    if (!this.offMute) this.offMute = audio.onMuteChange(() => this.syncVoiceMute());
  }

  private playVoice(url: string | undefined): void {
    this.stopVoice();
    if (!url) return;
    const el = this.voiceEl ?? (this.voiceEl = new Audio());
    el.src = url;
    el.volume = 1;
    el.muted = audio.isMuted;
    if (audio.isMuted) return;
    el.onended = () => {
      this.speaking = 0;
    };
    void el.play().catch(() => {
      // 浏览器拒绝自动播放时静默跳过，气泡照常显示
    });
    this.speaking = 1;
  }

  private stopVoice(): void {
    const el = this.voiceEl;
    if (!el) return;
    el.pause();
    el.currentTime = 0;
    this.speaking = 0;
  }

  private syncVoiceMute(): void {
    if (!this.voiceEl) return;
    this.voiceEl.muted = audio.isMuted;
    if (audio.isMuted) this.stopVoice();
  }

  /** 气泡里只放一两句，优先在标点处断开，别把话截半截 */
  private clip(text: string, limit: number): string {
    if (text.length <= limit) return text;
    const head = text.slice(0, limit);
    const cut = Math.max(head.lastIndexOf("。"), head.lastIndexOf("；"), head.lastIndexOf("，"));
    if (cut > limit * 0.45) return head.slice(0, cut + 1);
    return `${head}…`;
  }

  hideBubble(): void {
    this.bubbleWrap?.classList.remove("show");
    this.bubbleT = 0;
    this.stopVoice();
  }

  dispose(): void {
    this.stopVoice();
    this.voiceEl = null;
    this.offMute?.();
    this.offMute = null;
    this.bubbleWrap?.remove();
    this.bubbleWrap = null;
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) m.dispose();
      }
    });
    this.group.removeFromParent();
    this.group.clear();
    this.curve = null;
  }
}

// Camera and target for stops whose facades or counters block a trailing camera.
const venueViews: Record<string, number[]> = {
  "forest/giant-panda": [-3.7, 1.6, 13, -6.1, .75, 10.7],
  "forest/koala": [-4.7, 1.25, 3.3, -5.7, .55, 1.1],
  "forest/golden-snub-nosed-monkey": [4.6, 1.55, 12, 4.85, .95, 10.3],
  "forest/tree": [-1.6, 4.7, 12.3, 1.7, 6.25, -1],
  "forest/treehouse": [6.6, 10, 6.65, 3.4, 9, 0],
  "forest/slide": [3.8, 4.8, 8.3, 7.35, 3.65, 1.75],
  "forest/lantern": [2.6, 3, 11, 6.4, 3.2, 9.2],
  "forest/mushroom": [-6.4, 1.3, 5.3, -8.6, .94, 2.4],
  "forest/butterfly": [-1.2, 2.5, 10.2, -4.2, 1.45, 8.4],
  "gate/arches": [0, 7, 32, 0, 11, -3],
  "gate/clock": [0, 9, 15, 0, 14, 0],
  "gate/towers": [0, 8, 22, 9, 13, -3],
  "gate/portrait": [3, 2, 10, 5.4, 2, 4.2],
  "gate/avenue": [-4, 3, -27, 0, 3, -60],
  "gate/market": [-5, 3, -61, 14, 5, -70],
  "gate/lakeside": [-2, 3.6, -111, 0, 5, -144],
  "gate/ticket": [1, 6, 21, -1, 5.6, 0],
  "ocean/coral": [-14.4, 3.6, 0, -23.7, 4.25, 0],
  "ocean/moon": [13.2, 3.4, -3, 24, 4.2, -1],
  "aquarium/school": [0, 1.58, 13.5, 0, 1.66, -5],
  "aquarium/coral": [0, 1.58, 10, 1.4, 1.8, 5],
  "aquarium/turtle": [0, 1.58, 5, -1.3, 2, 1],
  "aquarium/manta": [0, 1.58, 2, 1.5, 2.7, -2],
  "restaurant/dome": [1.5, 2.24, 9.45, -3.8, 4.36, -2.8],
  "restaurant/fish": [-8.78, 1.65, -.63, -14, 2.02, -1.62],
  "restaurant/lamps": [-2.2, 2.82, .07, -4.7, 3.27, -2.6],
  "restaurant/chef": [.33, 2.45, -6.46, 0, 2.04, -10.9],
  "restaurant/patio": [-4.7, 2.23, 11.5, -7.8, 2.18, 16.7],
  "fossil/canopy": [-5, 4, 15, 0, 3, 0],
  "fossil/skeleton": [-1, 2.6, 10, 0, 1.8, -1],
  "fossil/skull": [10, 3.1, 5, 7.4, 3.6, -1],
  "gate/welcome": [0, 4, 15, 0, 8, -3],
  "gate/sun": [0, 6, 17, 0, 11, -3],
  "gate/rainbow": [-3, 5, 17, 0, 10, -3],
  "service/heart": [-3, 4, 12, 0, 3, -3],
  "service/reception": [1, 2.5, 1, 0, 1.8, -6.6],
  "service/firstaid": [2.8, 2.7, -5.8, 4.6, 2, -11],
  "service/nursing": [5, 2, 0, 8, 2, -6],
  "service/stroller": [-4, 2, 0, -8, 1, -5],
  "playland/star": [3, 5, 8, 0, 2, -3],
  "fossil/tools": [6, 3.6, 12, 5, 1.6, 2],
  "splash/ball": [.8, 3.62, 9, 0, 2.32, 0],
  "splash/jets": [-1.9, 2.6, 8.7, -3.9, 1.1, 5.4],
  "splash/shade": [-6.3, 3.15, 10.8, -11, 2.35, 6.6],
  "splash/pads": [-2.4, 16, 2.9, 0, .1, 0],
  "splash/arch": [7.1, 2.4, 4.1, 6.8, 2.14, -2.4],
};
