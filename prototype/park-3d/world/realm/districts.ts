import { starship } from "./starship";
import { edges } from "./edges";
import * as T from "three";
import {
  Model,
  cos,
  sin,
  v,
  PI,
  gold,
  ivory,
  mint,
  rose,
  teal,
  ink,
  seeded,
  pathData,
} from "./kit";
import { tr } from "../../locale";
import type { relief } from "./relief";
export const regions = [
  ["gate", "欢乐时光大道", "Clockwork Avenue", 0xe98d49],
  ["lighthouse", "蔚蓝海洋世界", "Azure Bay", 0x258fbd],
  ["polar_world", "极地冰雪王国", "Crystal Peaks", 0x84baed],
  ["cable_east", "云端天空之城", "Cloud Gardens", 0x9394f3],
  ["jungle_coaster", "龙之冒险山谷", "Dragon Valley", 0xe85539],
  ["treehouse", "精灵森林", "Fairy Woods", 0x38a273],
  ["cheer_playland", "糖果欢乐王国", "Candy Kingdom", 0xff6497],
  ["kitty", "樱花童话小镇", "Blossom Town", 0xf68479],
] as const;
export const districtNames = new Map<string, string>(
  regions.map(([id, zh, en]) => [id, tr(zh, en)]),
);
export function whale(m: Model, c: number) {
  m.oval(c, 0, 0, 0, 12, 5, 4.8, 3);
  m.oval(ivory, 1, -1.85, 0, 10.7, 3.5, 4.55, 2);
  m.line(c, 1.8, [-8, 0, 0], [-12, 0.4, 0], [-15, 2, 0], [-17, 4, 0]);
  for (const s of [-1, 1]) {
    m.add(
      new T.SphereGeometry(1, 12, 8).scale(2.3, 0.68, 4.6).rotateY(s * 0.6),
      c,
      -18,
      4,
      s * 3,
    );
    m.add(
      new T.SphereGeometry(1, 12, 8)
        .scale(4, 0.6, 1.65)
        .rotateZ(0.46)
        .rotateY(0.65 * s),
      c,
      -1,
      -3,
      5 * s,
    );
    m.oval(ink, 6, 0.1, 4.14 * s, 0.56, 0.62, 0.44, 1);
    m.oval(ivory, 6.15, 0.32, 4.5 * s, 0.16);
    for (let i = 0; i < 9; i++)
      m.oval(
        0xb2fffa,
        i - 6,
        2.7 + 0.3 * sin(i),
        s * (3.88 - 0.031 * (i - 6) ** 2),
        0.19,
      );
  }
}
export function districts(
  root: T.Group,
  terrain: ReturnType<typeof relief>,
  track: T.Vector3[],
  stops: Map<string, T.Vector3>,
) {
  const { clear } = terrain;
  edges(root, terrain);
  const a = new Model(),
    l = new Model(),
    rng = seeded(325);
  function spire(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: number,
  ) {
    a.drum(ivory, x, y + h / 2, z, r, r * 1.14, h, 14);
    for (const level of [0.1, 0.68, 0.87, 1])
      a.drum(
        level === 0.68 ? c : gold,
        x,
        y + h * level,
        z,
        r * 1.14,
        r * 1.14,
        0.48,
      );
    a.drum(c, x, y + h + r, z, 0.16, r * 1.3, 2 * r, 14);
    l.oval(gold, x, y + h + 2 * r, z, 0.53);
    for (let i = 0; i < 8; i++) {
      const u = x + r * cos((i * PI) / 4),
        w = z + r * sin((i * PI) / 4);
      a.oval(teal, u, y + h * 0.49, w, 0.56, h * 0.16, 0.56, 1);
      l.oval(
        0xffdfa1,
        u + 0.12 * cos((i * PI) / 4),
        y + h * 0.49,
        w + 0.12 * sin((i * PI) / 4),
        0.45,
        h * 0.12,
        0.45,
        1,
      );
    }
  }
  for (const s of [-1, 1]) {
    spire(23 * s, -0.5, 129, 3.5, 15, teal);
    a.line(
      gold,
      0.12,
      [s * 22, 13, 130],
      [s * 14, 10.8, 130],
      [s * 6, 14, 130],
    );
    for (let i = 0; i < 10; i++)
      a.drum(
        [teal, rose, gold][i % 3],
        s * (6 + i * 1.7),
        10.3 + ((i - 5) / 5) ** 2 * 2.9,
        130,
        0.57,
        0,
        1.35,
        4,
      );
  }
  // A layer cake with piped icing and striped candles.
  for (let i = 0; i < 3; i++) {
    const r = 8 - i * 2,
      x = 124,
      y = i * 5,
      z = 13;
    a.drum(i === 1 ? mint : rose, x, y + 2.5, z, r, r, 5);
    a.drum(ivory, x, y + 5, z, r + 0.3, r + 0.3, 0.8);
    for (let k = 0; k < 19; k++)
      a.oval(
        ivory,
        x + r * cos(k * 0.331),
        y + 4.6,
        z + r * sin(k * 0.331),
        0.79,
        1.25,
        0.79,
        1,
      );
  }
  spire(124, 15, 13, 2, 4, rose);
  for (const s of [-1, 1]) {
    spire(124 + s * 7, 0, 16, 2.2, 10, mint);
    for (let i = 0; i < 5; i++) {
      const x = s > 0 && i === 4 ? 116 : 89 + i * 6,
        z = 39 + s * 3.9;
      // Leave the passage between the rainbow gate and doughnut arch open.
      if ((s < 0 && Math.abs(x - 108) < 4) || !clear(x, z, 0.6)) continue;
      a.drum(ivory, x, 2.3, z, 0.18, 0.24, 5);
      a.oval(rose, x, 5, z, 1.3, 1.3, 0.52, 1);
      l.ring(i % 2 ? mint : gold, x, 5, z, 0.85, 0.24, false);
    }
  }
  a.ring(0xc8763d, 108, 1, 32, 4.3, 1.1, false);
  a.ring(rose, 108, 1, 32.5, 4.3, 0.79, false);
  for (let i = 0; i < 18; i++)
    a.oval(
      i % 2 ? mint : ivory,
      108 + 4.3 * cos(i * 0.18),
      1 + 4.3 * sin(i * 0.18),
      33.25,
      0.24,
    );
  // Paw-print cottages
  for (const [x, z, c] of [
    [-112, 75, rose],
    [-122, 82, 0xff9d51],
    [-105, 92, 0xca685a],
  ]) {
    if (!clear(x, z, 4)) continue;
    a.box(ivory, x, 2.8, z, 7, 6, 6);
    a.drum(c, x, 6.7, z, 3.2, 5.8, 3, 4);
    for (const s of [-1, 1]) {
      a.drum(c, x + s * 2.5, 8, z, 0, 1.55, 4, 4);
      a.box(teal, x + s * 2, 3, z + 3, 0.98, 2, 0.2);
    }
    a.oval(0x925348, x, 1, z + 3, 1, 2, 0.2, 1);
    a.oval(rose, x, 5, z + 3, 0.7, 0.57, 0.26, 1);
    for (let k = -1; k <= 1; k++)
      a.oval(rose, x + k * 0.61, 5.9 - 0.2 * Math.abs(k), z + 3, 0.26);
  }
  // Living crown above the existing walkable cabins.
  for (let i = 0; i < 18; i++) {
    const t = i * 2.4,
      r = 6 + 6 * sin(i * 0.72),
      x = 172 + r * cos(t),
      z = -3 + r * sin(t),
      y = 40 + 6 * cos(i * 0.64);
    a.line(
      0x88522d,
      1.23,
      [171, 21, 0],
      [171 + 4 * cos(t), 31, -2 + 4 * sin(t)],
      [x, y, z],
    );
    a.oval([0x279574, 0x93c548, 0x4baa57][i % 3], x, y, z, 7.6, 5.8, 7, 1);
    a.line(0x498137, 0.11, [x, y, z], [x + 2, y - 4, z], [x, y - 11, z]);
    l.oval(0xffdf84, x, y - 11, z, 0.52);
  }
  starship(root);
  // A harbour roof and ice crystals.
  const w = new Model();
  whale(w, 0x368db8);
  const roof = w.finish(root, "ENV__whaleHall");
  roof.position.set(-148, 18, -37);
  roof.scale.setScalar(1.17);
  for (let i = 0; i < 15; i++) {
    const x = -134 + i * 1.6,
      h = 6 + rng() * 10;
    if (!clear(x, -102, 1.7)) continue;
    a.drum(0x87e3fb, x, h * 0.35, -102, 1.45, 1.6, h * 0.7, 5);
    a.drum(0xcbfaff, x, h * 0.85, -102, 0, 1.45, h * 0.3, 5);
  }
  for (const [x, y, z, r] of [
    [45, 72, -152, 10],
    [75, 81, -154, 13],
    [99, 72, -155, 7],
  ]) {
    a.drum(0x808594, x, y - r * 0.6, z, r, 0.5, r * 1.2, 9);
    a.drum(0x7bbd68, x, y, z, r, r, 1.3, 12);
    a.ring(gold, x, y - 0.8, z, r - 0.35, 0.34);
    for (let i = 0; i < 9; i++)
      a.oval(
        ivory,
        x + r * cos(i * 0.7),
        y - 4,
        z + r * sin(i * 0.7),
        4,
        2,
        4,
        1,
      );
    spire(x, y, z, r * 0.24, r * 0.77, 0x419ecc);
  }
  for (let k = 0; k < 6; k++)
    a.line(
      [rose, 0xff9933, gold, mint, 0x60bcff, 0xc89cf5][k],
      0.41,
      [50, 72, -152 + k * 0.82],
      [61, 82, -153 + k * 0.82],
      [67, 81, -154 + k * 0.82],
    );
  // Dragon at the volcanic pass, horns and whiskers frame the tunnel.
  a.line(
    0xad393e,
    2.65,
    [117, 35, -67],
    [123, 43, -68],
    [130, 38, -69],
    [133, 27, -76],
  );
  a.oval(0xcb4937, 133, 26, -77, 6, 4, 5, 2);
  a.oval(0xe77243, 136, 24, -77, 5, 2.3, 4, 1);
  for (const s of [-1, 1]) {
    // Stretched wing membranes share the ribs of the dragon.
    const wing = [
      v(123, 41, -68),
      v(125 + 10 * s, 54, -65),
      v(124 + 17 * s, 49, -63),
      v(124 + 14 * s, 46, -64),
      v(124 + 15 * s, 41, -65),
      v(124 + 9 * s, 43, -65),
    ];
    const faces: T.Vector3[] = [];
    for (let i = 1; i < wing.length - 1; i++)
      faces.push(wing[0], wing[i], wing[i + 1], wing[0], wing[i + 1], wing[i]);
    const membrane = new T.BufferGeometry().setFromPoints(faces);
    membrane.computeVertexNormals();
    a.add(membrane, 0xe4593c, 0, 0, 0);
    for (const i of [1, 2, 4]) a.rod(0x973048, wing[0], wing[i], 0.32);
    a.rod(gold, wing[1], wing[2], 0.36);
    a.line(
      gold,
      0.61,
      [133, 29, -77 + 2 * s],
      [130, 33, -77 + 4 * s],
      [126, 34, -77 + 5 * s],
    );
    l.oval(gold, 135, 27, -77 + 3.7 * s, 1.14, 0.79, 0.48, 1);
    a.oval(ink, 135.4, 27, -77 + 4 * s, 0.4, 0.54, 0.28, 1);
    a.drum(ivory, 138, 22, -77 + s * 2, 0.6, 0, 2, 6);
  }
  // Regional paving along the exported footpath centre lines.
  for (const path of pathData(root)) {
    let last = v(1e4, 0, 0);
    for (const [x, b] of path) {
      const z = -b,
        p = v(x, 0.171, z);
      if (last.distanceTo(p) < 1.8) continue;
      const id =
        z < -96
          ? 2
          : x < -65
            ? z > 52
              ? 7
              : z < -12
                ? 1
                : 5
            : x > 75
              ? z < -32
                ? 4
                : z < 6
                  ? 5
                  : 6
              : 0;
      const color = regions[id][3];
      if (Math.hypot(x / 45, (z + 12) / 27) > 1.22) {
        a.drum(color, x, 0.161, z, 0.36, 0.36, 0.028, id === 7 ? 9 : 4);
        if (id === 7)
          for (let k = -1; k <= 1; k++)
            a.drum(
              rose,
              x + 0.32 * k,
              0.16,
              z - 0.48 + 0.1 * Math.abs(k),
              0.12,
              0.12,
              0.03,
              6,
            );
      }
      last = p;
    }
  }
  // Shelter bands follow the loaded railway. Keep the spring line above the riding camera.
  const pathDataCache = pathData(root).flat();
  const rail = new T.CatmullRomCurve3(track, true);
  const samples = rail.getSpacedPoints(1000);

  for (let j = 0; j < 1000; j += 3) {
    const p = samples[j],
      t = rail.getTangentAt(j / 1000);

    const blossom = p.x < -91 && p.x > -126 && p.z > 85;
    if (!blossom) continue;
    const q = new T.Quaternion().setFromUnitVectors(v(0, 0, 1), t);
    const arch = new T.TorusGeometry(4.35, 0.17, 6, 24, PI).applyQuaternion(q);
    a.add(arch, 0x974c44, p.x, 3.95 + p.y, p.z);
    {
      for (let k = 0; k < 7; k++) {
        const b = v(4.35 * cos((k * PI) / 6), 4.35 * sin((k * PI) / 6), 0)
          .applyQuaternion(q)
          .add(p);
        a.oval(
          k % 2 ? 0xffb5be : 0xff8ca2,
          b.x,
          b.y + 4.65,
          b.z,
          1.7,
          1.26,
          1.62,
          1,
        );
      }
    }
    for (const s of [-1, 1]) {
      const x = p.x + 4.35 * s * t.z,
        z = p.z - 4.35 * s * t.x;
      if (clear(x, z, 0.35))
        a.drum(0x8d4d36, x, 2 + p.y / 2, z, 0.19, 0.36, 4 + p.y, 7);
      l.oval(gold, x, 4.05 + p.y, z, 0.26);
    }
  }
  for (const pos of stops.values()) {
    const i = samples.reduce(
      (b, p, k) =>
        p.distanceToSquared(pos) < samples[b].distanceToSquared(pos) ? k : b,
      0,
    );
    const color =
      regions[
        pos.z > 100
          ? 0
          : pos.x > 132
            ? pos.z > 50
              ? 6
              : 5
            : pos.x > 0
              ? 4
              : pos.z < -100
                ? 2
                : pos.z > 55
                  ? 7
                  : 1
      ][3];
    for (let k = -18; k <= 0; k += 3) {
      const j = (i + k + 1000) % 1000,
        p = samples[j],
        t = rail.getTangentAt(j / 1000);
      a.rod(
        color,
        v(p.x - 2.9 * t.z, p.y + 6.6, p.z + 2.9 * t.x),
        v(p.x + 2.9 * t.z, p.y + 6.6, p.z - 2.9 * t.x),
        0.28,
      );
      for (const s of [-1, 1])
        l.oval(
          gold,
          p.x + s * t.z * 2.9,
          p.y + 6.54,
          p.z - s * t.x * 2.9,
          0.41,
        );
      if (k < 0) {
        const q = samples[(j + 3) % 1000];
        for (const s of [-1, 1])
          a.rod(
            gold,
            v(p.x + s * t.z * 2.9, p.y + 6.6, p.z - s * t.x * 2.9),
            v(q.x + s * t.z * 2.9, q.y + 6.6, q.z - s * t.x * 2.9),
            0.19,
          );
      }
      if (k % 9 === 0)
        for (const s of [-1, 1]) {
          const x = p.x + s * 2.9 * t.z,
            z = p.z - s * 2.9 * t.x;
          if (!pathDataCache.some(([u, b]) => Math.hypot(u - x, b + z) < 1.32))
            a.drum(color, x, (p.y + 6.6) / 2, z, 0.18, 0.29, p.y + 6.6, 7);
        }
    }
  }
  a.finish(root, "ENV__districts");
  l.finish(root, "ENV__districtLights", true);
}
