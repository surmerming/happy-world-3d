import { polarVillage } from "./polarVillage";
import { quality } from "../../core/quality";
import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

// Index terrain triangles once. A raycast of the entire island per shrub stalls mobile startup.
function groundSampler(mesh: T.Mesh) {
  const {
    index,
    attributes: { position },
  } = mesh.geometry;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    hit = new T.Vector3();
  const ray = new T.Ray(new T.Vector3(), new T.Vector3(0, -1, 0));
  const bins = new Map<number, number[]>();
  const cell = (v: number) => Math.floor(v / 6);
  const vertex = (i: number, v: T.Vector3) => v.fromBufferAttribute(position, index ? index.getX(i) : i);
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    vertex(i, a);
    vertex(i + 1, b);
    vertex(i + 2, c);
    for (let x = cell(Math.min(a.x, b.x, c.x)); x <= cell(Math.max(a.x, b.x, c.x)); x++)
      for (let z = cell(Math.min(a.z, b.z, c.z)); z <= cell(Math.max(a.z, b.z, c.z)); z++) {
        const k = x * 256 + z;
        const bin = bins.get(k);
        if (bin) bin.push(i);
        else bins.set(k, [i]);
      }
  }
  return (x: number, z: number) => {
    ray.origin.set(x, 24, z);
    for (const i of bins.get(cell(x) * 256 + cell(z)) ?? []) {
      if (ray.intersectTriangle(vertex(i, a), vertex(i + 1, b), vertex(i + 2, c), false, hit)) return hit.y;
    }
  };
}

// Place compact groups on the actual terrain, reserving paths and railway clearances.
export function plantBorders(root: T.Group, parsed: ExteriorParse) {
  const ground = root.getObjectByName("ENV__terrain"),
    roads = root.getObjectByName("ENV__roads");
  if (!(ground instanceof T.Mesh) || !roads) return;
  const paths: number[][] = JSON.parse(roads.userData.paths).flat();
  const rails = new T.CatmullRomCurve3(parsed.trackPoints, true).getSpacedPoints(1400);
  const height = groundSampler(ground);
  polarVillage(root, height);
  const batch = new Parts();
  function plot(x: number, z: number, r: number) {
    if (
      rails.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (r + 2.7) ** 2) ||
      paths.some(([a, b]) => (a - x) ** 2 + (b + z) ** 2 < (r + 3.1) ** 2)
    )
      return;
    const y = height(x, z);
    if (y !== undefined && y > -0.2 && y < 3) return y;
  }
  function outcrop(x: number, z: number, r: number, color: number, cap?: number) {
    const y = plot(x, z, r);
    if (y === undefined) return;
    const h = r * (0.67 + 0.23 * Math.sin(x));
    batch.add(new T.DodecahedronGeometry(1).rotateY(z).scale(r, h, r * 0.84), color, x, y, z);
    if (cap)
      batch.add(
        new T.DodecahedronGeometry(1).rotateY(z).scale(0.86 * r, h * 0.51, r * 0.74),
        cap,
        x,
        y + h * 0.54,
        z,
      );
  }
  // Station approach. Measure each root against the same terrain as the
  // bordering rocks and leave the track and the footpath clear.
  const firs: number[][] = [];
  for (const [x,z,h] of [
    [-85,-84,4.4], [-82,-86,3.5], [-86,-88,6.1],
    [-83,-92,5.7], [-87,-94,7.9], [-84,-97,4.5],
    [-83,-100,6.6], [-88,-101,8.6], [-85,-104,6.1],
    [-86,-108,5.4], [-90,-105,5.4],
  ]) {
    const y=plot(x,z,h*.235);
    if (y===undefined) continue;
    const snow=T.MathUtils.smoothstep(-z,84,105);
    firs.push([x,y,z,h,snow]);
    batch.drum(0x694434,x,y+.22*h,z,.11,.21,.48*h,7);
    const count = quality === "low" ? 4 : 6;
    for (let j = 0; j < 4; j++) {
      const r = (.22 - j * .031) * h;
      const base = y + (.21 + j * .17) * h;
      const tint = [0x1c5043, 0x256452, 0x30775e, 0x459175][j];
      batch.drum(tint, x, base + .12*h, z, .035, r*.74, h*.32, 8);
      for (let k = 0; k < count; k++) {
        const a = k*2*Math.PI/count + j*2.4 + x;
        const tilt = .27 + .14*Math.sin(z+k*5);
        const u = x + r*.43*Math.cos(a), v = z + r*.43*Math.sin(a);
        const mid = base + .034*h*Math.sin(3.7*k+x+j);
        const branch = new T.IcosahedronGeometry(1)
          .scale(.62*r,.37*r,.48*r).rotateZ(-tilt).rotateY(-a);
        batch.add(branch, tint, u, mid, v);
        if (snow + .09*j > .47 + .25*Math.sin(a*2)) {
          const cap = new T.IcosahedronGeometry(1)
            .scale(.57*r,.24*r,.46*r).rotateZ(-tilt).rotateY(-a);
          batch.add(cap, j%2 ? 0xe6f8ff : 0xc3e2f0, u, mid+.24*r, v);
        }
      }
      if (j === 3 && snow > .1)
        batch.drum(0xe6f8ff, x, base+.22*h, z,.015,r*.54,h*.18,7);
    }
  }
  // Slate gives way to frosted stones at the foot of the ice gallery.
  for (const [x, z] of [
    [-176, -37],
    [-170, -32],
    [-166, -57],
    [-154, -61],
    [-124, -40],
    [-114, -42],
    [-93, -52],
    [-84, -70],
    [-68, -89],
    [-57, -84],
    [-45, -82],
  ]) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = 1.1 + 0.94 * Math.cos(i * 0.7) ** 2;
      outcrop(
        x + i * 0.66 * Math.cos(a),
        z + i * 0.58 * Math.sin(a),
        r,
        x < -120 ? 0x788e94 : 0x7f9eb4,
        x < -120 ? 0xbac9bf : 0xe7f8ff,
      );
    }
  }
  function thicket(x: number, z: number, kind: "palm" | "blossom" | "fern" | "grass") {
    for (let i = 0; i < 16; i++) {
      const u = x + Math.sin(i * 2.4) * Math.sqrt(i) * 1.36,
        v = z + Math.cos(i * 2.4) * Math.sqrt(i);
      const y = plot(u, v, 1.25);
      if (y === undefined) continue;
      const h = 0.73 + 0.48 * Math.sin(i * i + z) ** 2;
      const shade = kind === "palm" ? 0x276953 : kind === "grass" ? 0xa2af52 : 0x508344;
      batch.add(new T.IcosahedronGeometry(h).scale(1, 0.82, 1), shade, u, y + 0.38 * h, v);
      if (kind === "blossom") {
        for (let j = 0; j < 3; j++)
          batch.add(
            new T.IcosahedronGeometry(h * 0.49),
            [0xf78ca6, 0xffcad3, 0xffebe1][j],
            u + 0.56 * Math.cos(j * 2),
            y + h,
            v + 0.56 * Math.sin(j * 2),
          );
      } else {
        for (let j = 0; j < 5; j++) {
          const a = j * 1.257 + i,
            size = h * (kind === "palm" ? 1.55 : 0.86);
          batch.add(
            new T.OctahedronGeometry()
              .scale(0.26 * size, size, 0.13 * size)
              .rotateZ(0.71)
              .rotateY(a),
            j % 2 ? shade : 0x97c258,
            u - 0.52 * size * Math.cos(a),
            y + size,
            v + 0.52 * size * Math.sin(a),
          );
        }
      }
    }
  }
  for (const [x, z] of [
    [-133, 20],
    [-112, 31],
    [-96, 46],
    [-135, 47],
    [-104, 56],
    [-88, 60],
  ])
    thicket(x, z, "palm");
  for (const [x, z] of [
    [-130, 62],
    [-119, 69],
    [-107, 73],
    [-94, 87],
    [-81, 92],
  ])
    thicket(x, z, "blossom");
  for (const [x, z] of [
    [82, -12],
    [86, -30],
    [109, -34],
    [125, -5],
    [144, -8],
  ])
    thicket(x, z, "grass");
  for (const [x, z] of [
    [160, 13],
    [177, 12],
    [183, 6],
    [181, -3],
    [159, -13],
  ])
    thicket(x, z, "fern");
  // The elevated northern turn is above 20 m. Keep the low southern curve open.
  const coaster = root.getObjectByName("POI__jungle_coaster");
  const route: number[][] = JSON.parse(coaster?.userData.route ?? "[]");
  for (let i = 0; i < 38; i++) {
    const x = 97 + i * 1.21,
      z = -73 - 9 * Math.sin(i * 0.087) + Math.sin(i * 1.6) * 3;
    const r = 2.25 + 2.1 * Math.cos(i * 0.31) ** 2;
    if (route.some(([u, y, v]) => y < r + 5 && Math.hypot(x - u, z - v) < r + 4)) continue;
    outcrop(x, z, r, [0x826654, 0x91634a, 0xa47455][i % 3], i % 3 === 0 ? 0x829347 : 0xc48d66);
  }
  const mesh = batch.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.91 }));
  mesh.name = "ENV__borderPlanting";
  mesh.userData.firs = firs;
  root.add(mesh);
}
