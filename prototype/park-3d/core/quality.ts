// Query overrides keep the same camera and viewport available for profiling.
export const requested = new URLSearchParams(location.search).get("quality");
const touch = matchMedia("(pointer: coarse)").matches;
const cores = navigator.hardwareConcurrency || 6;
export const quality =
  requested === "cinema"
    ? "high"
    : requested === "low" || requested === "high" || requested === "medium"
      ? requested
      : cores <= 4
        ? "low"
        : touch || cores <= 8
          ? "medium"
          : "high";
export const pixelRatio =
  requested === "cinema"
    ? Math.max(1.5, Math.min(devicePixelRatio, 2.5))
    : Math.min(
        devicePixelRatio || 1,
        quality === "high" ? 2 : quality === "medium" ? 1.5 : 1,
      );
export const shadowSize =
  requested === "cinema" ? 4096 : quality === "high" ? 2048 : 1024;

// Ignore background-tab gaps. A short overload window lowers resolution;
// recovery needs several consecutive healthy windows to avoid oscillation.
export function resolutionBudget(max: number, coarse: boolean) {
  const floor = Math.min(max, Math.max(0.75, max * 0.6));
  let ratio = max,
    seconds = 0,
    frames = 0,
    healthy = 0;
  return (dt: number) => {
    if (dt <= 0 || dt > 0.25) return ratio;
    seconds += dt;
    frames++;
    if (seconds < 2) return ratio;
    const fps = frames / seconds;
    seconds = frames = 0;
    if (fps < (coarse ? 27 : 47)) {
      ratio = Math.max(floor, ratio - 0.2);
      healthy = 0;
    } else if (fps >= (coarse ? 29 : 57)) {
      if (++healthy >= 3) {
        ratio = Math.min(max, ratio + 0.1);
        healthy = 0;
      }
    } else healthy = 0;
    return ratio;
  };
}
