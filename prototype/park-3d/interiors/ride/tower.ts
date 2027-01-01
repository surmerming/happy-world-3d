import { tr } from "../../locale";
/* 高空蹦极塔升降座舱：升到塔顶 → 高空悬停 → 自由下落 → 回弹缓冲 → 平稳落地，循环演出。
   座舱节点 RIDE__tower_carriage 的世界 y 坐标 = 初始高度 + 当前升高量。 */
import * as THREE from "three";
import { easeInOut, getNode } from "../common";
import type { RideConfig } from "../../core/types";

export type TowerPhase = "idle" | "lift" | "hold" | "drop" | "bounce" | "rest";

const BOUNCE_DUR = 0.95;
const REST_DUR = 1.25;

const PHASE_LABEL: Record<TowerPhase, string> = {
  idle: tr("准备出发", "Ready"),
  lift: tr("上升中", "Rising"),
  hold: tr("高空悬停", "At the top"),
  drop: tr("自由下落", "Free fall"),
  bounce: tr("回弹缓冲", "Rebound"),
  rest: tr("平稳落地", "Landed"),
};

export class TowerRig {
  private readonly carriage: THREE.Object3D | null;
  private readonly baseY: number;
  private readonly top: number;
  private readonly liftDur: number;
  private readonly holdDur: number;
  private readonly dropDur: number;
  private readonly bounceH: number;
  private readonly cycle: number;
  private clock = 0;
  private y = 0;
  private shakeAmt = 0;
  phase: TowerPhase = "idle";

  constructor(glb: THREE.Object3D, cfg: RideConfig) {
    this.carriage = getNode(glb, cfg.carriage ?? "RIDE__tower_carriage");
    this.baseY = this.carriage?.position.y ?? 0;
    this.top = cfg.topHeight ?? 22.5;
    this.liftDur = cfg.liftDur ?? 5.2;
    this.holdDur = cfg.holdDur ?? 1.5;
    this.dropDur = cfg.dropDur ?? 0.85;
    this.bounceH = cfg.bounceHeight ?? 2.2;
    this.cycle = this.liftDur + this.holdDur + this.dropDur + BOUNCE_DUR + REST_DUR;
  }

  get height(): number {
    return this.y;
  }

  get shake(): number {
    return this.shakeAmt;
  }

  get phaseLabel(): string {
    return PHASE_LABEL[this.phase];
  }

  reset(): void {
    this.clock = 0;
    this.y = 0;
    this.shakeAmt = 0;
    this.phase = "idle";
    this.apply();
  }

  private apply(): void {
    if (this.carriage) this.carriage.position.y = this.baseY + this.y;
  }

  update(dt: number, active: boolean): void {
    if (!active) {
      if (this.phase !== "idle") this.reset();
      return;
    }
    this.clock += dt;
    if (this.clock >= this.cycle) this.clock -= this.cycle;
    const t = this.clock;
    const liftEnd = this.liftDur;
    const holdEnd = liftEnd + this.holdDur;
    const dropEnd = holdEnd + this.dropDur;
    const bounceEnd = dropEnd + BOUNCE_DUR;

    if (t < liftEnd) {
      this.phase = "lift";
      this.y = this.top * easeInOut(t / liftEnd);
      this.shakeAmt = 0;
    } else if (t < holdEnd) {
      // 塔顶悬停：座舱轻微上下呼吸，制造“随时要掉下去”的紧张感
      this.phase = "hold";
      this.y = this.top + Math.sin((t - liftEnd) * 9) * 0.06;
      this.shakeAmt = 0.12;
    } else if (t < dropEnd) {
      const p = (t - holdEnd) / this.dropDur;
      this.phase = "drop";
      this.y = this.top * (1 - Math.pow(p, 2.2));
      this.shakeAmt = 1;
    } else if (t < bounceEnd) {
      const p = (t - dropEnd) / BOUNCE_DUR;
      this.phase = "bounce";
      this.y = this.bounceH * 4 * p * (1 - p);
      this.shakeAmt = 0.55 * (1 - p);
    } else {
      this.phase = "rest";
      this.y = 0;
      this.shakeAmt = 0;
    }
    this.apply();
  }
}