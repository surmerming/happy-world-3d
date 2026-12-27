// Query overrides keep the same camera and viewport available for profiling.
const requested = new URLSearchParams(location.search).get("quality");
const touch = matchMedia("(pointer: coarse)").matches;
const cores = navigator.hardwareConcurrency || 6;
export const quality =
  requested === "low" || requested === "high" || requested === "medium"
    ? requested
    : cores <= 4
      ? "low"
      : touch || cores <= 8
        ? "medium"
        : "high";
export const pixelRatio = Math.min(devicePixelRatio || 1, quality === "high" ? 2 : quality === "medium" ? 1.5 : 1);
export const shadowSize = quality === "high" ? 2048 : 1024;
