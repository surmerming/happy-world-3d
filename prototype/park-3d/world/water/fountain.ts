/* 喷泉粒子：外环花式水柱 + 内环高喷 + 中心主水柱（对照设计图的大喷泉）。 */
import * as THREE from "three";
import { garden } from "../garden";
import type { LakeInfo } from "./shader";

function softDotTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(230,250,255,0.85)");
  g.addColorStop(1, "rgba(220,246,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFountain(lakeMesh: THREE.Mesh, lake: LakeInfo): (time: number) => void {
  const WATER_Y = -0.36;
  type Seed = { base: THREE.Vector3; vel: THREE.Vector3; period: number; phase: number };
  const seeds: Seed[] = [];
  const addNozzle = (
    base: THREE.Vector3,
    inward: THREE.Vector3,
    tangent: THREE.Vector3,
    per: number,
    vyMin: number,
    vyMax: number,
    inwardMin: number,
    inwardMax: number,
    spread: number,
    period: number,
  ) => {
    for (let i = 0; i < per; i++) {
      const s = (i / Math.max(1, per - 1) - 0.5) * spread;
      const vel = new THREE.Vector3()
        .addScaledVector(inward, inwardMin + Math.random() * (inwardMax - inwardMin))
        .addScaledVector(tangent, s)
        .setY(vyMin + Math.random() * (vyMax - vyMin));
      seeds.push({ base: base.clone(), vel, period: garden ? (2 * vel.y) / 9.8 : period * (0.85 + Math.random() * 0.3), phase: Math.random() });
    }
  };
  const rings = [
    { nozzles: 16, radius: 14.2, per: garden ? 105 : 26, vy: [9.6, 12.8], inward: [0.9, 1.6], spread: 0.8, period: 1.55 },
    { nozzles: 8, radius: 7.2, per: garden ? 105 : 26, vy: [13.5, 17.2], inward: [0.25, 0.7], spread: 0.5, period: 1.85 },
  ];
  for (const ring of rings) {
    for (let n = 0; n < ring.nozzles; n++) {
      const a = (Math.PI * 2 * n) / ring.nozzles + 0.2;
      const base = new THREE.Vector3(lake.cx + ring.radius * Math.cos(a), WATER_Y, lake.cz + ring.radius * Math.sin(a) * 0.98);
      const inward = new THREE.Vector3(lake.cx - base.x, 0, lake.cz - base.z).normalize();
      const tangent = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
      addNozzle(base, inward, tangent, ring.per, ring.vy[0], ring.vy[1], ring.inward[0], ring.inward[1], ring.spread, ring.period);
    }
  }
  // 中心主水柱
  {
    const base = new THREE.Vector3(lake.cx, WATER_Y, lake.cz);
    addNozzle(base, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), garden ? 340 : 30, 17.5, 21.0, 0, 0, 1.6, 2.1);
  }
  if (garden) {
    // 戏水广场的水帘与鲸鱼水柱在花园模型中，动态水花只落在池边四处。
    for (const x of [95, 103]) {
      for (const z of [54, 66]) {
        addNozzle(new THREE.Vector3(x, .74, z), new THREE.Vector3(1,0,0),
          new THREE.Vector3(0,0,1), 14, 4.5, 6, -.18, .18, .24, 1.6);
      }
    }
  }
  const count = seeds.length;
  const positions = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: garden ? 1.46 : 1.85,
      map: softDotTexture(),
      transparent: true,
      opacity: garden ? 0.82 : 0.95,
      depthWrite: false,
      color: new THREE.Color("#f4fdff"),
      sizeAttenuation: true,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 3;
  lakeMesh.parent?.add(points);

  const G = -9.8;
  return (time: number) => {
    for (let k = 0; k < count; k++) {
      const s = seeds[k];
      const tt = (((time / s.period + s.phase) % 1) + 1) % 1;
      const t = tt * s.period;
      const x = s.base.x + s.vel.x * t;
      let y = s.base.y + s.vel.y * t + 0.5 * G * t * t;
      const z = s.base.z + s.vel.z * t;
      if (y < WATER_Y - 0.1) y = WATER_Y - 6; // 落水后隐藏
      positions[k * 3] = x;
      positions[k * 3 + 1] = y;
      positions[k * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
  };
}