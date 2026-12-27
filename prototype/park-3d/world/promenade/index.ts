/* 中心大街游客人流：两股家庭人流沿跑道形路线往返散步。 */
import * as THREE from "three";
import { CrowdFigures } from "./figure";

// Two streams of families walk between the crossing and the lake. Store each
// body part in a batch so crowd size does not multiply the number of draws.
export function promenade(scene: THREE.Group) {
  const count = 32;
  const figures = new CrowdFigures(scene, count);
  const { heads, bodies, legs, arms, shoes, packs } = figures;
  const people = Array.from({ length: count }, (_, i) => {
    const lane = i % 2;
    const h = i % 5 === 0 ? 0.75 : 1 + (i % 3) * 0.045;
    return { h, radius: lane ? 2.8 : 1.02, offset: Math.floor(i / 2) / 16 + lane * 0.014, speed: 1.43 + lane * 0.14 };
  });
  return (time: number) => {
    people.forEach(({ radius, h, offset, speed }, i) => {
      // A pair of stadium-shaped walks. Follow the semicircles at each end
      // so the same person turns round instead of respawning at the entrance.
      const span = 68,
        half = span + Math.PI * radius;
      const distance = time * speed + offset * 2 * half;
      const t = distance % half;
      const side = distance % (2 * half) < half ? 1 : -1;
      const yaw = Math.max(0, t - span) / radius;
      const cx = -side * radius * Math.cos(yaw);
      const cz = 65 + side * (Math.min(t, span) - span * 0.5 + radius * Math.sin(yaw));
      figures.setFrame(cx, cz, yaw + (side < 0 ? Math.PI : 0));
      const x = 0,
        z = 0;
      const phase = (distance * 3.65) / h;
      const floor = 0.19;
      const hip = floor + h * (0.94 + 0.037 * Math.cos(2 * phase));
      figures.put(bodies, i, x, hip + 0.39 * h, z, 0.64 * h, 0.58 * h, 0.44 * h);
      figures.put(heads, 2 * i, x, hip + 1.12 * h, z, 0.29 * h, 0.32 * h, 0.29 * h);
      figures.put(heads, 2 * i + 1, x, hip + 1.27 * h, z - 0.05 * h, 0.308 * h, 0.216 * h, 0.31 * h);
      figures.put(packs, i, x, hip + 0.51 * h, z - 0.246 * h, 0.248 * h, 0.318 * h, 0.14 * h);
      for (let k = 0; k < 2; k++) {
        const s = k * 2 - 1,
          stride = Math.sin(phase) * s;
        const footZ = z + 0.365 * h * stride;
        const footY = floor + h * (0.13 + 0.23 * Math.max(0, s * Math.cos(phase)));
        const kneeZ = (footZ + z) * 0.5 + 0.5 * Math.sqrt(Math.max(0, (0.902 * h) ** 2 - (hip - footY) ** 2 - (footZ - z) ** 2));
        const kneeY = (hip + footY) * 0.5;
        const lx = x + s * 0.15 * h,
          ax = x + s * 0.35 * h,
          index = 4 * i + k * 2;
        figures.limb(legs, index, lx, hip, z, kneeY, kneeZ, 0.217 * h);
        figures.limb(legs, index + 1, lx, kneeY, kneeZ, footY, footZ, 0.184 * h);
        figures.put(shoes, 2 * i + k, lx, footY - 0.038 * h, footZ + 0.07 * h, 0.125 * h, 0.094 * h, 0.186 * h);
        const elbow = z - 0.155 * h * stride;
        figures.limb(arms, index, ax, hip + 0.71 * h, z, hip + 0.34 * h, elbow, 0.19 * h);
        figures.limb(arms, index + 1, ax, hip + 0.34 * h, elbow, hip + 0.055 * h, elbow + 0.14 * h - 0.15 * h * stride, 0.151 * h);
      }
    });
    figures.commit();
  };
}