import * as T from "three";
import {
  Model,
  cos,
  sin,
  PI,
  gold,
  ivory,
  mint,
  rose,
  teal,
  seeded,
} from "./kit";
import type { relief } from "./relief";

// Soft borders below ride clearance, interspersed with shaded rest areas.
export function edges(root: T.Group, { clear }: ReturnType<typeof relief>) {
  const shrubs = new Model(),
    decor = new Model(),
    rng = seeded(109);
  const plots = [
    [126, 88, 14, 10, 0xefa955],
    [138, 18, 12, 10, 0x67ccb6],
    [59, 65, 20, 14, 0x8bcfef],
    [108, 22, 18, 14, 0xff7894],
    [99, 60, 16.9, 16.3, 0x76d7eb],
    [138, 53, 19.9, 16, 0xffbf38],
    [-148, -37, 18, 15, 0x49bec5],
    [-104, -94, 17, 12, 0xabe7f4],
    [-96, 78, 16, 13, 0xff99aa],
  ];
  for (const [x, z, w, d, c] of plots) {
    for (let i = 0; i < 54; i++) {
      const a = (i * PI) / 27,
        dx = cos(a),
        dz = sin(a);
      if (Math.abs(dx) < 0.32 || Math.abs(dz) < 0.2 || sin(a * 4) > 0.78)
        continue;
      const u = x + dx * w,
        t = z + dz * d;
      if (!clear(u, t, 0.97)) continue;
      const r = 0.66 + rng() * 0.55;
      shrubs.oval(i % 2 ? 0x569854 : 0x8bbc54, u, 0.37, t, r, r * 0.85, r, 1);
      for (let k = 0; k < 3; k++)
        shrubs.oval(
          k === 0 ? ivory : c,
          u + 0.44 * cos(k * 2),
          0.4 + r * 0.75,
          t + 0.44 * sin(k * 2),
          0.23,
        );
    }
  }
  // Striped parasols and picnic tables.
  for (const [x, z, c] of [
    [156, 73, rose],
    [86, 90, mint],
    [80, 31, gold],
    [53, 88, teal],
    [-118, 62, rose],
    [-164, -57, teal],
    [120, 30, rose],
    [-73, 89, rose],
  ]) {
    if (!clear(x, z, 2.4)) continue;
    decor.drum(0x805033, x, 1.75, z, 0.08, 0.13, 3.5);
    for (let j = 0; j < 10; j++)
      decor.add(
        new T.CylinderGeometry(0.1, 2.5, 1, 2, 1, true, (j * PI) / 5, PI / 5),
        j % 2 ? ivory : c,
        x,
        3.45,
        z,
      );
    decor.oval(gold, x, 4, z, 0.2);
    decor.drum(0x9c693d, x, 1, z, 1.25, 1.2, 0.15, 12);
    for (const s of [-1, 1]) {
      decor.box(0xb57b45, x + 1.62 * s, 0.65, z, 0.64, 0.15, 2.15);
      for (const k of [-1, 1])
        decor.box(teal, x + 1.62 * s, 0.32, z + 0.77 * k, 0.34, 0.62, 0.24);
    }
  }
  // Miniature dig camp with fossil ribs.
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++) {
      const x = 117 + j * 3.5,
        z = 88 + 9 * s;
      if (!clear(x, z, 0.6)) continue;
      decor.line(
        ivory,
        0.19,
        [x, 0.22, z],
        [x + 0.36, 2, z],
        [x + 0.3, 3.8, z - s],
        [x, 4.3, z - 2 * s],
      );
    }
  }
  for (const x of [92, 114, 133, 149]) {
    const z = x === 149 ? 30 : 8;
    if (!clear(x, z, 1.6)) continue;
    for (let k = 0; k < 3; k++) {
      decor.box([mint, gold, rose][k], x, 1 + k * 1.33, z, 1.85, 1.32, 1.85);
      for (let j = 0; j < k + 1; j++)
        decor.oval(
          ivory,
          x + (j - k * 0.5) * 0.5,
          1 + k * 1.33,
          z + 0.94,
          0.19,
        );
    }
  }
  // Canopy mushrooms below the old tree.
  for (let j = 0; j < 34; j++) {
    const x = 158 + rng() * 35,
      z = rng() * 27 - 8;
    if (!clear(x, z, 0.8)) continue;
    const h = 0.46 + rng();
    decor.drum(ivory, x, h * 0.5, z, 0.18, 0.32, h, 7);
    decor.oval(j % 2 ? rose : gold, x, h, z, 0.75, 0.42, 0.75, 1);
    for (const k of [-1, 1])
      decor.oval(ivory, x + 0.32 * k, h + 0.36, z, 0.125);
  }
  // Branching corals and fans along the tidal edge.
  for (let k = 0; k < 22; k++) {
    const x = -188 + cos(k * 0.31) * 9,
      z = -33 + k * 0.92;
    if (!clear(x, z, 1.6)) continue;
    const c = k % 2 ? 0xff7654 : 0xf7b757;
    for (const s of [-1, 1])
      decor.line(
        c,
        0.14,
        [x, 0, z],
        [x, 0.88, z],
        [x + s * 0.61, 1.35, z],
        [x + s * 0.56, 2.2, z],
      );
  }
  shrubs.finish(root, "ENV__gardenBorders");
  decor.finish(root, "ENV__realmDetails");
}
