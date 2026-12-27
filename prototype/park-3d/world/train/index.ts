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

const ACCEL = 5.5;
const DECEL = 7.5;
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

  private wheelDistance = 0;
  private braking = false;

  private depart(): void {
    this.wheelDistance = 0;
    this.braking = false;
    audio.ensure();
    audio.stopEffects();
    audio.trainBell();
  }

  private rollingSound(dt: number, slowing: boolean): void {
    const k = this.speed / CRUISE_SPEED;
    audio.rumble(k * 0.94);
    audio.wind(k * 0.44, 0.18);
    if (slowing && !this.braking) audio.brake();
    this.braking = slowing;

    // 每段铁轨依次经过前后轮，减速时两声间隔随之拉长。
    const before = this.wheelDistance;
    this.wheelDistance += this.speed * dt;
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
    this.carriages.push(buildCarriage("#8fb8ff", "#fff3dc"), buildCarriage("#ffd166", "#ff8a7a"));
    if (garden) {
      this.carriages.push(buildCarriage("#97412b", "#f6dd9c"), buildCarriage("#a87536", "#ffe4ac"));
      for (const car of this.carriages) car.scale.z = 1.18;
    }
    this.group.add(this.engine);
    for (const c of this.carriages) this.group.add(c);
    this.group.traverse((o) => {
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
      view: this.view,
      nextStation: this.nextStationCache,
      station: this.currentStation,
    };
  }

  start(): void {
    this.depart();
    this.riding = true;
    this.paused = false;
    this.currentStation = null;
    this.view = "fp";
    this.camInit = false;
    this.stationIndex = this.findNextIndex(this.trainT);
    this.placeNextStation();
    this.speed = Math.max(this.speed, 1.5);
    this.hooks.onState(this.getState());
  }

  stop(): void {
    if (this.riding) audio.stopEffects();
    this.riding = false;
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

  toggleView(): void {
    if (!this.riding) return;
    this.view = this.view === "fp" ? "map" : "fp";
    this.camInit = false;
    this.hooks.onState(this.getState());
  }

  /** 每帧：推进位置、到站判断与相机跟随 */
  update(dt: number, camera: THREE.PerspectiveCamera): void {
    dt = Math.min(dt, 0.05);
    if (this.riding) {
      const next = this.stations[this.stationIndex];
      let distAhead = Infinity;
      if (next) {
        const raw = (((next.t - this.trainT) % 1) + 1) % 1;
        distAhead = raw * this.length;
      }
      // 按制动距离计算进站目标速度，保证能真正停到站台而不是无限减速
      let target = this.paused ? 0 : CRUISE_SPEED;
      if (!this.paused) {
        const remain = Math.max(0, distAhead);
        const brakeTarget = Math.sqrt(2 * DECEL * remain) * 0.92;
        target = Math.min(target, brakeTarget);
      }
      const diff = target - this.speed;
      const rate = diff > 0 ? ACCEL : DECEL;
      this.speed += Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);

      const arrived = distAhead <= Math.max(0.025, this.speed * dt);
      if (!this.paused && next && (arrived || (distAhead > this.length - 5 && this.speed < 0.4))) {
        // 到站停靠，车头对齐站点
        this.trainT = next.t;
        this.speed = 0;
        this.paused = true;
        audio.stopEffects();
        audio.trainBell();
        this.currentStation = next.station;
        this.stationIndex = (this.stationIndex + 1) % this.stations.length;
        this.placeNextStation();
        this.hooks.onState(this.getState());
      } else {
        if (!this.paused) this.rollingSound(dt, diff < 0);
        this.trainT = (this.trainT + (this.speed * dt) / this.length) % 1;
      }
    } else {
      this.speed = Math.max(0, this.speed - DECEL * 2 * dt);
      if (this.speed > 0) this.trainT = (this.trainT + (this.speed * dt) / this.length) % 1;
    }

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
    if (this.view === "fp") {
      // 骑在驾驶室上方：越过烟囱俯瞰前方轨道，车顶与烟囱只占画面底部
      desiredPos.copy(p).addScaledVector(tangent, -1.0);
      desiredPos.y = p.y + 5.5;
      const aheadT = (this.trainT + 20 / this.length) % 1;
      desiredLook.copy(this.curve.getPointAt(aheadT));
      desiredLook.y = p.y + 3.0;
      camera.fov = 62;
    } else {
      // 全图跟随：从车尾后上方俯瞰，保留部分轨道与园区
      desiredPos.copy(p).addScaledVector(tangent, -30);
      desiredPos.y = p.y + 34;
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