import { MathUtils } from "three";

// Use the observation clock so a slow-motion replay repeats the same decisions.
export function variation(seed: number, interval: number) {
  const x = Math.sin(seed * 71.317 + interval * 43.175) * 43758.5453;
  return x - Math.floor(x);
}

export function bout(t: number, start: number, end: number, ease: number) {
  return MathUtils.smoothstep(t, start, start + ease) * (1 - MathUtils.smoothstep(t, end - ease, end));
}

export const feedDuration = 2.6;

// Integrate an eased launch and braking phase. Speed reaches zero on contact.
export function flightProgress(elapsed: number, duration: number) {
  const ramp = Math.min(1.8, duration * 0.22);
  const t = Math.min(duration, elapsed);
  const edge = Math.min(t, duration - t);
  if (edge >= ramp) return (t - 0.5 * ramp) / (duration - ramp);
  const u = edge / ramp;
  const distance = (ramp * u ** 3 * (1 - 0.5 * u)) / (duration - ramp);
  return t < ramp ? distance : 1 - distance;
}
