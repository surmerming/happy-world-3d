import { canopy, sunbreaks } from "./canopy";
import { cabins, crossings, chute, slideRadius, deckZ } from "./tree-layout";
import { room } from "./tree-rooms";
import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const tau = Math.PI * 2,
  wood = 0x70391f,
  bark = 0x92502a,
  honey = 0xd18b43,
  trim = 0xffc14c,
  cream = 0xffedbc;
const radial = (a: number, r: number, y: number) =>
  v(Math.sin(a) * r, y, Math.cos(a) * r);

// The east rail runs north at x=168. Keep the centre open up to the cab camera.
export const treeGate = v(168, 0, 2);
export function clearing(x: number, z: number) {
  return (
    1 -
    T.MathUtils.smoothstep(Math.hypot((x - 183) / 14, (z - 5) / 16), 0.87, 1.26)
  );
}

function limb(p: Parts, nodes: number[][], color = bark) {
  const curve = new T.CatmullRomCurve3(nodes.map(([x, y, z]) => v(x, y, z)));
  const n = (nodes.length - 1) * 4;
  const g = new T.TubeGeometry(curve, n, 1, 12);
  const pos = g.attributes.position;
  for (let i = 0; i <= n; i++) {
    const t = curve.getUtoTmapping(i / n, 0) * (nodes.length - 1);
    const k = Math.min(nodes.length - 2, Math.floor(t));
    const r = T.MathUtils.lerp(nodes[k][3], nodes[k + 1][3], t - k);
    const center = curve.getPointAt(i / n);
    for (let j = 0; j <= 12; j++) {
      const index = i * 13 + j;
      const point = v(0, 0, 0)
        .fromBufferAttribute(pos, index)
        .sub(center)
        .multiplyScalar(r * (1 + 0.09 * Math.cos(j * Math.PI)))
        .add(center);
      pos.setXYZ(index, point.x, point.y, point.z);
    }
  }
  const facets = g.toNonIndexed();
  facets.computeVertexNormals();
  p.add(facets, color, 0, 0, 0);
}

function orb(p: Parts, c: number, a: T.Vector3, r: number, h = r, d = r) {
  p.add(new T.IcosahedronGeometry(1, 1).scale(r, h, d), c, a.x, a.y, a.z);
}

function cottage(
  p: Parts,
  lights: Parts,
  base: T.Vector3,
  s: number,
  roof: number,
) {
  const { x, y, z } = base;
  const ring = (
    c: number,
    h: number,
    top: number,
    bottom: number,
    height: number,
  ) => p.drum(c, x, y + h * s, z, top * s, bottom * s, height * s, 12);
  ring(wood, -0.65, 4.5, 2.6, 1);
  ring(honey, -0.15, 4.6, 4.6, 0.32);
  ring(wood, 3.9, 3.25, 3.25, 0.32);
  ring(trim, 4.12, 4, 4, 0.23);
  ring(roof, 4.9, 2.35, 4.12, 1.4);
  ring(roof, 6.48, 1.1, 2.48, 1.86);
  ring(roof, 8.32, 0.12, 1.21, 1.94);
  ring(trim, 7.43, 1.17, 1.24, 0.14);
  orb(p, trim, base.clone().add(v(0, 9.36 * s, 0)), 0.33 * s);
  const top = y + 11 * s;
  p.rod(wood, v(x, top - 2 * s, z), v(x, top, z), 0.065 * s);
  p.add(
    new T.ConeGeometry(0.51 * s, 1.8 * s, 3).rotateZ(-Math.PI / 2),
    roof === 0x088a87 ? 0xff5831 : 0xffcc40,
    x + 0.9 * s,
    top - 0.4 * s,
    z,
  );
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) * tau) / 16;
    const point = (angle: number, h: number) =>
      radial(angle, 4.36 * s, h * s).add(base);
    p.rod(wood, point(a, 0), point(a, 1.18), 0.09 * s);
    const east = i === 3,
      west = i === 11;
    if (!(east || (west && x !== cabins[0].x)))
      p.rod(honey, point(a, 1), point(a + tau / 16, 1), 0.085 * s);
    if (i % 2 === 0) orb(lights, 0xffba38, point(a, 1.26), 0.16 * s);
  }
}

function bridge(p: Parts, lights: Parts, span: (typeof crossings)[number]) {
  const count = 20,
    length = span.end - span.start;
  const at = (i: number, side = 0, h = 0) =>
    v(
      span.start + (length * i) / count,
      span.height(i / count) + h,
      deckZ + side,
    );
  for (let i = 0; i <= count; i++) {
    const m = at(i);
    const rise = at(i + 0.5).y - at(i - 0.5).y;
    const stride = length / count;
    p.add(
      new T.BoxGeometry(Math.hypot(stride, rise) * 0.96, 0.13, 2.1).rotateZ(
        Math.atan2(rise, stride),
      ),
      i % 2 ? honey : 0xb26c39,
      m.x,
      m.y,
      m.z,
    );
    for (const side of [-0.93, 0.93]) {
      if (i % 4 === 0) {
        p.rod(wood, at(i, side), at(i, side, 1.47), 0.085);
        orb(lights, 0xffb834, at(i, side, 1.53), 0.16);
      }
      if (i < count)
        for (const h of [-0.11, 0.7, 1.31])
          p.rod(wood, at(i, side, h), at(i + 1, side, h), 0.064);
    }
  }
}

function slide(p: Parts) {
  const path = (r: number) =>
    new T.CatmullRomCurve3(
      Array.from({ length: 81 }, (_, i) => chute(i / 80, r)),
    );
  const inner = path(slideRadius - 1),
    outer = path(slideRadius + 1);
  p.box(honey, 22.58, cabins[2].y - 0.12, deckZ, 1.84, 0.22, 1.8);
  for (let i = 0; i < 3; i++) {
    const x = 22.1 + i * 0.42;
    for (const sign of [-1, 1]) {
      p.rod(
        cream,
        v(x, cabins[2].y, deckZ + sign * 0.32),
        v(x + 0.18, cabins[2].y, deckZ),
        0.04,
      );
    }
  }
  p.rod(
    wood,
    v(21.9, cabins[2].y + 0.9, deckZ - 0.76),
    v(23.9, cabins[2].y + 0.9, deckZ - 0.76),
    0.075,
  );
  for (const x of [22.6, 23.4])
    p.rod(
      wood,
      v(x, cabins[2].y, deckZ - 0.76),
      v(x, cabins[2].y + 0.9, deckZ - 0.76),
      0.075,
    );
  for (let i = 0; i < 80; i++) {
    const a = inner.getPoint(i / 80),
      b = outer.getPoint(i / 80),
      c = inner.getPoint((i + 1) / 80),
      d = outer.getPoint((i + 1) / 80);
    const g = new T.BufferGeometry().setFromPoints([
      a,
      b,
      c,
      c,
      b,
      d,
      c,
      b,
      a,
      d,
      b,
      c,
    ]);
    g.computeVertexNormals();
    p.add(g, 0xff9321, 0, 0, 0);
    if (i % 10 === 0) p.rod(wood, v(18, a.y - 0.78, deckZ), b, 0.09);
  }
  for (const curve of [new T.CatmullRomCurve3(inner.points.slice(2)), outer])
    p.add(new T.TubeGeometry(curve, 80, 0.31, 7), trim, 0, 0.18, 0);
}

export function buildTreehouse(parsed: ExteriorParse) {
  const keep = ([, x, , z]: number[]) =>
    clearing(x, z) < 0.01 && Math.hypot(x - 163, z - 2) > 8;
  parsed.treeItems = parsed.treeItems.filter(keep);
  parsed.propItems = parsed.propItems.filter(keep);
  const site = new T.Group(),
    p = new Parts(),
    lights = new Parts();
  site.position.copy(treeGate);
  site.userData.poiId = "treehouse";
  for (const side of [-1, 1]) {
    limb(p, [
      [side * 6.8, -2, 0, 3.4],
      [side * 6.3, 5, 0, 2.85],
      [side * 4.6, 9, 0, 2.65],
      [0, 12, 0, 3.3],
    ]);
    for (const z of [-1, 1])
      limb(
        p,
        [
          [side * 6, 6, 0, 2.1],
          [side * 6.5, 2, z * 3, 1.45],
          [side * 7.6, -0.65, z * 7, 0.45],
        ],
        wood,
      );
  }
  limb(p, [
    [0, 10, 0, 3.9],
    [1, 15, -3.4, 3.2],
    [3, 21, -3, 2.7],
    [0, 29, -4, 1.1],
  ]);
  limb(p, [
    [0, 11, 0, 2],
    [3, 12, deckZ, 2],
  ]);
  limb(p, [
    [-6, 4, 0, 1.8],
    [-8, 7, 3, 1.45],
    [-10, cabins[0].y - 0.4, deckZ, 1.6],
  ]);
  limb(p, [
    [18, -2, deckZ, 2.45],
    [18, 6, deckZ, 1.62],
    [18, cabins[2].y - 0.5, deckZ, 2],
  ]);
  let seed = 73;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [x, y, z, r] of [
    [-9, 22, -6, 5.3],
    [12, 23, -5, 5.8],
    [-4, 27, -3, 6.6],
    [6, 28, -5, 6.8],
    [1, 31, -4, 5.3],
    [18, 20, -5, 4.2],
  ]) {
    limb(p, [
      [2, 15, -2, 1.8],
      [x * 0.72, y - 4, z - 1, 1.23],
      [x, y, z, 0.75],
    ]);
    for (let j = 0; j < 8; j++) {
      const a = radial(
        j * 2.4,
        j === 0 ? 0 : r * 0.71,
        y + random() * 2 - 1,
      ).add(v(x, 0, z));
      const size = r * (j === 0 ? 1 : 0.44 + 0.32 * random());
      orb(
        p,
        [0x398244, 0x72ab37, 0x96c83c, 0x589a31, 0xb1d546][
          Math.floor(random() * 5)
        ],
        a,
        size,
        size * 0.74,
      );
    }
  }
  cabins.forEach(({ x, y, scale, roof }, i) => {
    cottage(p, lights, v(x, y, deckZ), scale, roof);
    room(p, lights, i);
  });
  crossings.forEach((span) => bridge(p, lights, span));
  slide(p);
  // Hanging lanterns trace both mouths of the tunnel.
  for (const z of [-2.45, 2.45])
    for (let j = -4; j <= 4; j++) {
      const y = 8.45 - 0.1 * j * j;
      p.rod(wood, v(j, y, z), v(j, y + 2.2, z * 0.6), 0.055);
      orb(lights, 0xffaa29, v(j, y, z), 0.28, 0.42);
      p.drum(wood, j, y + 0.38, z, 0.19, 0.24, 0.14, 8);
    }
  for (let i = 0; i < 14; i++) {
    const x = i < 4 ? -7 - random() * 2 : 6 + random() * 5,
      z = i < 4 ? 4 + random() * 4 : 6 + random() * 10;
    const r = 0.46 + random() * 0.68;
    p.drum(cream, x, r * 0.59, z, r * 0.27, r * 0.38, r * 1.3, 8);
    orb(p, 0xe44129, v(x, r * 1.35, z), r, 0.64 * r);
    for (let j = 0; j < 5; j++)
      orb(
        lights,
        cream,
        radial((j * tau) / 5, r * 0.66, 1.81 * r).add(v(x, 0, z)),
        0.126 * r,
      );
  }
  orb(p, 0x44c4c2, v(18, 0.02, 12), 6, 0.33, 3.8);
  for (let i = 0; i < 26; i++) {
    const a = (i * tau) / 26;
    const at = v(18 + 5.9 * Math.sin(a), 0, 12 + 3.7 * Math.cos(a));
    orb(p, i % 2 ? 0x92947a : 0x75755e, at, 1.1, 0.45 + random() * 0.65, 0.96);
  }
  for (const x of [-10.65, -9.35])
    p.rod(wood, v(x, 0, 10), v(x, cabins[0].y, 8.45), 0.12);
  for (let i = 1; i <= 28; i++) {
    const y = i * 0.45,
      z = 10 - (y * 1.55) / cabins[0].y;
    p.rod(honey, v(-10.65, y, z), v(-9.35, y, z), 0.105);
  }
  // Moss and tiny blossoms pick out the edge of the arch.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 34; i++) {
      const t = random(),
        a = v(
          side * (4.4 + 2.3 * t) + random() - 0.5,
          10.4 - 6 * t,
          2.3 + 0.5 * random(),
        );
      orb(
        p,
        i % 2 ? 0x518e2f : 0x95bc36,
        a,
        0.36 + random() * 0.56,
        0.52,
        0.51,
      );
      if (i % 3 === 0)
        orb(p, i % 2 ? 0xffcc47 : 0xff9783, a.add(v(0, 0.12, 0.45)), 0.22);
    }
    for (let i = 0; i < 16; i++) {
      const a = v(side * (5 + 4 * random()), 0.24, 4 + random() * 2);
      orb(p, i % 2 ? 0x649333 : 0x97c745, a, 0.8, 0.39, 0.62);
    }
  }
  for (let j = 0; j < 8; j++) {
    const a = v(22.2 + random() * 1.5, 0.4, 9.8 + random() * 3.3);
    orb(p, j % 2 ? 0x847763 : 0x736752, a, 1.48, 1 + random() * 2.2, 1.28);
  }
  for (let i = 0; i < 6; i++) {
    const z = 10.7 + i * 0.31;
    limb(
      p,
      [
        [22.5, 2.65, z, 0.21],
        [21, 2.4, z, 0.21],
        [20.5, 0.4, z, 0.19],
      ],
      i % 2 ? 0x81e8ef : 0x4fcadb,
    );
    orb(p, 0xd6ffff, v(20.45, 0.39, z), 0.48, 0.23, 0.4);
  }
  for (let i = 0; i < 6; i++) {
    const at = v(15 + random() * 4, 0.36, 11 + random() * 3);
    orb(p, 0x5c9a3c, at, 0.51, 0.052, 0.46);
    if (i % 2 === 0) orb(p, 0xffabbb, at.add(v(0, 0.11, 0)), 0.21, 0.14);
  }
  const squirrel = canopy(site, p);
  const sun = sunbreaks(site);
  const body = p.mesh(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      flatShading: true,
    }),
  );
  const glow = new T.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0xff9b24,
  });
  const windows = lights.mesh(glow);
  site.add(body, windows);
  const sparks = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(72 * 3), 3);
  sparks.setAttribute("position", positions);
  const flies = new T.Points(
    sparks,
    new T.PointsMaterial({
      color: 0xffec60,
      size: 0.32,
      transparent: true,
      depthWrite: false,
    }),
  );
  site.add(flies);
  return {
    site,
    anchor: treeGate.clone().add(v(7, 35, 0)),
    update(time: number, night: boolean, engine?: T.Vector3, weather = 0) {
      squirrel(time);
      sun(time, !night && weather === 0);
      const near = engine
        ? 1 - T.MathUtils.smoothstep(engine.distanceTo(treeGate), 12, 32)
        : 0;
      glow.emissiveIntensity = (night ? 1 : 0.12) + near * 0.84;
      flies.visible = night || near > 0;
      if (!flies.visible) return;
      flies.material.opacity = night ? 1 : near;
      for (let i = 0; i < positions.count; i++)
        positions.setXYZ(
          i,
          12 + 9 * Math.sin(i * 7 + time * 0.18),
          3 + 2 * Math.sin(i + time),
          8 + 7 * Math.cos(i * 13 + time * 0.24),
        );
      positions.needsUpdate = true;
    },
  };
}
