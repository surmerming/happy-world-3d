import { RIDGE_RISE } from "../garden/elevation";
import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const wood = 0x793f2a,
  oak = 0xd99657,
  brass = 0xffb939,
  ivory = 0xffedc3,
  teal = 0x087e7e,
  iron = 0x2b4957;
const sides = [-1, 1],
  v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const span = 36,
  z0 = -128,
  lawn = 21,
  cx = 68;
export function pathHeight(x: number) {
  if (x < -span) return 19 + 8 * T.MathUtils.smoothstep(x, -92, -38);
  if (x <= span) return 24 + 3 * (x / span) ** 2;
  if (x < 56) return 27 - (6 * (x - span)) / 20;
  return lawn - 2 * T.MathUtils.smoothstep(x, 80, 92);
}

function rail(p: Parts, a: T.Vector3, b: T.Vector3, post = true) {
  const up = (h: number) => v(0, h, 0);
  if (post) {
    p.rod(wood, a, a.clone().add(up(1.32)), 0.089);
    p.drum(brass, a.x, a.y + 1.34, a.z, 0.11, 0.12, 0.1, 8);
  }
  for (const y of [0.5, 1.21])
    p.rod(
      y > 1 ? ivory : iron,
      a.clone().add(up(y)),
      b.clone().add(up(y)),
      y > 1 ? 0.078 : 0.038,
    );
}

// Timber approaches span the railway. Only the abutments are taken down to grade.
function approach(p: Parts, west: boolean) {
  const s = west ? -1 : 1,
    x0 = west ? -96 : 80,
    x1 = west ? -36 : 96;
  for (let x = x0; x < x1; x++) {
    const a = pathHeight(x),
      b = pathHeight(x + 1);
    p.add(
      new T.BoxGeometry(Math.hypot(1, b - a), 0.32, 4).rotateZ(
        Math.atan(b - a),
      ),
      x % 2 ? 0xdfa368 : 0xd6995b,
      x + 0.5,
      (a + b) / 2 - 0.16,
      z0,
    );
    for (const d of sides) {
      const z = z0 + d * 1.94;
      p.rod(wood, v(x, a - 0.37, z), v(x + 1, b - 0.37, z), 0.22);
      if (d > 0 ? x < 84 || x >= 88 : Math.abs(x + 0.5) < 92)
        rail(p, v(x, a, z), v(x + 1, b, z), x % 2 === 0);
      if (x % 4 === 0) {
        const low = v(x + 2, pathHeight(x + 2) - 2.6, z);
        for (const k of [x, x + 4])
          p.rod(wood, low, v(k, pathHeight(k) - 0.4, z), 0.16);
        p.rod(
          wood,
          v(x, a - 2.6, z),
          v(x + 4, pathHeight(x + 4) - 2.6, z),
          0.15,
        );
      }
    }
  }
  p.box(oak, s * 94, 18.84, -131.5, 4, 0.32, 3);
  for (const d of sides) {
    const x = s * 94 + d * 2;
    rail(p, v(x, 19, -130), v(x, 19, -133));
    if (d === s) rail(p, v(x, 19, -126), v(x, 19, -130));
  }
  for (const x of west ? [-94, -88, -49, -38] : [82, 94]) {
    const y = pathHeight(x);
    p.box(0x856d58, x, (y-RIDGE_RISE) / 2 - 1.3, z0, 1.15, y + RIDGE_RISE - 2.6, 1.35);
    for (const d of sides)
      p.rod(wood, v(x, y - 6, z0), v(x, y - 2.4, z0 + d * 1.85), 0.34);
  }
}

function crossing(p: Parts, g: Parts) {
  const cable = (x: number, z: number) => v(x, 27 + 10 * (x / span) ** 2, z);
  for (let x = -span; x < span; x += 2) {
    const a = pathHeight(x),
      b = pathHeight(x + 2);
    g.add(
      new T.BoxGeometry(Math.hypot(2, b - a), 0.15, 4.5).rotateZ(
        Math.atan((b - a) / 2),
      ),
      0x58dbea,
      x + 1,
      (a + b) / 2 - 0.08,
      z0,
    );
    p.box(iron, x, a - 0.13, z0, 0.105, 0.2, 4.9);
    for (const d of sides) {
      const z = z0 + 2.32 * d;
      rail(p, v(x, a, z), v(x + 2, b, z));
      p.rod(teal, v(x, a - 0.14, z), v(x + 2, b - 0.14, z), 0.18);
      p.rod(iron, cable(x, z), cable(x + 2, z), 0.126);
      if (x % 4 === 0) p.rod(iron, v(x, a, z), cable(x, z), 0.06);
      p.drum(brass, x, a + 0.12, z, 0.125, 0.125, 0.16, 8);
    }
  }
  for (const s of sides) {
    const x = span * s;
    p.box(wood, x, 34.2, z0, 1, 1, 6.8);
    p.box(brass, x, 34.7, z0, 1.2, 0.2, 7);
    for (const d of sides) {
      const z = z0 + 2.32 * d;
      p.box(wood, x, 31.7, z, 0.93, 11, 0.93);
      for (const y of [27.5, 33.6, 36.8])
        p.box(brass, x, y, z, 1.04, 0.34, 1.04);
      p.drum(teal, x, 37.9, z, 0, 1.14, 1.8, 4);
      p.add(new T.IcosahedronGeometry(0.26, 1), brass, x, 38.9, z);
      p.rod(iron, cable(x, z), v(x + s * 12, pathHeight(x + s * 12), z), 0.13);
      p.rod(wood, v(x, 32, z), v(x, 34, z0), 0.18);
    }
  }
  // Broad stone footings stop short of the tracks on either side.
  for (const s of sides) {
    const x = s * span;
    p.box(wood, x, 26.5, z0, 5, 1, 6.2);
    const base = z0 - s * 1.55;
    for (let i = -Math.ceil(RIDGE_RISE/4); i < 6; i++) {
      const y = i * 4 + 2;
      p.drum(i % 2 ? 0x867566 : 0x9a8978, x, y, base, 2.22, 2.55, 4.25, 8);
      p.drum(0x6b6053, x, y + 2, base, 2.55, 2.55, 0.34, 8);
    }
    for (const d of sides) {
      p.rod(wood, v(x, 20, base), v(x, 26, z0 + d * 2.5), 0.55);
      p.rod(
        wood,
        v(x, 19, base),
        v(x + s * 8, pathHeight(x + s * 8) - 0.5, z0 + d * 1.75),
        0.34,
      );
    }
    p.box(0x917f6b, x, 25, base, 3.6, 2, 3.6);
  }
  for (let x = 36; x < 56; x++) {
    const a = pathHeight(x),
      b = pathHeight(x + 1);
    for (let j = 0; j < 2; j++)
      p.box(
        j ? oak : 0xe5ab72,
        x + 0.25 + j * 0.5,
        a - 0.2 - j * 0.15,
        z0,
        0.5,
        0.42,
        4,
      );
    for (const s of sides) {
      const z = z0 + s * 1.96;
      rail(p, v(x, a, z), v(x + 1, b, z), x % 2 === 0);
      p.rod(wood, v(x, a - 0.4, z), v(x + 1, b - 0.4, z), 0.3);
    }
  }
}

function blossom(p: Parts, x: number, z: number, h: number) {
  p.rod(wood, v(x, lawn, z), v(x + 0.3, lawn + h * 0.65, z), 0.37);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      r = i === 5 ? 0 : h * 0.31;
    const b = v(
      x + r * Math.sin(a),
      lawn + h * (i === 5 ? 1 : 0.69 + 0.12 * Math.cos(a)),
      z + r * Math.cos(a),
    );
    p.rod(wood, v(x, lawn + h * 0.38, z), b, 0.19);
    p.add(
      new T.DodecahedronGeometry(h * 0.32).scale(1, 0.79, 1),
      [0xf889a2, 0xffb6bf, 0xff99af][i % 3],
      b.x,
      b.y,
      b.z,
    );
  }
}

function garden(p: Parts) {
  // Stepped rock bluff behind the rail curve, braced out under the terrace.
  for (let i = 0; i < 9; i++) {
    const x = 56 + i * 3;
    const h = 17 + 2.6 * Math.sin(i * 4) ** 2;
    p.add(
      new T.CylinderGeometry(3.8, 4.6, h+RIDGE_RISE, 7).scale(1, 1, 1.42),
      [0x99846c, 0x746354, 0x87796b][i % 3],
      x,
      (h-RIDGE_RISE) / 2,
      -128 + i * 0.55,
    );
    p.drum(0x76983f, x, h, -128 + i * 0.55, 3.6, 3.9, 0.7, 7);
  }
  // Broken ledges and pockets of greenery soften the cut face above the tracks.
  for (let i = 0; i < 11; i++) {
    const x = 55 + i * 2.55,
      z = -123.8 + 0.42 * i;
    for (let j = -2; j < 3; j++) {
      const a = i * 4 + j * 2.4,
        y = 6 + j * 5 + Math.cos(a) * 1.1;
      p.add(
        new T.DodecahedronGeometry(1).rotateY(a).scale(3.25, 4.3, 2.6),
        [0x928371, 0x756859, 0xa1927e][(j + i + 3) % 3],
        x,
        y,
        z,
      );
      if ((i + j) % 3 !== 0) {
        p.add(
          new T.IcosahedronGeometry(1, 1).scale(2.35, 0.82, 1.5),
          0x5b902f,
          x,
          y + 2.45,
          z + 1.46,
        );
        for (let k = 0; k < 4; k++)
          p.add(
            new T.IcosahedronGeometry(0.76),
            k % 2 ? 0x85b539 : 0x649c32,
            x + Math.sin(k + a),
            y + 2.42 - k * 0.46,
            z + 2.42,
          );
      }
    }
  }
  p.box(wood, cx, 20.32, -126, 24, 1.17, 20);
  p.box(0x89b647, cx, 20.92, -126, 23.9, 0.15, 19.9);
  p.box(0xf3d29a, cx, 20.98, -128, 24, 0.1, 4);
  p.box(0xf3d29a, cx, 20.98, -121, 10, 0.12, 10);
  for (const s of sides) {
    for (let i = 0; i < 10; i++) {
      const x = cx + 12 * s,
        z = -136 + 2 * i;
      if (z !== -130 && z !== -128) rail(p, v(x, lawn, z), v(x, lawn, z + 2));
      if (i < 6)
        rail(
          p,
          v(cx + 2 * i * s, lawn, -136),
          v(cx + 2 * (i + 1) * s, lawn, -136),
        );
    }
    for (let i = 0; i < (s < 0 ? 0 : 2); i++)
      rail(
        p,
        v(cx + (8 + i * 2) * s, lawn, -116),
        v(cx + (10 + i * 2) * s, lawn, -116),
      );
    for (const back of [false, true]) {
      const x = cx + s * (back ? 8 : 8.6),
        z = back ? -133 : -121;
      p.drum(0xba7144, x, 21.28, z, 2.74, 2.55, 0.56);
      p.drum(ivory, x, 21.58, z, 2.85, 2.85, 0.16);
      p.drum(0x408435, x, 21.72, z, 2.74, 2.77, 0.18);
      blossom(p, x, z, back ? 6.6 : 5.6);
      for (let i = 0; i < 44; i++) {
        const a = i * 2.4,
          r = 1.1 + (i % 5) * 0.33;
        const u = x + r * Math.sin(a),
          w = z + r * Math.cos(a);
        p.add(
          new T.IcosahedronGeometry(0.47),
          i % 2 ? 0x539932 : 0x368341,
          u,
          21.94,
          w,
        );
        p.add(
          new T.IcosahedronGeometry(0.25),
          [0xff5577, ivory, brass, 0xfe9cbf][i % 4],
          u,
          22.3,
          w,
        );
      }
    }
    for (const d of sides) {
      const x = cx + s * 5.6,
        z = -123 + d * 1.1;
      p.box(iron, x, 21.36, z, 0.6, 0.72, 0.14);
    }
    for (let j = 0; j < 3; j++)
      p.box(oak, cx + s * (5.3 + 0.26 * j), 21.73, -123, 0.23, 0.12, 3.4);
    p.box(wood, cx + s * 5.95, 22.1, -123, 0.13, 0.75, 3.4);
  }
  // Flower medallion inlaid in the path, with scattered cherry petals.
  p.drum(0xce844b, cx, 21.05, -127, 2.65, 2.65, 0.04, 40);
  p.drum(ivory, cx, 21.08, -127, 2.49, 2.49, 0.04, 40);
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    p.add(
      new T.CylinderGeometry(0.65, 0.65, 0.03, 14).scale(1, 1, 1.44).rotateY(a),
      0xf18182,
      cx + 1.25 * Math.sin(a),
      21.12,
      -127 + 1.25 * Math.cos(a),
    );
  }
  p.drum(brass, cx, 21.15, -127, 0.65, 0.65, 0.04);
  for (let i = 0; i < 104; i++) {
    const a = i * 2.4;
    p.add(
      new T.IcosahedronGeometry(0.11).scale(1, 0.17, 0.64).rotateY(a),
      i % 2 ? 0xff99ae : 0xffd4d7,
      cx + 11 * Math.sin(a),
      21.066,
      -124 + 5 * Math.cos(7 * a),
    );
  }
  // Small scalloped pavilion with a two-tone tiled roof.
  p.drum(0xd8a36a, cx, 21.1, -132.8, 3.45, 3.6, 0.24, 8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      x = cx + 2.92 * Math.sin(a),
      z = -132.8 + 2.92 * Math.cos(a);
    p.drum(wood, x, 23.3, z, 0.16, 0.2, 4.3, 8);
    p.drum(brass, x, 24.95, z, 0.27, 0.27, 0.36, 8);
  }
  p.drum(ivory, cx, 25.44, -132.8, 4.22, 4.22, 0.24, 8);
  p.drum(teal, cx, 26.22, -132.8, 1.7, 4.36, 1.38, 8);
  p.drum(0x14a29b, cx, 27.65, -132.8, 0.16, 1.74, 1.5, 8);
  p.add(new T.IcosahedronGeometry(0.39, 1), brass, cx, 28.46, -132.8);
}

function overlook(p: Parts, g: Parts, railing: Parts) {
  const pt = (i: number, r: number, y: number) =>
    v(
      cx + r * Math.cos((i * Math.PI) / 24),
      y,
      -116 + r * Math.sin((i * Math.PI) / 24),
    );
  for (const [r, h, y, c] of [
    [8, 0.93, 20.43, wood],
    [8.1, 0.15, 20.72, brass],
    [8, 0.13, 20.95, oak],
    [6, 0.045, 21.04, ivory],
    [5.75, 0.045, 21.07, 0xe9b776],
  ]) {
    p.add(
      new T.CylinderGeometry(r, r, h, 24, 1, false, -Math.PI / 2, Math.PI),
      c,
      cx,
      y,
      -116,
    );
    p.box(c, cx, y, -116, r * 2, h, 0.08);
  }
  for (let i = 0; i < 24; i++) {
    const a = pt(i, 7.93, 21),
      b = pt(i + 1, 7.93, 21);
    railing.rod(wood, pt(i, 7.93, 22.25), pt(i + 1, 7.93, 22.25), 0.095);
    if (i % 2 === 0) railing.drum(brass, a.x, 21.65, a.z, 0.083, 0.1, 1.3, 8);
    g.add(
      new T.BoxGeometry(a.distanceTo(b), 1.18, 0.075).rotateY(
        Math.PI / 2 - ((i + 0.5) * Math.PI) / 24,
      ),
      0x85e3ed,
      (a.x + b.x) / 2,
      21.61,
      (a.z + b.z) / 2,
    );
    if (i % 3 === 0) p.rod(ivory, pt(i, 1, 21.1), pt(i, 5.7, 21.1), 0.052);
  }
  for (const s of sides) {
    p.rod(wood, v(cx + s * 5, 10, -123), v(cx + s * 4, 20, -111), 0.45);
    const x = cx + s * 4.9,
      z = -111.8;
    p.drum(iron, x, 21.76, z, 0.115, 0.2, 1.5);
    p.drum(brass, x, 22.52, z, 0.3, 0.3, 0.42);
    p.rod(teal, v(x + 0.36, 22.5, z - 0.48), v(x - 0.6, 22.72, z + 0.8), 0.25);
    p.rod(
      brass,
      v(x - 0.52, 22.7, z + 0.7),
      v(x - 0.64, 22.73, z + 0.86),
      0.31,
    );
  }
}

export function buildRidge(parsed: ExteriorParse, deckRail: T.Group) {
  const solid = new T.MeshStandardMaterial({ vertexColors: true });
  const glass = new T.MeshStandardMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.46,
    roughness: 0.16,
    side: T.DoubleSide,
    depthWrite: false,
  });
  parsed.treeItems = parsed.treeItems.filter(
    ([, x, , z]) =>
      !(x > 49 && x < 84 && z < -106 && z > -139) &&
      !(Math.abs(x) < 100 && Math.abs(z - z0) < 5),
  );
  function site(
    id: string,
    anchor: T.Vector3,
    build: (p: Parts, g: Parts) => void,
  ) {
    const p = new Parts(),
      g = new Parts(),
      group = new T.Group();
    build(p, g);
    group.add(p.mesh(solid));
    if (g.pieces.length) {
      const panes = g.mesh(glass);
      panes.castShadow = false;
      group.add(panes);
    }
    if (id === "ridge_view") group.add(deckRail);
    group.position.y = RIDGE_RISE;
    anchor.y += RIDGE_RISE;
    group.userData.poiId = id;
    return { id, group, anchor };
  }
  return [
    site("ridge_bridge", v(0, 29, z0), (p, g) => {
      approach(p, true);
      crossing(p, g);
    }),
    site("ridge_garden", v(cx, 29, -128), (p) => {
      approach(p, false);
      garden(p);
    }),
    site("ridge_view", v(cx, 23, -110), (floor) => {
      const frame = new Parts(), panels = new Parts();
      overlook(floor, panels, frame);
      const panes = panels.mesh(glass);
      panes.castShadow = false;
      deckRail.add(frame.mesh(solid), panes);
    }),
  ];
}
