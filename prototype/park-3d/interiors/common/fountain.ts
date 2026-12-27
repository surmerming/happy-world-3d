/* 抛物线喷泉粒子：按喷头规格持续喷出水流，支持整体强度调节与间歇占空比，
   供戏水广场与中心湖音乐喷泉共用。 */
import * as THREE from "three";
import { softDotTexture } from "./effects";

export interface FountainJet {
  base: [number, number, number];
  count: number;
  /** 向上初速度（米/秒） */
  vy: number;
  vx?: number;
  vz?: number;
  /** 水平随机扩散速度幅度 */
  spread?: number;
  /** 间歇喷水占空比 0–1，默认持续喷 */
  duty?: number;
  /** 发射点随机抖动半径 */
  jitter?: number;
}

interface Particle {
  base: THREE.Vector3;
  vx: number;
  vz: number;
  vy: number;
  off: number;
  duty: number;
}

const G = 9.8;

export class FountainFx {
  readonly points: THREE.Points;
  /** 喷泉整体强度：1 为设计高度，>1 更高更远 */
  power = 1;
  private readonly particles: Particle[] = [];
  private readonly arr: Float32Array;
  private readonly tex: THREE.CanvasTexture;
  private readonly gravity: number;

  constructor(
    parent: THREE.Object3D,
    jets: FountainJet[],
    opts: { color?: string; size?: number; opacity?: number; gravity?: number; blending?: boolean } = {},
  ) {
    this.gravity = opts.gravity ?? G;
    for (const jet of jets) {
      for (let i = 0; i < jet.count; i++) {
        const jitter = jet.jitter ?? 0.08;
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * jitter;
        this.particles.push({
          base: new THREE.Vector3(jet.base[0] + Math.cos(a) * r, jet.base[1], jet.base[2] + Math.sin(a) * r),
          vx: (jet.vx ?? 0) + (Math.random() - 0.5) * 2 * (jet.spread ?? 0),
          vz: (jet.vz ?? 0) + (Math.random() - 0.5) * 2 * (jet.spread ?? 0),
          vy: jet.vy * (0.9 + Math.random() * 0.2),
          off: Math.random() * 3.2,
          duty: jet.duty ?? 1,
        });
      }
    }
    this.arr = new Float32Array(this.particles.length * 3);
    for (let i = 0; i < this.particles.length; i++) this.arr[i * 3 + 1] = -999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.arr, 3));
    this.tex = softDotTexture();
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: opts.size ?? 0.34,
        map: this.tex,
        color: new THREE.Color(opts.color ?? "#eafcff"),
        transparent: true,
        opacity: opts.opacity ?? 0.9,
        depthWrite: false,
        sizeAttenuation: true,
        blending: opts.blending ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    parent.add(this.points);
  }

  update(time: number): void {
    const p = this.power;
    for (let i = 0; i < this.particles.length; i++) {
      const s = this.particles[i];
      const vy = s.vy * p;
      const flight = (2 * vy) / this.gravity;
      if (vy <= 0.05 || flight <= 0.02) {
        this.arr[i * 3 + 1] = -999;
        continue;
      }
      const cycle = flight / s.duty;
      const tau = (((time + s.off) % cycle) + cycle) % cycle;
      if (tau > flight) {
        this.arr[i * 3 + 1] = -999;
        continue;
      }
      const t = tau;
      const x = s.base.x + s.vx * p * t;
      const z = s.base.z + s.vz * p * t;
      const y = s.base.y + vy * t - 0.5 * this.gravity * t * t;
      this.arr[i * 3] = x;
      this.arr[i * 3 + 1] = y;
      this.arr[i * 3 + 2] = z;
    }
    (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.tex.dispose();
    this.points.removeFromParent();
  }
}