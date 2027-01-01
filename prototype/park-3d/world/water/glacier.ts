import * as T from "three";
import { quality } from "../../core/quality";
import { seeded } from "../realm/kit";

// Only the descending reach. GardenBackdrop localizes these meshes for the ride.
export function glacier(root: T.Group, river: T.CatmullRomCurve3) {
  const length = river.getLength();
  const random = seeded(125);
  const vertices: number[] = [],
    colors: number[] = [];
  type Point = [T.Vector3, number];
  const color = new T.Color();
  function face(...points: Point[]) {
    const shade = 0.8 + 0.23 * random();
    for (const [point, tint] of points) {
      vertices.push(...point.toArray());
      colors.push(...color.setHex(tint).multiplyScalar(shade).toArray());
    }
  }
  function join(a: Point[], b: Point[]) {
    for (let i = 1; i < a.length; i++) {
      face(a[i - 1], b[i - 1], a[i]);
      face(a[i], b[i - 1], b[i]);
    }
  }
  let prev: Point[] = [];
  for (const d of [10, 12, 15, 18, 21, 23, 25]) {
    const base = river.getPointAt(d / length);
    const t = river.getTangentAt(d / length);
    const side = new T.Vector3(t.z, 0, -t.x).normalize();
    const point = (x: number, y: number, c: number): Point => {
      const p = base.clone().addScaledVector(side, x);
      p.y += y;
      return [p, c];
    };
    const flank = (s: number) => [
      point(s * (5.1 + random()), -6, 0x28709e),
      point(s * (4.8 + random()), 2 + random(), 0x217db5),
      point(s * (3.5 + random()), 5.2 + random(), 0x33b7d9),
      point(s * (1.4 + random()), 6.7 + random(), 0x9aefff),
    ];
    const crest = (s: number) => [
      point(s * (1 + random()), 9 + random() * 2, 0xf4ffff),
      point(s * (4 + random()), 7.6 + random() * 2, 0xc3f4ff),
      point(s * (6 + random()), 4 + random() * 3, 0x65cdf3),
      point(s * (7 + random()), -8, 0x4389c7),
    ];
    const inner = [...flank(-1), ...flank(1).reverse()];
    const outer = [...crest(-1).reverse(), ...crest(1)];
    const ring = [...inner, ...outer.slice().reverse(), inner[0]];
    if (prev.length) join(prev, ring);
    if (d === 10 || d === 25) join(inner, outer);
    prev = ring;
  }
  function batch(name: string, material: T.Material) {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, material);
    mesh.name = "ENV__glacier" + name;
    root.add(mesh);
    vertices.length = colors.length = 0;
  }
  batch(
    "",
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.35,
      emissive: 0x06233c,
    }),
  );

  // Six-sided fractures taper to a bevel. Tilt in the local cross-section.
  function shard(
    d: number,
    x: number,
    y: number,
    r: number,
    h: number,
    lean: number,
    light = false,
  ) {
    const base = river.getPointAt(d / length);
    const t = river.getTangentAt(d / length);
    const side = new T.Vector3(t.z, 0, -t.x).normalize();
    const along = new T.Vector3(-side.z, 0, side.x);
    const phase = d * 2.4 + x;
    const ring = (u: number, width: number, tint: number) => {
      const points: Point[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = phase + (i * Math.PI) / 3;
        const v = base
          .clone()
          .addScaledVector(side, x + u * lean + Math.cos(angle) * width)
          .addScaledVector(along, Math.sin(angle) * width * 0.78);
        v.y += y + u * h;
        points.push([v, tint]);
      }
      return [...points, points[0]];
    };
    const foot = ring(0, r, light ? 0x2952cd : 0x1266af);
    const bevel = ring(0.72, 0.81 * r, light ? 0x51faff : 0x54d9ff);
    const tip = ring(1, 0, 0xf6ffff)[0];
    join(foot, bevel);
    for (let i = 0; i < 6; i++) face(bevel[i], tip, bevel[i + 1]);
  }
  const low = quality === "low";
  for (const [d, x, y, r, h] of [
    [12, 4, 5, 2, 10],
    [15, 5.6, 4.9, 2.1, 8.1],
    [18, 3, 7, 1.5, 5],
    [13, -4, 5, 1.8, 7],
    [20, -5, 4, 1.9, 9],
    [23, -5, 3, 1.6, 7],
    [24, 5.95, -4, 1.6, 11],
    [24, -6, -4, 1.5, 9],
  ]) {
    const sign = Math.sign(x);
    shard(d, x, y, r, h, sign * h * 0.19);
    if (!low)
      shard(
        d + (d === 24 ? -0.5 : 1.2),
        x + sign * r * 0.45,
        y - 0.6,
        r * 0.54,
        h * 0.84,
        sign * h * 0.32,
      );
  }
  batch(
    "Ridge",
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.16,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      emissive: 0x073458,
    }),
  );
  for (const [d, s] of [
    [12, -1],
    [14, 1],
    [18, -1],
    [21, 1],
    [24, -1],
    [25, 1],
  ]) {
    shard(d, 5.42 * s, -0.55, 0.65, 3.65, -s * 1.34, true);
    shard(d + 0.55, 5.12 * s, -0.4, 0.42, 2.25, -s * 1.14, true);
    if (!low) shard(d - 0.62, 5.12 * s, -0.35, 0.36, 2.65, -s * 0.85, true);
  }
  batch(
    "Crystals",
    new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
}
