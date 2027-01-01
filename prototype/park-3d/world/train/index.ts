import { chocolateCoach } from "../props/chocolateCoach";
import { treeGate } from "../garden/treehouse";
import { audio } from "../../core/audio";
import { garden } from "../garden";
/* 穿园小火车：CatmullRomCurve3 弧长采样驱动车头与车厢，支持第一人称 / 全图跟随视角与到站停靠。 */
import * as THREE from "three";
import { buildCarriage, buildEngine } from "../props";
import type { RideState, RideView, Station } from "../../core/types";
import { placeTrainCars } from "./cars";
import { buildRoute, type StationStop } from "./route";

export interface TrainHooks {
  onState: (state: RideState) => void;
}

const ACCEL = 2;
const DECEL = 2.5;
const CRUISE_SPEED = 12.5; // m/s，绕园一周约 75 秒


export class Train {
  readonly curve: THREE.CatmullRomCurve3;
  readonly length: number;
  readonly group = new THREE.Group();
  readonly engine: THREE.Group;
  readonly carriages: THREE.Group[] = [];

  private readonly stations: StationStop[];
  private readonly hooks: TrainHooks;
  private readonly camPosSmoothed = new THREE.Vector3();
  private readonly camLookSmoothed = new THREE.Vector3();
  private camInit = false;

  private readonly wheels: THREE.Object3D[] = [];
  private wheelDistance = 0;
  private onBridge=false;
  private braking = false;

  private depart(): void {
    this.wheelDistance = 0;
    this.braking = false;
    audio.ensure();
    audio.stopEffects();
    audio.trainBell();
  }

  private rollingSound(travel: number, slowing: boolean): void {
    const bridge=garden&&this.engine.position.y>6&&Math.abs(this.engine.position.x)<14
    if(bridge&&!this.onBridge)audio.bridgeWhistle()
    this.onBridge=bridge
    const k = this.speed / CRUISE_SPEED;
    audio.rumble(k * 0.94);
    audio.wind(k * 0.44, 0.18);
    if (slowing && !this.braking) audio.brake();
    this.braking = slowing;

    // 每段铁轨依次经过前后轮，减速时两声间隔随之拉长。
    const before = this.wheelDistance;
    this.wheelDistance += travel;
    if (before < 1.65 && this.wheelDistance >= 1.65) audio.clack(0.23 * k);
    if (this.wheelDistance >= 6) {
      this.wheelDistance -= 6;
      audio.clack(0.36 * k);
    }
  }

  private trainT = 0;
  private speed = 0;
  private stationIndex = 0;
  private riding = false;
  private paused = false;
  private nonstop = false;
  private view: RideView = "fp";
  private currentStation: Station | null = null;

  constructor(scene: THREE.Scene, trackPoints: THREE.Vector3[], stations: Station[], stationPos: Map<string, THREE.Vector3>, hooks: TrainHooks) {
    this.hooks = hooks;
    const route = buildRoute(trackPoints, stations, stationPos);
    this.curve = route.curve;
    this.length = route.length;
    this.stations = route.stations;

    // 初始停在入口广场站
    const gate = this.stations.find((s) => s.station.id === "gate");
    this.trainT = gate ? gate.t : 0;
    this.stationIndex = this.findNextIndex(this.trainT);

    // 模型
    this.engine = buildEngine();
    this.carriages.push(buildCarriage("#1264ef", "#fff3dc", garden), buildCarriage("#f32c33", "#fff3dc"));
    if (garden) {
      this.carriages.push(buildCarriage("#00b69d", "#fff3dc"), buildCarriage("#ffab00", "#fff3dc", false, chocolateCoach));
    }
    this.group.add(this.engine);
    for (const c of this.carriages) this.group.add(c);
    this.group.traverse((o) => {
      if (o.userData.rollingRadius) this.wheels.push(o);
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = false;
      }
    });
    scene.add(this.group);
    this.placeCars();
    this.placeNextStation();
  }

  get stationCount(): number {
    return this.stations.length;
  }

  private findNextIndex(t: number): number {
    for (let i = 0; i < this.stations.length; i++) {
      if (this.stations[i].t > t + 0.002) return i;
    }
    return 0;
  }

  private placeNextStation(): void {
    this.nextStationCache = this.stations[this.stationIndex]?.station ?? null;
  }
  private nextStationCache: Station | null = null;

  getState(): RideState {
    return {
      riding: this.riding,
      paused: this.paused,
      nonstop: this.nonstop,
      view: this.view,
      nextStation: this.nextStationCache,
      station: this.currentStation,
    };
  }

  start(landmark?: THREE.Vector3): void {
    if (landmark) {
      // Start far enough upstream to see the entire arch before entering.
      const points = this.curve.getSpacedPoints(Math.ceil(this.length));
      let closest = 0;
      points.forEach((point, i) => {
        if (point.distanceToSquared(landmark) < points[closest].distanceToSquared(landmark)) closest = i;
      });
      this.trainT = (closest / (points.length - 1) - 40 / this.length + 1) % 1;
      this.speed = 0;
      this.placeCars();
    }
    this.depart();
    this.riding = true;
    this.paused = false;
    this.currentStation = null;
    this.view = "fp";
    this.camInit = false;
    this.stationIndex = this.findNextIndex(this.trainT);
    this.placeNextStation();
    this.skipLateStop();
    this.hooks.onState(this.getState());
  }

  stop(): void {
    if (this.riding) audio.stopEffects();
    this.riding = false;
    this.nonstop = false;
    this.paused = false;
    this.currentStation = null;
    this.hooks.onState(this.getState());
  }

  continueRide(): void {
    if (!this.riding || !this.paused) return;
    this.depart();
    this.paused = false;
    this.currentStation = null;
    this.placeNextStation();
    this.hooks.onState(this.getState());
  }

  // 临近站台才恢复停站时，制动距离不足就继续驶向下一站。
  private skipLateStop(): void {
    const next = this.stations[this.stationIndex];
    if (!next || this.nonstop) return;
    const distance = ((next.t - this.trainT + 1) % 1) * this.length;
    if (distance < this.speed ** 2 / (2 * DECEL)) {
      this.stationIndex = (this.stationIndex + 1) % this.stations.length;
      this.placeNextStation();
    }
  }

  toggleNonstop(): void {
    if (!this.riding) return;
    this.nonstop = !this.nonstop;
    this.skipLateStop();
    if (this.nonstop && this.paused) this.continueRide();
    else this.hooks.onState(this.getState());
  }

  toggleView(): void {
    if (!this.riding) return;
    const views:RideView[]=garden?["fp","map","seat","cinema","bird"]:["fp","map"]
 this.view=views[(views.indexOf(this.view)+1)%views.length]
    this.camInit = false;
    this.hooks.onState(this.getState());
  }

  /** 每帧：推进位置、到站判断与相机跟随 */
  update(dt: number, camera: THREE.PerspectiveCamera): void {
    dt = Math.min(dt, 0.05);
    const start = this.trainT;
    if (this.riding) {
      const next = this.stations[this.stationIndex];
      let distAhead = Infinity;
      if (next) {
        const raw = (((next.t - this.trainT) % 1) + 1) % 1;
        distAhead = raw * this.length;
      }
      // 按制动距离计算进站目标速度，保证能真正停到站台而不是无限减速
      let target = this.paused ? 0 : CRUISE_SPEED;
      if (!this.paused && !this.nonstop) {
        // 本帧平均速度走过的距离 + 帧末制动距离 ≤ 到站距离。
        const half = DECEL * dt / 2;
        const brakeTarget = Math.max(0, Math.sqrt(Math.max(0,
          half ** 2 + DECEL * (2 * distAhead - this.speed * dt))) - half);
        target = Math.min(target, brakeTarget);
      }
      const previous = this.speed;
      const diff = target - this.speed;
      const rate = diff > 0 ? ACCEL : DECEL;
      this.speed += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);

      const travel = (previous + this.speed) * dt / 2;
      const arrived = !this.paused && next && distAhead <= travel + 1e-8;
      if (arrived && !this.nonstop) {
        this.trainT = next.t;
        this.speed = 0;
        this.paused = true;
        audio.stopEffects();
        audio.trainBell();
        this.currentStation = next.station;
      } else if (!this.paused) {
        this.rollingSound(travel, diff < 0);
        this.trainT = (this.trainT + travel / this.length) % 1;
      }
      if (arrived) {
        this.stationIndex = (this.stationIndex + 1) % this.stations.length;
        this.placeNextStation();
        this.hooks.onState(this.getState());
      }
    } else {
      const coast = Math.min(dt, this.speed / DECEL);
      const travel = coast * (this.speed - DECEL * coast / 2);
      this.speed = Math.max(0, this.speed - DECEL * dt);
      this.trainT = (this.trainT + travel / this.length) % 1;
    }

    const travel = (this.trainT - start + (this.trainT < start ? 1 : 0)) * this.length;
    for (const wheel of this.wheels) wheel.rotation.x += travel / wheel.userData.rollingRadius;
    this.placeCars();
    if (this.riding) this.followCamera(dt, camera);
  }

  private placeCars(): void {
    placeTrainCars(this.curve, this.length, this.trainT, this.engine, this.carriages);
  }

  private followCamera(dt: number, camera: THREE.PerspectiveCamera): void {
    const p = this.engine.position;
    const tangent = this.curve.getTangentAt(this.trainT);
    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();
    const angle=this.trainT*Math.PI*12
    if(this.view==="seat"){
      const c=this.carriages[0]
      desiredPos.set(0,2.24,0).applyQuaternion(c.quaternion).add(c.position)
      desiredLook.set(10,2.16,3).applyQuaternion(c.quaternion).add(c.position)
      camera.fov=69
      this.camInit=false
    }else if(this.view==="bird"){
      desiredPos.copy(p).add(new THREE.Vector3(0,112,32))
      desiredLook.copy(p)
      camera.fov=57
    }else if(this.view==="cinema"){
      const side=Math.sin(angle)>0?1:-1
      desiredPos.copy(p).addScaledVector(tangent,18*Math.cos(angle))
      desiredPos.x+=side*tangent.z*23
      desiredPos.z-=side*tangent.x*23
      desiredPos.y+=14+7*Math.cos(angle)
      desiredLook.copy(p).addScaledVector(tangent,-7)
      camera.fov=47
    }else if (this.view === "fp") {
      // 骑在驾驶室上方：越过烟囱俯瞰前方轨道，车顶与烟囱只占画面底部
      desiredPos.copy(p).addScaledVector(tangent, -1.0);
      desiredPos.y = p.y + 5.5;
      const aheadT = (this.trainT + 20 / this.length) % 1;
      desiredLook.copy(this.curve.getPointAt(aheadT));
      desiredLook.y += 3.3;
      camera.fov = 62;
    } else {
      // 全图跟随：从车尾后上方俯瞰，保留部分轨道与园区
      desiredPos.copy(p).addScaledVector(tangent, -30);
      desiredPos.y = p.y + 34;
      // Swing outside the canopy while the trailing camera crosses the arch.
      if (garden) {
        const blend = 1 - THREE.MathUtils.smoothstep(p.distanceTo(treeGate), 36, 78);
        desiredPos.x += 36 * blend;
        desiredPos.y += 12 * blend;
        // Follow the train from the park side as it passes the lighthouse.
        const bay = 1 - THREE.MathUtils.smoothstep(Math.hypot(p.x + 178, p.z + 48), 32, 73);
        desiredPos.x += 32 * bay;
        desiredPos.y += 9 * bay;
      }
      desiredLook.copy(p);
      desiredLook.y = p.y + 1.5;
      camera.fov = 52;
    }
    camera.updateProjectionMatrix();
    if (!this.camInit) {
      this.camInit = true;
      this.camPosSmoothed.copy(desiredPos);
      this.camLookSmoothed.copy(desiredLook);
    } else {
      const k = 1 - Math.exp(-6.5 * dt);
      this.camPosSmoothed.lerp(desiredPos, k);
      this.camLookSmoothed.lerp(desiredLook, 1 - Math.exp(-8 * dt));
    }
    camera.position.copy(this.camPosSmoothed);
    camera.lookAt(this.camLookSmoothed);
  }
}