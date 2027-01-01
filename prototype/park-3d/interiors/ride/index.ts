import { tr } from "../../locale";
import { raftLift, engagement, liftSpeed } from "../../world/water/raft-lift";
import { rapidsSurface, cascades } from "../../world/water/rapids";
/* 乘骑类内部控制器：旋转木马 / 极地转转杯（坐骑第一视角 + 转盘起伏 + 茶杯自转）、
   过山车 / 雨林漂流 / 迷你驾校（座位 / 车头 / 跟随 / 全景四种视角）、高空蹦极塔（升降 + 自由下落）。
   轨道类乘骑另有压弯侧倾、失重抖动、风线速度特效、园外远景与实时合成音效。 */
import { rescueCoaster } from "../../world/props/rescue";
import * as THREE from "three";
import { easeInOut, findByPrefix, getNode, LookDrag, SplashSystem, type InteriorContext, type InteriorController } from "../common";
import { OutdoorScenery } from "../common/sky";
import { audio } from "../../core/audio";
import type { RideConfig } from "../../core/types";
import { buildRideDom } from "./dom";
import { RideFx } from "./fx";
import { RidePath } from "./path";
import { loadTrackCurve, placeCars } from "./track";
import { Passengers } from "./passengers";
import { TowerRig } from "./tower";

type Phase = "idle" | "boarding" | "riding" | "leaving";
type ViewMode = "seat" | "front" | "chase" | "orbit";

const VIEW_LABEL: Record<ViewMode, string> = {
  seat: tr("座位视角", "Seat view"),
  front: tr("车头视角", "Front view"),
  chase: tr("跟随视角", "Chase view"),
  orbit: tr("全景视角", "Overview"),
};

const UP = new THREE.Vector3(0, 1, 0);
const _tan = new THREE.Vector3();
const _tan2 = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _shake = new THREE.Vector3();
const _nose = new THREE.Vector3();
const _ahead = new THREE.Vector3();
const _tmpLook = new THREE.Vector3();
const wrapPi = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

export class RideController implements InteriorController {
  private ctx!: InteriorContext;
  private cfg!: RideConfig;
  private phase: Phase = "idle";
  private look!: LookDrag;
  private seat: THREE.Object3D | null = null;
  private overviewPos = new THREE.Vector3(0, 12, 20);
  private overviewLook = new THREE.Vector3(0, 3, 0);
  private overviewQuat = new THREE.Quaternion();
  private flyingPos = new THREE.Vector3();
  private flyingQuat = new THREE.Quaternion();
  private tween: {
    t: number;
    dur: number;
    fromPos: THREE.Vector3;
    toPos: THREE.Vector3;
    fromQuat: THREE.Quaternion;
    toQuat: THREE.Quaternion;
    done: () => void;
  } | null = null;

  private readonly passengers = new Passengers();

  // 旋转木马 / 极地转转杯
  private rotor: THREE.Object3D | null = null;
  private ponies: { ob: THREE.Object3D; baseY: number }[] = [];
  private cups: THREE.Object3D[] = [];
  private spin = 0.16;
  private cupSpin = 0.2;

  // 高空蹦极塔
  private tower: TowerRig | null = null;
  private towerPhase = "idle";

  // 过山车
  private curve: THREE.CatmullRomCurve3 | null = null;
  private path: RidePath | null = null;
  private length = 1;
  private maxY = 1;
  private cars: THREE.Object3D[] = [];
  private carU = 0;
  private carSpeed = 0;
  private speedTarget = 0;
  private lap = 0;
  private viewMode: ViewMode = "seat";
  private chasePos = new THREE.Vector3();
  private chaseLook = new THREE.Vector3();
  private chaseInit = false;
  private fovSmooth = 58;
  private startU = 0;
  private roll = 0;
  private rollSmooth = 0;
  private pitchSmooth = 0;
  private fxSpeed01 = 0;
  private dtLast = 1 / 60;
  private prevTangentY = 0;
  private clackDist = 0;
  private trackCenter = new THREE.Vector3();
  private orbitAngle = 0.9;

  // 雨林漂流
  private water: ReturnType<typeof rapidsSurface> | null = null;
  private conveyor?: ReturnType<typeof raftLift>;
  private travel = 0;
  private readonly reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  private riverTime = { value: 0 };
  private splash: SplashSystem | null = null;
  private splashAcc = 0;

  // 园外远景与屏幕速度特效
  private sky: OutdoorScenery | null = null;
  private fx: RideFx | null = null;
  private fxIntensity = 0;
  private offSound: (() => void) | null = null;

  private elIntro: HTMLElement | null = null;
  private elBar: HTMLElement | null = null;
  private elStatus: HTMLElement | null = null;
  private elViewBtn: HTMLButtonElement | null = null;
  private elHint: HTMLElement | null = null;
  private elSoundBtn: HTMLButtonElement | null = null;

  private readonly onClick = (ev: MouseEvent) => {
    const target = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!target) return;
    const act = target.dataset.act;
    if (act === "start") this.startRide();
    else if (act === "stop") this.stopRide();
    else if (act === "view") this.cycleView();
    else if (act === "sound") this.toggleSound();
    else if (act === "exit") this.ctx.exit();
  };

  private readonly onKey = (ev: KeyboardEvent) => {
    if (ev.target && (ev.target as HTMLElement).tagName === "INPUT") return;
    if (ev.code === "KeyV") this.cycleView();
    else if (ev.code === "KeyM") this.toggleSound();
  };

  async mount(ctx: InteriorContext): Promise<void> {
    this.ctx = ctx;
    const cfg = ctx.cfg.ride;
    if (!cfg) throw new Error("缺少 ride 配置");
    this.cfg = cfg;
    const { glb, camera } = ctx;
    glb.updateMatrixWorld(true);

    // 总览机位
    const ovNode = getNode(glb, cfg.overview);
    if (ovNode) {
      this.overviewPos.copy(ovNode.getWorldPosition(new THREE.Vector3()));
    } else {
      this.overviewPos.set(12, 13, 22);
    }
    this.overviewLook.set(...(cfg.target ?? [0, 3, 0]));
    if(cfg.type==="raft" && ctx.root.classList.contains("garden-venue")){
      this.overviewPos.set(-28,54,14);
      this.overviewLook.set(18,8,-42);
    }
    const m = new THREE.Matrix4().lookAt(this.overviewPos, this.overviewLook, UP);
    this.overviewQuat.setFromRotationMatrix(m);

    this.seat = getNode(glb, cfg.seat);

    if (cfg.type === "spin") this.mountSpin();
    else if (cfg.type === "tower") this.mountTower();
    else if (cfg.type === "drive") this.mountDrive();
    else if (cfg.type === "raft") this.mountRaft();
    else this.mountCoaster();

    this.seatPassengers();

    // 远景需要更大的可见距离与更通透的雾
    camera.near = 0.2;
    camera.far = 1200;
    camera.position.copy(this.overviewPos);
    camera.quaternion.copy(this.overviewQuat);
    camera.fov = 58;
    camera.updateProjectionMatrix();
    this.flyingPos.copy(this.overviewPos);
    this.flyingQuat.copy(this.overviewQuat);

    // 露天设施统一叠加天穹、远山、云层与热气球，坐上去能看到园外风景
    this.ctx.scene.fog = this.cfg.type === "raft" ? new THREE.Fog("#d8ecff", 85, 245) : new THREE.Fog("#d8ecff", 47, 179);
    this.sky = new OutdoorScenery(this.ctx.scene, { sunDir: [0.42, 0.6, 0.38], balloons: 4, flocks: 3 });
    // 全景视角的环绕中心：轨道类取轨道包围盒中心，其它取座位正下方的地面点
    if (this.seat) {
      const seatPos = this.seat.getWorldPosition(new THREE.Vector3());
      if (!this.curve) this.trackCenter.set(seatPos.x, 0, seatPos.z);
    }

    this.look = new LookDrag(ctx.renderer.domElement, { yaw: 3.0, pitchMin: -0.85, pitchMax: 0.7 });

    const coaster = cfg.type === "coaster";
    const raft = cfg.type === "raft";
    const drive = cfg.type === "drive";
    const tower = cfg.type === "tower";
    const title = ctx.cfg.title ?? (coaster ? tr("汪汪飞援", "Pup Rescue Coaster") : raft ? tr("雨林峡谷漂流", "River Rafting") : tower ? tr("高空蹦极塔", "Drop Tower") : drive ? tr("儿童迷你驾校", "Driving School") : tr("旋转木马", "Carousel"));
    const kicker =
      cfg.kicker ??
      (coaster
        ? "COASTER · FIRST PERSON"
        : raft
          ? "RIVER RAFTING · FIRST PERSON"
          : tower
            ? `DROP TOWER · ${Math.round(cfg.topHeight ?? 22.5)} M`
            : drive
              ? "KIDS DRIVING SCHOOL · FIRST PERSON"
              : "MERRY-GO-ROUND · RIDE");
    const sub =
      ctx.cfg.intro ??
      (coaster
        ? tr("坐进汪汪救援列车，沿着丛林轨道盘旋俯冲，第一视角感受风从耳边掠过。", "Ride through twisting turns and steep dives in the jungle.")
        : raft
          ? tr("坐上黄色圆艇，穿过木桥，在棕榈树和岩壁之间顺流而下。", "Float under wooden bridges past palms and cliffs.")
          : tower
            ? tr("坐进高空座舱慢慢升到塔顶，在最高点突然释放自由下落，再回弹缓冲稳稳落地。", "Rise to the top, then drop and bounce to a gentle stop.")
            : drive
              ? tr("坐进迷你电动小车，沿着环形小路穿过金色拱门，第一视角当一回小司机。", "Drive under golden arches.")
              : tr("挑一匹彩绘木马坐稳，跟着音乐转盘一起上下起伏，环顾彩灯与顶棚。", "Pick a painted horse and watch the lights as you rise and fall."));
    const dom = buildRideDom(ctx.content, {
      title,
      kicker,
      sub,
      startLabel: cfg.startLabel ?? (coaster ? tr("开始乘坐", "Start ride") : raft ? tr("上船出发", "Board raft") : tower ? tr("登上座舱", "Board") : drive ? tr("上车出发", "Drive") : tr("坐上去玩", "Ride")),
      hint:
        cfg.hint ??
        (coaster || raft || drive
          ? tr("拖动画面环顾四周 · V 切换视角 · M 开关音效 · ESC 离开", "Drag to look · V view · M sound · Esc exit")
          : tr("拖动画面环顾 · V 切换视角 · M 开关音效 · ESC 离开", "Drag to look · V view · M sound · Esc exit")),
      soundOn: !audio.isMuted,
    });
    this.elIntro = dom.elIntro;
    this.elBar = dom.elBar;
    if (raft) this.elBar?.classList.add("raft-bar");
    this.elStatus = dom.elStatus;
    this.elViewBtn = dom.elViewBtn;
    this.elHint = dom.elHint;
    this.elSoundBtn = dom.elSoundBtn;
    this.syncViewBtn();
    this.syncSoundBtn();
    ctx.content.addEventListener("click", this.onClick);
    window.addEventListener("keydown", this.onKey);
    this.offSound = audio.onMuteChange(() => this.syncSoundBtn());

    this.fx = new RideFx();
    this.fx.mount(ctx.content);
  }

  private seatPassengers(): void {
    const riders = this.passengers;
    const { type } = this.cfg;
    const pi = Math.PI;
    if (type === "spin") {
      for (const { ob } of this.ponies) {
        // 立杆原本穿过鞍心。把木马向后移到双手能握住杆的位置，保持原机位。
        ob.translateZ(.46);
        if (this.seat?.parent === ob) this.seat.position.z -= .46;
        riders.add(ob, "saddle", [0, 1.78, .015], pi, 1.12, this.seat?.parent === ob);
      }
      for (const cup of this.cups) {
        // 从杯心移到左座，转头看同伴时不会穿过对方的脸。
        if (this.seat?.parent === cup) this.seat.position.x = -.46;
        for (const side of [-1, 1]) {
          riders.add(cup, "cup", [side * .46, .57, 0], -side * 1.12, 1.08, side === -1 && this.seat?.parent === cup);
        }
      }
    } else if (type === "coaster") {
      this.cars.forEach((car, i) => {
        riders.add(car, i % 2 ? "coasterCheer" : "coaster", [0, .958, -.43], pi, .94, this.seat?.parent === car);
        riders.add(car, i % 2 ? "coaster" : "coasterCheer", [0, .958, .53], pi, .91);
      });
    } else if (type === "tower") {
      const carriage = getNode(this.ctx.glb, this.cfg.carriage ?? "RIDE__tower_carriage");
      if (!carriage) return;
      for (let i = 0; i < 8; i++) {
        const a = i * pi / 4;
        riders.add(carriage, i % 3 ? "lap" : "cheer", [2.65 * Math.sin(a), 1.14, 2.65 * Math.cos(a)], a, 1, i === 0);
      }
    } else if (type === "raft" && this.cars[0]) {
      // 后面的艇已自带乘客。首艇前方留出观景空间。
      for (const a of [-pi / 2, 0, pi / 2]) {
        riders.add(this.cars[0], "raft", [1.61 * Math.sin(a), .62, 1.61 * Math.cos(a)], a + pi, 1.15);
      }
    }
  }

  private mountSpin(): void {
    const glb = this.ctx.glb;
    this.rotor = getNode(glb, this.cfg.rotor ?? "RIDE__carousel_rotor");
    const prefix = this.cfg.ponyPrefix ?? "PONY__";
    this.ponies = findByPrefix(glb, prefix).filter((ob) => /^\d+$/.test(ob.name.slice(prefix.length))).map((ob) => ({ ob, baseY: ob.position.y }));
    this.cups = this.cfg.cupPrefix ? findByPrefix(glb, this.cfg.cupPrefix) : [];
    this.spin = 0.16;
    this.cupSpin = 0.2;
  }

  private mountTower(): void {
    this.tower = new TowerRig(this.ctx.glb, this.cfg);
  }

  private mountDrive(): void {
    this.mountTrack(this.cfg.track ?? "TRACK__drive", this.cfg.carPrefix ?? "CAR__drive_", 0.12);
  }

  private mountTrack(trackName: string, carPrefix: string, bankMax = 0.34): void {
    const glb = this.ctx.glb;
    const track = loadTrackCurve(glb, trackName, bankMax);
    this.curve = track.curve;
    this.path = track.path;
    this.length = track.length;
    this.maxY = track.maxY;
    // 多材质车厢会被 glTF 拆成「父节点 + 子网格」，只取编号结尾的车厢根节点，避免把子网格也当成车摆到轨道上
    const carRe = new RegExp(`^${carPrefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\d+$`);
    this.cars = findByPrefix(glb, carPrefix).filter((o) => carRe.test(o.name)).sort((a, b) => a.name.localeCompare(b.name));
    this.carU = 0;
    this.placeCars(0);
    if (track.curve) {
      const box = new THREE.Box3().setFromPoints(track.curve.getSpacedPoints(64));
      box.getCenter(this.trackCenter);
    }
  }

  private mountCoaster(): void {
    this.mountTrack(this.cfg.track ?? "TRACK__coaster", this.cfg.carPrefix ?? "CAR__coaster_");
    this.cars.forEach((car,i) => rescueCoaster(car,i,false));
  }

  private mountRaft(): void {
    this.mountTrack(this.cfg.track ?? "TRACK__raft", this.cfg.carPrefix ?? "CAR__raft_", 0.05);
    const mesh = getNode(this.ctx.glb, "WATER__river") as THREE.Mesh;
    if (this.curve) this.conveyor = raftLift(this.ctx.glb, this.curve);
    const creek = this.ctx.scene.getObjectByName("ENV__meltwater");
    if (creek instanceof THREE.Mesh && creek.material instanceof THREE.ShaderMaterial)
      creek.material.uniforms.time = this.riverTime;
    this.water = rapidsSurface(mesh,this.riverTime,true);
    const falls = getNode(this.ctx.glb,"ENV__river_cascades") as THREE.Mesh;
    falls.material=cascades(this.riverTime);
    const plants=getNode(this.ctx.glb,"ENV__river_plants") as THREE.Mesh;
    plants.material=(plants.material as THREE.Material).clone();
    plants.material.side=THREE.DoubleSide;
    this.splash = new SplashSystem(this.ctx.scene, 600);
  }

  private targetQuatFor(pos: THREE.Vector3, look: THREE.Vector3): THREE.Quaternion {
    const m = new THREE.Matrix4().lookAt(pos, look, UP);
    return new THREE.Quaternion().setFromRotationMatrix(m);
  }

  private startRide(): void {
    if (this.phase !== "idle" || !this.seat || (!this.curve && this.cfg.type !== "spin" && this.cfg.type !== "tower")) return;
    audio.ensure();
    this.phase = "boarding";
    this.elIntro?.classList.add("leaving");
    window.setTimeout(() => {
      if (this.elIntro) this.elIntro.hidden = true;
    }, 380);
    if (this.elBar) this.elBar.hidden = false;
    if (this.elStatus) this.elStatus.textContent = tr("正在入座…", "Taking your seat…");
    if (this.elHint) {
      this.elHint.classList.add("show");
      window.setTimeout(() => this.elHint?.classList.remove("show"), 4600);
    }
    this.ctx.glb.updateMatrixWorld(true);
    const seat = this.seat!;
    const toPos = seat.getWorldPosition(new THREE.Vector3());
    const toQuat = seat.getWorldQuaternion(new THREE.Quaternion());
    this.startTween(toPos, toQuat, 1.05, () => {
      this.phase = "riding";
      this.look.reset();
      this.lap = 0;
      this.chaseInit = false;
      this.roll = 0;
      this.prevTangentY = 0;
      this.clackDist = 0;
      this.viewMode = "seat";
      this.syncViewBtn();
      this.tower?.reset();
      this.towerPhase = "idle";
      if (this.cfg.type === "spin") {
        if (this.elStatus) this.elStatus.textContent = this.cfg.statusLabel ?? tr("旋转木马 · 正在旋转", "Carousel · Spinning");
        audio.startMusic(this.cfg.ponyPrefix ? "carousel" : "teacups");
      } else {
        audio.startAmbience("park");
      }
    });
  }

  private stopRide(): void {
    if (this.phase !== "riding" && this.phase !== "boarding") return;
    this.phase = "leaving";
    this.tower?.reset();
    audio.stopLoops();
    audio.stopMusic();
    audio.stopAmbience();
    this.fxIntensity = 0;
    if (this.elBar) this.elBar.hidden = true;
    this.startTween(this.overviewPos, this.overviewQuat, 0.95, () => {
      this.phase = "idle";
      if (this.elIntro) {
        this.elIntro.hidden = false;
        this.elIntro.classList.remove("leaving");
      }
      this.viewMode = "seat";
      this.syncViewBtn();
    });
  }

  private views(): ViewMode[] {
    if (this.cfg.type === "spin" || this.cfg.type === "tower") return ["seat", "orbit"];
    return ["seat", "front", "chase", "orbit"];
  }

  private cycleView(): void {
    if (this.phase !== "riding" && this.phase !== "boarding") return;
    const list = this.views();
    const i = list.indexOf(this.viewMode);
    this.viewMode = list[(i + 1) % list.length];
    this.chaseInit = false;
    this.look.reset();
    this.syncViewBtn();
  }

  private syncViewBtn(): void {
    if (!this.elViewBtn) return;
    this.elViewBtn.hidden = false;
    this.elViewBtn.textContent = VIEW_LABEL[this.viewMode];
    this.elViewBtn.setAttribute("aria-pressed", this.viewMode === "seat" ? "false" : "true");
  }

  private toggleSound(): void {
    audio.ensure();
    audio.toggleMuted();
  }

  private syncSoundBtn(): void {
    if (!this.elSoundBtn) return;
    const muted = audio.isMuted;
    this.elSoundBtn.textContent = muted ? tr("音效 关", "Sound off") : tr("音效 开", "Sound on");
    this.elSoundBtn.setAttribute("aria-pressed", muted ? "true" : "false");
  }

  private startTween(toPos: THREE.Vector3, toQuat: THREE.Quaternion, dur: number, done: () => void): void {
    const { camera } = this.ctx;
    this.tween = {
      t: 0,
      dur,
      fromPos: camera.position.clone(),
      toPos: toPos.clone(),
      fromQuat: camera.quaternion.clone(),
      toQuat: toQuat.clone(),
      done,
    };
  }

  private placeCars(u: number): void {
    placeCars(this.cars, this.path, u, this.cfg.type === "raft" ? this.length/this.cars.length : this.cfg.carSpacing ?? 3.4);
  }

  /** 旋转木马 / 极地转转杯：转盘加速、木马上下起伏，茶杯绕自身竖轴自转 */
  private updateSpin(dt: number, time: number): void {
    const glb = this.ctx.glb;
    const active = this.phase === "riding" || this.phase === "boarding";
    const target = active ? (this.cfg.spinSpeed ?? 0.62) : 0.16;
    this.spin += (target - this.spin) * Math.min(1, dt * 1.6);
    if (this.rotor) this.rotor.rotation.y += this.spin * dt;
    if (this.cups.length) {
      const cupTarget = active ? (this.cfg.cupSpin ?? 0.55) : 0.2;
      this.cupSpin += (cupTarget - this.cupSpin) * Math.min(1, dt * 1.6);
      for (const cup of this.cups) cup.rotation.y += this.cupSpin * dt;
    }
    const amp = this.cfg.bobAmp ?? 0.32;
    const speed = this.cfg.bobSpeed ?? 2.1;
    this.ponies.forEach((p, i) => {
      p.ob.position.y = p.baseY + amp * Math.sin(time * speed + (i * Math.PI) / 2);
    });
    glb.updateMatrixWorld(true);
  }

  /** 过山车 / 漂流：沿轨道推进，漂流带水波摇晃与水花 */
  private updateTrack(dt: number, time: number): void {
    const { glb } = this.ctx;
    const path = this.path;
    if (!path) return;
    const raft = this.cfg.type === "raft";
    const drive = this.cfg.type === "drive";
    const y = path.heightAt(this.carU);
    path.tangentAt(this.carU, _tan);
    let target = 0;
    if (this.phase === "riding") {
      if (raft) {
        const cruise = Math.min(this.cfg.speed ?? 7.3, Math.sqrt(3.85 / Math.max(.001, path.kappaAt(this.carU))));
        const drop = THREE.MathUtils.smoothstep(-_tan.y, .09, .48);
        const grip = engagement((1-this.carU)*path.length);
        target = THREE.MathUtils.lerp(THREE.MathUtils.lerp(Math.max(liftSpeed, cruise), 16, drop), liftSpeed, grip);
      } else if (drive) {
        target = this.cfg.speed ?? 4.2;
      } else {
        target = THREE.MathUtils.clamp(Math.sqrt(6.5 * 6.5 + 2 * 9.8 * Math.max(0, this.maxY - y)), 6.5, 17.5);
        // 真实过山车不会在急弯里还满速：按横向加速度上限（约 1.3 g）收过弯速度
        const vLat = Math.sqrt(13 / Math.max(path.kappaAt(this.carU), 1e-3));
        target = Math.max(6.5, Math.min(target, vLat));
      }
    } else if (this.phase === "boarding") {
      target = raft || drive ? 0 : 3.2;
    }
    // 目标速度先做一阶平滑，再限加减速逼近：不让势能公式的逐帧波动变成车身一顿一顿
    this.speedTarget += (target - this.speedTarget) * (1 - Math.exp(-dt / 0.22));
    const accel = raft && this.carSpeed > 7.3 ? 5.4 : this.speedTarget > this.carSpeed ? (raft || drive ? 2.4 : 4.2) : raft || drive ? 2.8 : 5.5;
    const diff = this.speedTarget - this.carSpeed;
    this.carSpeed += Math.sign(diff) * Math.min(Math.abs(diff), accel * dt);
    this.carSpeed = Math.max(0, this.carSpeed);
    if (this.carSpeed > 0.02) {
      // 固定子步长积分：帧率再怎么抖，推进量都是同一个数
      const steps = Math.min(8, Math.max(1, Math.ceil(dt / 0.008)));
      const sub = dt / steps;
      for (let i = 0; i < steps; i++) {
        const prev = this.carU;
        this.carU = (this.carU + (this.carSpeed * sub) / path.length) % 1;
        if (this.phase === "riding" && prev > 0.82 && this.carU < 0.18) this.onLap();
      }
    }
    this.placeCars(this.carU);
    if (raft) {
      const engaged = engagement((1-this.carU)*path.length);
      this.travel = (this.travel + dt * THREE.MathUtils.lerp(liftSpeed, this.carSpeed, engaged)) % 60;
      this.conveyor?.(this.travel);
      if(this.water){
        this.water.mat.uniforms.progress.value=this.carU;
        this.water.mat.uniforms.speed.value=this.carSpeed;
      }
      const sway = this.reducedMotion.matches ? 0 : 1;
      // 皮筏随水波轻轻摇晃
      this.cars.forEach((car, i) => {
        const remaining = ((1-this.carU+i/this.cars.length)%1)*path.length;
        const grip = engagement(remaining);
        car.position.y += .76*grip + sway*(1-grip)*.055 * Math.sin(time * 2.1 + i);
        car.rotateZ(sway*(1-grip)*Math.sin(time * 2.3 + i * 1.4) * 0.022);
        car.rotateX(sway*(1-grip)*Math.sin(time * 1.7 + i) * 0.014);
      });
      if (sway && this.phase === "riding" && this.cars[0]) {
        this.splashAcc += dt;
        const spray = (1-engaged)*THREE.MathUtils.smoothstep(this.carSpeed, 2, 7);
        if (this.splashAcc > 0.12 && spray > .1) {
          this.splashAcc = 0;
          const car = this.cars[0];
          const fwd = _fwd.copy(_tan).setY(0).normalize();
          const sideVec = new THREE.Vector3(-fwd.z, 0, fwd.x);
          for (const side of [-1, 1]) {
            const p = car.position.clone().addScaledVector(fwd, 2.45).addScaledVector(sideVec, side * 2.16);
            const impact = THREE.MathUtils.smoothstep(this.carSpeed, 9, 14) * (1 - THREE.MathUtils.smoothstep(y, 0, 2));
            this.splash?.spawn(p.x, p.y + .14, p.z, 4 + Math.round(36 * impact), .6 + .55 * spray + 1.6 * impact);
          }

        }
      }
    }
    if (this.phase === "riding") this.trackAudio(dt, _tan, raft, drive);
    glb.updateMatrixWorld(true);
  }

  /** 轨道音效：风、车轮轰鸣、接缝卡嗒、俯冲风啸与白闪 */
  private trackAudio(dt: number, tangent: THREE.Vector3, raft: boolean, drive: boolean): void {
    if (audio.isMuted) return;
    const speed = this.carSpeed;
    const speed01 = THREE.MathUtils.clamp((speed - 3) / (raft ? 7 : drive ? 3 : 12), 0, 1);
    const diving = THREE.MathUtils.clamp(-tangent.y, 0, 1);
    audio.wind(speed01 * 0.85 + diving * 0.45, 0.4 + diving * 0.4);
    audio.rumble(raft || drive ? speed01 * 0.5 : speed01 + diving * 0.3);
    this.clackDist += speed * dt;
    if (this.clackDist > (raft ? 4.2 : drive ? 3.6 : 3.1)) {
      this.clackDist = 0;
      if (raft) audio.splash(.22);
      else audio.clack(drive ? .55 : 1);
    }
    if (tangent.y < -0.45 && this.prevTangentY > -0.2) {
      audio.whoosh(raft ? 0.8 : 1.2);
      if (!raft || !this.reducedMotion.matches) this.fx?.flash(raft ? 0.4 : 0.25, raft ? "rgba(214,248,255,0.85)" : "rgba(255,255,255,0.7)");
    }
    this.prevTangentY = tangent.y;
  }

  private onLap(): void {
    this.lap += 1;
    if (audio.isMuted) return;
    audio.chime(this.cfg.type === "raft" ? 620 : 720);
    if (this.lap % 2 === 0) audio.cheer(0.8);
  }

  /** 曲率：侧倾直接取采样表里已平滑的倾角，俯仰取前方 1.6 m 的切向高差，都是连续值 */
  private curvature(): { roll: number; pitch: number } {
    const path = this.path;
    if (!path) return { roll: 0, pitch: 0 };
    path.tangentAt(this.carU, _tan);
    path.tangentAt((this.carU + 1.6 / path.length) % 1, _tan2);
    const pitch = THREE.MathUtils.clamp((_tan2.y - _tan.y) / 1.6, -0.45, 0.45);
    return { roll: path.bankAt(this.carU), pitch };
  }

  /** 高速抖动：以低频惯性晃动为主，只留一丝高频轨道细纹，幅度控制在 2 cm 内 */
  private headShake(time: number, speed01: number): THREE.Vector3 {
    const a = 0.003 + speed01 * speed01 * 0.016;
    const hi = a * 0.16;
    return _shake.set(
      (Math.sin(time * 7.9) * 0.7 + Math.sin(time * 4.6 + 1.7) * 0.5) * a + Math.sin(time * 38.0) * hi,
      (Math.sin(time * 6.4 + 0.7) * 0.6 + Math.sin(time * 3.9) * 0.4) * a * 1.15 + Math.sin(time * 44.0 + 1.1) * hi,
      Math.sin(time * 5.7 + 2.3) * a * 0.35,
    );
  }

  /** 全景视角：绕设施慢转，看得到设施全貌与园外风景 */
  private applyOrbitView(dt: number, focus: THREE.Object3D, time: number, radius = 62, height = 34): void {
    const camera = this.ctx.camera;
    this.orbitAngle += dt * 0.075;
    const target = focus.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0));
    if (this.cfg.type === "raft") target.lerp(this.trackCenter, 0.88);
    const desired = this.trackCenter
      .clone()
      .add(new THREE.Vector3(Math.cos(this.orbitAngle) * radius, height + Math.sin(time * 0.18) * 3, Math.sin(this.orbitAngle) * radius));
    if (!this.chaseInit) {
      this.chaseInit = true;
      this.chasePos.copy(desired);
      this.chaseLook.copy(target);
    } else {
      this.chasePos.lerp(desired, 1 - Math.exp(-2.4 * dt));
      this.chaseLook.lerp(target, 1 - Math.exp(-4 * dt));
    }
    camera.position.copy(this.chasePos);
    camera.lookAt(this.chaseLook);
    camera.rotateY(this.look.yaw);
    camera.rotateX(this.look.pitch);
    this.setFov(52);
  }

  /** 蹦极塔音效：上升风声、塔顶提示音、自由下落风啸 + 白闪、落地闷响 */
  private towerAudio(): void {
    if (!this.tower || this.phase !== "riding") return;
    const phase = this.tower.phase;
    if (phase === this.towerPhase) return;
    const prev = this.towerPhase;
    this.towerPhase = phase;
    if (audio.isMuted) return;
    if (phase === "lift") {
      audio.wind(0.22, 0.35);
      audio.rumble(0.18);
    } else if (phase === "hold") {
      audio.stopLoops();
      audio.chime(880);
    } else if (phase === "drop") {
      audio.whoosh(1.35);
      audio.wind(0.9, 0.6);
      this.fx?.flash(0.4, "rgba(255,255,255,0.75)");
    } else if (phase === "bounce") {
      audio.rumble(0.6);
      audio.splash(0.5);
    } else if (phase === "rest" && prev === "bounce") {
      audio.stopLoops();
      audio.chime(520);
    }
  }

  update(dt: number, time: number): void {
    const { camera } = this.ctx;
    this.dtLast = Math.min(dt, 0.05);
    const spin = this.cfg.type === "spin";
    this.passengers.update(time, this.phase === "idle" ||
      (this.phase === "riding" && (this.viewMode === "orbit" || this.viewMode === "chase")));
    this.riverTime.value = this.reducedMotion.matches ? 0 : time;
    this.splash?.update(dt);
    this.sky?.update(dt, time);
    audio.update(dt);

    if (spin) {
      this.updateSpin(dt, time);
    } else if (this.curve) {
      this.updateTrack(dt, time);
    }
    if (this.tower) {
      this.tower.update(dt, this.phase === "riding");
      this.ctx.glb.updateMatrixWorld(true);
      this.towerAudio();
    }

    // 屏幕速度特效：轨道类按速度、蹦极塔按下落强度
    let fxTarget = 0;
    if (this.phase === "riding" && !spin) {
      const speed01 = THREE.MathUtils.clamp((this.carSpeed - 5) / 11, 0, 1);
      fxTarget = this.viewMode === "orbit" ? speed01 * 0.22 : speed01;
    }
    if (this.tower && this.phase === "riding") fxTarget = Math.max(fxTarget, this.tower.shake * 0.7);
    this.fxIntensity += (fxTarget - this.fxIntensity) * Math.min(1, dt * 4);
    if (this.cfg.type === "raft" && this.reducedMotion.matches) this.fxIntensity = 0;
    this.fx?.update(dt, this.fxIntensity);

    if (this.tween) {
      const tw = this.tween;
      tw.t += dt / tw.dur;
      const k = easeInOut(Math.min(1, tw.t));
      camera.position.lerpVectors(tw.fromPos, tw.toPos, k);
      camera.quaternion.slerpQuaternions(tw.fromQuat, tw.toQuat, k);
      this.setFov(58);
      if (tw.t >= 1) {
        this.tween = null;
        tw.done();
      }
      return;
    }

    if (this.phase === "riding" && !spin && this.curve && this.cars[0]) {
      this.applyTrackView(dt, time);
      return;
    }

    if (this.phase === "riding" && this.seat && (spin || this.tower)) {
      const portrait = camera.aspect < 0.85;
      if (this.viewMode === "orbit") {
        this.applyOrbitView(dt, this.seat, time, spin ? 26 : 52, spin ? 15 : 30);
        this.updateHud();
        return;
      }
      const pos = this.seat.getWorldPosition(new THREE.Vector3());
      const quat = this.seat.getWorldQuaternion(new THREE.Quaternion());
      camera.position.copy(pos);
      camera.quaternion.copy(quat);
      // 木马默认略微朝转盘内侧偏转，乘坐时更容易看到其他木马与中柱
      const inward = spin ? (portrait ? 0.46 : 0.28) : 0;
      camera.rotateY(this.look.yaw + inward);
      camera.rotateX(this.look.pitch + (spin ? (portrait ? -0.24 : -0.14) : -0.1));
      if (this.tower) {
        // 蹦极塔：下落与回弹时镜头抖动并拉大视野，强化失重感
        const shake = this.tower.shake;
        if (shake > 0.01) {
          camera.position.x += (Math.random() - 0.5) * 0.14 * shake;
          camera.position.y += (Math.random() - 0.5) * 0.16 * shake;
          camera.rotateZ((Math.random() - 0.5) * 0.035 * shake);
        }
        this.setFov((portrait ? 86 : 72) + shake * (portrait ? 8 : 10));
      } else {
        this.setFov(portrait ? 86 : 70);
      }
      this.updateHud();
      return;
    }

    // 总览：轻微环绕呼吸感
    const sway = Math.sin(time * 0.22) * 0.018;
    const pos = this.overviewPos.clone().applyAxisAngle(UP, sway);
    camera.position.copy(pos);
    camera.quaternion.copy(this.targetQuatFor(pos, this.overviewLook));
    this.setFov(this.cfg.type==="raft" && this.ctx.root.classList.contains("garden-venue") ? (camera.aspect<.85?70:43) : camera.aspect < 0.85 ? 84 : 58);
  }

  /** 轨道类乘坐镜头：座位 / 车头 / 跟随 / 全景 */
  private applyTrackView(dt: number, time: number): void {
    const { camera } = this.ctx;
    const car = this.cars[0];
    const raft = this.cfg.type === "raft";
    const drive = this.cfg.type === "drive";
    const speed01 = THREE.MathUtils.clamp((this.carSpeed - 4) / (drive ? 4 : 12), 0, 1);
    // 视野与抖动的驱动量都先慢滤波：速度突变时画面不会突然一缩一胀
    this.fxSpeed01 += (speed01 - this.fxSpeed01) * (1 - Math.exp(-dt * 1.6));
    const { roll, pitch } = this.curvature();
    this.rollSmooth += (roll - this.rollSmooth) * (1 - Math.exp(-dt * 4.5));
    this.pitchSmooth += (pitch - this.pitchSmooth) * (1 - Math.exp(-dt * 6));
    const calm = raft && this.reducedMotion.matches;
    if (calm) this.fxSpeed01 = this.rollSmooth = this.pitchSmooth = 0;
    const jitter = calm ? _shake.set(0, 0, 0) : this.headShake(time, speed01);

    if (this.viewMode === "orbit") {
      this.applyOrbitView(dt, car, time, raft ? 76 : 62, raft ? 78 : 34);
      this.updateHud();
      return;
    }

    if (this.viewMode === "chase") {
      const back = raft ? 9.6 : drive ? 7.4 : 10.5;
      const up = raft ? 4.35 : drive ? 3.0 : 5.2;
      this.path!.tangentAt(this.carU, _tan);
      const desiredPos = car.position.clone().addScaledVector(_tan, -back).add(new THREE.Vector3(0, up, 0));
      if (raft) {
        this.path!.sample((this.carU + 1 - back / this.length) % 1, desiredPos);
        desiredPos.y += up;
      }
      const desiredLook = car.position.clone().addScaledVector(_tan, 5.0).add(new THREE.Vector3(0, 1.2, 0));
      if (!this.chaseInit) {
        this.chaseInit = true;
        this.chasePos.copy(desiredPos);
        this.chaseLook.copy(desiredLook);
      } else {
        this.chasePos.lerp(desiredPos, 1 - Math.exp(-6.5 * dt));
        this.chaseLook.lerp(desiredLook, 1 - Math.exp(-7 * dt));
      }
      camera.position.copy(this.chasePos);
      camera.lookAt(this.chaseLook);
      camera.rotateZ(this.rollSmooth * 0.35);
      camera.rotateY(this.look.yaw * 0.7);
      camera.rotateX(this.look.pitch * 0.6 + this.pitchSmooth * 0.15);
      this.setFov((raft ? 62 : drive ? 60 : 66) + this.fxSpeed01 * 8);
      this.updateHud();
      return;
    }

    if (this.viewMode === "front") {
      // 车头视角：站在车鼻上向前看，轨道、天空与远处风景一览无余
      const path = this.path!;
      path.sample((this.carU + (drive ? 0.9 : raft ? 2.5 : 0.8) / this.length) % 1, _nose);
      path.sample((this.carU + (drive ? 7 : 11) / this.length) % 1, _ahead);
      // 坐在车头正上方一点：视线越过车鼻，不糊在车厢上
      camera.position.copy(_nose).addScaledVector(UP, drive ? 1.2 : 1.62).addScaledVector(jitter, 0.7);
      camera.lookAt(_tmpLook.set(_ahead.x, _ahead.y + 1.0, _ahead.z));
      camera.rotateY(this.look.yaw);
      camera.rotateX(this.look.pitch - 0.05);
      camera.rotateZ(this.rollSmooth * 0.8 + this.pitchSmooth * 0.25);
      this.setFov((raft ? 72 : drive ? 68 : 74) + this.fxSpeed01 * 10);
      this.updateHud();
      return;
    }

    // 座位第一视角：贴住座位。车厢姿态本身就带轨道侧倾，这里不再叠一次（叠了就是双重压弯 + 抖动放大）
    const portrait = camera.aspect < 0.85;
    const pos = this.seat!.getWorldPosition(new THREE.Vector3());
    const quat = this.seat!.getWorldQuaternion(new THREE.Quaternion());
    camera.position.copy(pos).add(jitter);
    camera.quaternion.copy(quat);
    // Lead bends from the seat, blending back to the hull on the drop and lift.
    const metres = this.carU * this.length;
    const lead = raft ? THREE.MathUtils.smoothstep(metres, 58, 72)
      * THREE.MathUtils.smoothstep(this.length - metres, 74, 90) : 0;
    if (lead > 0) {
      this.path!.sample(this.carU + 12 / this.length, _ahead);
      _ahead.y = pos.y;
      camera.lookAt(_ahead);
      camera.quaternion.slerp(quat, 1 - .72 * lead);
    }
    camera.rotateY(this.look.yaw);
    camera.rotateX(this.look.pitch - (raft ? .18 - .105 * lead : .1));
    this.setFov((portrait ? 84 : raft || drive ? 68 : 70) + this.fxSpeed01 * 9);
    this.updateHud();
  }

  private setFov(fov: number): void {
    const camera = this.ctx.camera;
    this.fovSmooth += (fov - this.fovSmooth) * (1 - Math.exp(-6.5 * this.dtLast));
    if (Math.abs(camera.fov - this.fovSmooth) > 0.02) {
      camera.fov = this.fovSmooth;
      camera.updateProjectionMatrix();
    }
  }

  private updateHud(): void {
    if (!this.elStatus) return;
    const kmh = Math.round(this.carSpeed * 3.6);
    const sep = '<span class="sep">·</span>';
    const b = (v: string) => `<b>${v}</b>`;
    if (this.cfg.type === "tower" && this.tower) {
      this.elStatus.innerHTML = `${tr("高空蹦极塔", "Drop Tower")}${sep}${b(this.tower.height.toFixed(1))} m${sep}${this.tower.phaseLabel}${sep}${VIEW_LABEL[this.viewMode]}`;
    } else if (this.cfg.type === "coaster") {
      this.elStatus.innerHTML = `${tr("汪汪飞援", "Pup Rescue Coaster")}${sep}${b(String(kmh))} km/h${sep}${tr("第 ", "Lap ")}${b(String(Math.max(1, this.lap + 1)))} ${tr("圈", "")}${sep}${VIEW_LABEL[this.viewMode]}`;
    } else if (this.cfg.type === "raft") {
      this.elStatus.innerHTML = `${tr("雨林漂流", "Rafting")}${sep}${b(String(kmh))} km/h${sep}${tr("第 ", "Lap ")}${b(String(Math.max(1, this.lap + 1)))} ${tr("趟", "")}${sep}${VIEW_LABEL[this.viewMode]}`;
    } else if (this.cfg.type === "drive") {
      this.elStatus.innerHTML = `${tr("迷你驾校", "Driving School")}${sep}${b(String(kmh))} km/h${sep}${tr("第 ", "Lap ")}${b(String(Math.max(1, this.lap + 1)))} ${tr("圈", "")}${sep}${VIEW_LABEL[this.viewMode]}`;
    } else {
      this.elStatus.textContent = this.cfg.statusLabel ?? tr("旋转木马 · 正在旋转", "Carousel · Spinning");
    }
  }

  resize(w: number, h: number): void {
    void w;
    void h;
    this.fx?.resize();
  }

  dispose(): void {
    this.look?.dispose();
    this.water?.dispose();
    this.splash?.dispose();
    this.ctx?.content.removeEventListener("click", this.onClick);
    window.removeEventListener("keydown", this.onKey);
    this.offSound?.();
    this.offSound = null;
    this.fx?.dispose();
    this.fx = null;
    this.sky?.dispose();
    this.sky = null;
    audio.stopLoops();
    audio.stopMusic();
    audio.stopAmbience();
  }
}