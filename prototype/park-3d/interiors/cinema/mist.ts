/* 5D 影院水雾粒子：银幕前方的细密水雾，随 mist 时间轴事件强弱变化。 */
import * as THREE from "three";
import { softDotTexture } from "../common";

export class MistSystem {
  private points: THREE.Points | null = null;
  private seeds: { vel: THREE.Vector3; off: THREE.Vector3; period: number; phase: number }[] = [];
  private anchor = new THREE.Vector3(0, 1, -6.5);

  constructor(private readonly scene: THREE.Scene) {}

  build(anchor: THREE.Vector3): void {
    this.anchor.copy(anchor);
    const count = 150;
    const positions = new Float32Array(count * 3);
    this.seeds = [];
    for (let i = 0; i < count; i++) {
      const vel = new THREE.Vector3((Math.random() - 0.5) * 2.2, 0.45 + Math.random() * 1.15, 1.3 + Math.random() * 2.4);
      const off = new THREE.Vector3((Math.random() - 0.5) * 15.5, Math.random() * 1.4, (Math.random() - 0.5) * 2.4);
      this.seeds.push({ vel, off, period: 1.5 + Math.random() * 1.1, phase: Math.random() });
      positions[i * 3 + 1] = -50;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.15,
      map: softDotTexture(),
      color: new THREE.Color("#e8fbff"),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.points = pts;
    this.scene.add(pts);
  }

  reset(): void {
    if (this.points) (this.points.material as THREE.PointsMaterial).opacity = 0;
  }

  update(amp: number, time: number): void {
    const pts = this.points;
    if (!pts) return;
    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity = Math.min(0.85, amp * 1.3);
    if (amp <= 0.001) return;
    const attr = pts.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const tt = (((time / s.period + s.phase) % 1) + 1) % 1;
      const life = tt * s.period;
      arr[i * 3] = this.anchor.x + s.off.x + s.vel.x * life;
      arr[i * 3 + 1] = this.anchor.y + s.off.y + s.vel.y * life;
      arr[i * 3 + 2] = this.anchor.z + s.off.z + s.vel.z * life;
    }
    attr.needsUpdate = true;
  }

  dispose(): void {
    if (!this.points) return;
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.points.removeFromParent();
    this.points = null;
  }
}