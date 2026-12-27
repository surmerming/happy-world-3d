/* 漫游粒子场：萤火虫、彩纸、光点等漂浮粒子。 */
import * as THREE from "three";
import { softDotTexture } from "../../common";

export interface MoteOptions {
  count: number;
  color: string;
  size: number;
  opacity?: number;
  additive?: boolean;
  cx?: number;
  cz?: number;
  rx: number;
  rz: number;
  yMin: number;
  yMax: number;
  /** 垂直速度：正向上飘，负向下落，0 原地漂浮 */
  speedY?: number;
  /** 水平摆动幅度 */
  sway?: number;
}

export class MoteField {
  readonly points: THREE.Points;
  private readonly seeds: { x: number; z: number; y: number; phase: number; speed: number }[] = [];
  private readonly arr: Float32Array;
  private readonly opts: Required<MoteOptions>;
  private readonly tex: THREE.CanvasTexture;

  constructor(parent: THREE.Object3D, opts: MoteOptions) {
    this.opts = {
      opacity: 0.85,
      additive: false,
      cx: 0,
      cz: 0,
      speedY: 0,
      sway: 0.6,
      ...opts,
    };
    const o = this.opts;
    const count = o.count;
    this.arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const s = {
        x: (Math.random() * 2 - 1) * o.rx,
        z: (Math.random() * 2 - 1) * o.rz,
        y: o.yMin + Math.random() * (o.yMax - o.yMin),
        phase: Math.random() * 6.28,
        speed: 0.5 + Math.random() * 0.9,
      };
      this.seeds.push(s);
      this.arr[i * 3] = o.cx + s.x;
      this.arr[i * 3 + 1] = s.y;
      this.arr[i * 3 + 2] = o.cz + s.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.arr, 3));
    this.tex = softDotTexture();
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: o.size,
        map: this.tex,
        color: new THREE.Color(o.color),
        transparent: true,
        opacity: o.opacity,
        depthWrite: false,
        sizeAttenuation: true,
        blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      }),
    );
    this.points.frustumCulled = false;
    parent.add(this.points);
  }

  update(dt: number, time: number, boost = 1): void {
    const o = this.opts;
    const arr = this.arr;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      s.y += (o.speedY + Math.sin(time * 0.6 + s.phase) * 0.18) * s.speed * dt * boost;
      if (s.y > o.yMax) s.y = o.yMin;
      if (s.y < o.yMin) s.y = o.yMax;
      arr[i * 3] = o.cx + s.x + Math.sin(time * 0.7 * s.speed + s.phase) * o.sway;
      arr[i * 3 + 1] = s.y + Math.sin(time * 1.3 * s.speed + s.phase) * 0.14;
      arr[i * 3 + 2] = o.cz + s.z + Math.cos(time * 0.55 * s.speed + s.phase) * o.sway;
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