import * as T from "three";
import {
  Model,
  cos,
  sin,
  v,
  gold,
  ivory,
  mint,
  teal,
  seeded,
  pathData,
} from "./kit";
import type { LakeInfo } from "../water/shader";

function bulge(t: number) {
  return (
    (0.2 + 0.048 * sin(5 * t) + 0.045 * cos(3 * t)) *
    T.MathUtils.smoothstep(sin(t), -1, -0.48)
  );
}

export function lakeOutline() {
  const g = new T.RingGeometry(0.968, 1, 128);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      scale = 1 + bulge(Math.atan2(-y, x));
    p.setXY(i, (x * scale) / 1.16, (y * scale) / 1.13);
  }
  return g;
}

// Move the terrain lip and water together. The narrow neck under the gallery stays fixed.
export function reshape(root: T.Group, lake: LakeInfo) {
  const { cx, cz, rx, rz } = lake;
  function widen(a: T.Vector3) {
    const x = (a.x - cx) / rx,
      z = (a.z - cz) / rz,
      r = Math.hypot(x, z);
    if (r > 1.45 || r < 0.01) return;
    const t = Math.atan2(z, x);
    // Taper displacement (not the radius multiplier) to avoid folding the pavement.
    const d = bulge(t) * (r <= 1 ? 1 : (1.45 - r) / (0.45 * r));
    a.x += (a.x - cx) * d;
    a.z += (a.z - cz) * d;
  }
  const roads = root.getObjectByName("ENV__roads")!,
    paths = pathData(root);
  for (const path of paths)
    for (const xy of path) {
      const p = v(xy[0], 0, -xy[1]);
      widen(p);
      xy[0] = p.x;
      xy[1] = -p.z;
    }
  roads.userData.paths = JSON.stringify(paths);
  for (const name of [
    "ENV__terrain",
    "POI__center_lake",
    "LAKE__center",
    "ENV__ledge",
    "ENV__roads",
    "ENV__tideFrame",
    "ENV__tideSea",
    "ENV__tideScroll",
    "ENV__tidePearl",
  ]) {
    root.getObjectByName(name)?.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const g = o.geometry,
        p = g.attributes.position,
        inv = o.matrixWorld.clone().invert(),
        a = v(0, 0, 0);
      for (let i = 0; i < p.count; i++) {
        a.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        if (name.startsWith("ENV__tide")) {
          const s = 0.3 * T.MathUtils.smoothstep(a.y, 34, 43);
          a.x += (a.x + 3) * s;
          a.y += Math.max(0, a.y - 33) * 0.3;
        } else {
          widen(a);
        }
        a.applyMatrix4(inv);
        p.setXYZ(i, a.x, a.y, a.z);
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
      g.computeBoundingBox();
    });
  }
  lake.rx *= 1.16;
  lake.rz *= 1.13;
}

export function relief(root: T.Group, track: T.Vector3[]) {
  const m = new Model(),
    light = new Model(),
    random = seeded(17);
  const rail = new T.CatmullRomCurve3(track, true).getSpacedPoints(1200);
  const roads = pathData(root).flat();
  const clear = (x: number, z: number, r: number) =>
    !rail.some((p) => Math.hypot(p.x - x, p.z - z) < r + 2.4) &&
    !roads.some(([a, b]) => Math.hypot(a - x, b + z) < r + 1.7);
  // Fractured basalt columns form the two flanks. Trim each summit against the train envelope.
  const route: number[][] = JSON.parse(
    root.getObjectByName("POI__jungle_coaster")!.userData.route,
  );
  const curve = new T.CatmullRomCurve3(
    route.map((p) => new T.Vector3().fromArray(p)),
    true,
  );
  const knots = curve.getSpacedPoints(600);
  for (let i = -6; i <= 6; i++)
    for (let j = -5; j <= 5; j++) {
      const x = 117 + i * 3.65,
        z = -67 + j * 3.7 + (i % 2) * 1.6,
        d = Math.hypot(i, j * 1.24);
      if (d > 6 || !clear(x, z, 2.8)) continue;
      let h = 43 - 6.6 * d + random() * 4;
      for (const p of knots)
        if (Math.hypot(p.x - x, p.z - z) < 5.4) h = Math.min(h, p.y - 3.6);
      if (h < 2) continue;
      m.drum(
        [0x714654, 0x84515a, 0x5a4051, 0x65455a][Math.floor(random() * 4)],
        x,
        h * 0.5 - 1,
        z,
        2,
        3.45,
        h + 2,
        6,
      );
      if (i % 2 === 0 && j % 2 === 0)
        m.oval(0x83454a, x, h * 0.81, z, 2.54, h * 0.25, 2.36, 1);
      m.drum(d < 1.5 ? 0xa83232 : 0xb56856, x, h - 0.55, z, 1.75, 2.08, 1.2, 6);
    }
  light.drum(0xff6929, 117, 42, -67, 4.5, 3.5, 1, 12);
  light.ring(0xffbb2d, 117, 42.56, -67, 4.35, 0.4);
  for (let i = 0; i < 12; i++)
    m.oval(
      0x793f44,
      117 + cos(i * 0.524) * 5.4,
      40,
      -67 + sin(i * 0.524) * 5.4,
      1.6,
      2.7,
      1.63,
    );
  for (const s of [-1, 1]) {
    light.line(
      0xff7432,
      0.61,
      [117, 42, -67],
      [117 + s * 4, 39, -65],
      [117 + s * 5, 32, -60],
      [117 + s * 10, 25, -58],
      [117 + s * 12, 19, -55],
    );
  }
  // A rock tunnel follows the actual banked descent.
  const centre = knots.findIndex((p) => p.x > 122 && p.z < -80);
  for (let i = centre; i < centre + 36; i += 3) {
    const p = knots[i],
      axis = knots[i + 1].clone().sub(p).normalize();
    const right = v(0, 1, 0).cross(axis).normalize(),
      up = axis.clone().cross(right);
    const q = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(right, up, axis),
    );
    for (let k = 0; k < 9; k++) {
      const a = (k * Math.PI) / 8,
        b = v(5.9 * cos(a), 5.9 * sin(a), 0)
          .applyQuaternion(q)
          .add(p);
      m.oval(k % 2 ? 0x794743 : 0x934f46, b.x, b.y, b.z, 2.45, 2.4, 2.5);
      if (
        (k === 0 || k === 8) &&
        !knots.some(
          (point) =>
            point.y < b.y + 2 && Math.hypot(point.x - b.x, point.z - b.z) < 4.7,
        )
      )
        m.drum(0x694554, b.x, b.y / 2, b.z, 1.8, 2.7, b.y, 7);
    }
    if (i % 9 === centre % 9)
      light.add(
        new T.TorusGeometry(3.7, 0.15, 5, 20, Math.PI).applyQuaternion(q),
        0xffac52,
        p.x,
        p.y,
        p.z,
      );
  }
  // Glacial and woodland terraces outside the rail loop.
  for (const [cx, cz, r, h, c] of [
    [-133, -108, 15, 24, 0xc8eafa],
    [-107, -131, 17, 31, 0x99cce4],
    [189, -34, 12, 14, 0x729e56],
    [184, 22, 10, 10, 0x81b85b],
    [62, -148, 19, 30, 0x72898a],
    [-158, 69, 10, 8, 0x94ae5a],
  ]) {
    for (let i = 0; i < 23; i++) {
      const a = i * 2.4,
        d = Math.sqrt(i / 23),
        x = cx + cos(a) * r * d,
        z = cz + sin(a) * r * d,
        b = r * (0.26 + random() * 0.18),
        y = h * (1 - d * 0.7);
      if (!clear(x, z, b)) continue;
      m.drum(
        cx < 0 && cz < 0 ? 0x82bedb : 0x92745c,
        x,
        y / 2 - 2,
        z,
        b * 0.68,
        b,
        y + 4,
        7,
      );
      m.oval(c, x, y, z, b * 0.82, b * 0.5, b * 0.84, 1);
      if (cz < -100 && cx < 0)
        m.drum(0xf0fcff, x, y + b * 0.5, z, 0.06, b * 0.7, b * 1.9, 5);
      else m.drum(0x307961, x, y + b * 0.8, z, 0, 1.7, 6, 7);
    }
  }
  // Two garden islets, timber stage and willows.
  for (const s of [-1, 1]) {
    const x = s * 29,
      z = -12 + s * 3;
    m.oval(0x867561, x, -0.4, z, 5.6, 1.6, 3.8, 1);
    m.oval(0x89bf60, x, 0.6, z, 5, 0.8, 3.6, 1);
    m.line(0x83533b, 0.46, [x, 1, z], [x + s, 3, z], [x, 6, z]);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4,
        u = x + cos(a) * 2,
        w = z + sin(a) * 2;
      m.oval(i % 2 ? 0x70b963 : 0x9aca63, u, 6, w, 1.45, 1.3, 1.45, 1);
      m.line(
        0x80bf59,
        0.17,
        [u, 6, w],
        [u + cos(a), 5, w + sin(a)],
        [u + cos(a), 2 + random() * 2, w + sin(a)],
      );
    }
    for (let i = 0; i < 15; i++)
      m.oval(
        i % 2 ? ivory : 0xff97ad,
        x + random() * 6 - 3,
        1.33,
        z + random() * 3 - 1.5,
        0.3,
      );
  }
  m.drum(0x935038, 0, 0, -29, 5.5, 5.9, 1, 32);
  m.ring(gold, 0, 0.5, -29, 5.4, 0.18);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const x = -6 + s * (11 + i * 1.6),
        y = 31 - i * 1.4;
      m.drum(ivory, x, y / 2, -83, 1.1, 1.5, y, 9);
      m.drum(gold, x, y, -83, 1.5, 1.5, 0.7, 9);
      m.drum(teal, x, y + 2, -83, 0, 1.6, 4, 7);
    }
    m.line(
      mint,
      0.7,
      [-6 + s * 12, 32, -82],
      [-6 + s * 18, 29, -82],
      [-6 + s * 21, 24, -82],
    );
  }
  m.finish(root, "ENV__realmRelief");
  light.finish(root, "ENV__lava", true);
  return { curve, clear };
}
