import * as T from "three";

// Local metres from the rail arch. Meshes and first-person movement share these surfaces.
export const deckZ = 4.6;
export const cabins = [
  { x: -10, y: 13, scale: 0.86, roof: 0x088a87 },
  { x: 3, y: 14, scale: 1.17, roof: 0xef4821 },
  { x: 18, y: 12.5, scale: 0.9, roof: 0xffa31b },
];
export const crossings = cabins.slice(1).map((b, i) => {
  const a = cabins[i],
    start = a.x + 4.35 * a.scale,
    end = b.x - 4.35 * b.scale;
  return {
    start,
    end,
    height: (t: number) => T.MathUtils.lerp(a.y, b.y, t) - 1.9 * t * (1 - t),
  };
});
export const slideRadius = 5.4;
export const slideTurn = Math.PI * 2.5;
export const slideLength = Math.hypot(
  slideRadius * slideTurn,
  cabins[2].y - 0.5,
);
export function chute(t: number, r = slideRadius) {
  const angle = Math.PI / 2 - t * slideTurn;
  return new T.Vector3(
    cabins[2].x + r * Math.sin(angle),
    T.MathUtils.lerp(cabins[2].y, 0.5, t),
    deckZ + r * Math.cos(angle),
  );
}
