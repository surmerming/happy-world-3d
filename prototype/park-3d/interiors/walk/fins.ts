import * as T from "three";
import { bout, variation } from "./behavior";

// Both swimmers face -Z in the tank. The new ray already lies flat.
export function alignFins(g: T.BufferGeometry, ray: boolean) {
  if (!ray) g.rotateY(-Math.PI / 2 + 0.19);
  g.center();
  const box = g.boundingBox!;
  const scale = ray ? 3.25 / (box.max.x - box.min.x) : 1.45 / (box.max.z - box.min.z);
  g.scale(scale, scale, scale);
}

// The disc bends progressively towards the tips. The turtle's shell stays
// rigid while its foreflippers sweep down and back from the shoulders.
export function finPoses(ray: boolean) {
  return [0, Math.PI / 2].map((offset) => (x: number, y: number, z: number) => {
    const span = Math.abs(x);
    if (ray) {
      const tip = T.MathUtils.smoothstep(span, 0.29, 1.7);
      const wave = offset - span * 1.15 - z * 0.56;
      return [-x * tip * 0.048 * Math.cos(wave), tip * 0.59 * Math.sin(wave), 0.09 * tip * Math.cos(wave)];
    }
    const fin = T.MathUtils.smoothstep(span, 0.34, 0.53) * (1 - T.MathUtils.smoothstep(z, 0, 0.32));
    const phase = offset - 0.9 * span;
    return [Math.sign(x) * fin * 0.085 * Math.sin(phase), 0.32 * fin * Math.sin(phase), 0.15 * fin * Math.cos(phase)];
  });
}

export function finCycle(time: number, index: number, ray: boolean) {
  const period = (ray ? 9.4 : 7.8) + index * 0.63;
  const t = time + 2.7 * index + (ray ? 0 : 1.6);
  const cycle = Math.floor(t / period);
  const elapsed = t - cycle * period;
  const start = period * (0.44 + 0.22 * variation(index + 2, cycle));
  const coast = bout(elapsed, start, period, 1.1);
  // Build a small lead while stroking and spend it on the glide. Both
  // displacement and its derivative vanish at the cycle boundary.
  const pushing = elapsed < start;
  const span = pushing ? start : period - start;
  const u = (pushing ? elapsed : period - elapsed) / span;
  const lead = 0.12 * period;
  const pace = time + lead * u * u * (3 - 2 * u);
  const rate = 1 + (pushing ? 1 : -1) * lead * 6 * u * (1 - u) / span;
  return { coast, pace, rate, t };
}

export function stroke(weights: number[], time: number, index: number, ray: boolean) {
  const { coast, t } = finCycle(time, index, ray);
  const beat = t * (ray ? 2.35 : 3.4) + 0.38 * Math.sin(t * 0.77);
  weights[0] = (1 - coast) * Math.cos(beat);
  weights[1] = (1 - coast) * Math.sin(beat) + (ray ? 0 : 0.28) * coast;
}
