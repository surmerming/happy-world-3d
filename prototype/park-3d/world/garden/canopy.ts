import { Model, v, ivory, ink, PI, sin, cos } from "../realm/kit";
import type { Parts } from "./parts";
import * as T from "three";
import { quality } from "../../core/quality";

// The run sits behind the first rope bridge. Its top is shared by the paws
// and the branch mesh so the animal can pause anywhere along the span.
export function canopy(site: T.Group, p: Parts) {
  const bark = 0x85451f,
    fur = 0xbd5221,
    light = 0xe68232;
  const h = 15.12,
    z = 0.2;
  p.rod(bark, v(-8.6, h, z), v(-1.7, h, z), 0.26);
  p.rod(bark, v(-1.8, h, z), v(0.7, h - 0.25, -2), 0.4);
  p.rod(bark, v(-8.5, h, z), v(-10, 16.9, -2.1), 0.21);
  for (const x of [-8.2, -7.9, -3.1]) {
    const length = x === -3.1 ? 3.1 : 2;
    const tip = v(x + 0.27, h - length, z + 0.15);
    p.rod(0x40632b, v(x, h, z), tip, 0.038);
    for (let i = 1; i <= 8; i++) {
      const s = i % 2 ? 1 : -1;
      p.add(
        new T.IcosahedronGeometry(1).scale(0.14, 0.24, 0.08).rotateZ(s * 0.64),
        i % 3 ? 0x76a728 : 0xb4d643,
        x + (0.27 * i) / 8 + s * 0.12,
        h - (length * i) / 8,
        z + (0.15 * i) / 8,
      );
    }
  }
  const m = new Model(),
    tail = new Model();
  const detail = quality === "low" ? 0 : 1;
  m.oval(fur, 0, 0.25, 0, 0.31, 0.245, 0.176, detail);
  m.oval(ivory, 0.13, 0.215, 0.01, 0.208, 0.163, 0.17, detail);
  m.oval(light, 0.235, 0.457, 0, 0.21, 0.2, 0.195, 1);
  m.oval(ivory, 0.375, 0.409, 0, 0.112, 0.096, 0.128, detail);
  m.oval(ink, 0.478, 0.433, 0, 0.045);
  for (const s of [-1, 1]) {
    m.oval(fur, 0.16, 0.62, s * 0.115, 0.073, 0.125, 0.052, detail);
    m.oval(ink, 0.312, 0.499, s * 0.161, 0.041, 0.048, 0.04, 1);
    m.oval(ivory, 0.327, 0.513, s * 0.197, 0.012);
    m.oval(light, -0.153, 0.17, s * 0.099, 0.149, 0.16, 0.114, detail);
    for (const u of [-0.145, 0.19])
      m.oval(0x813813, u, 0.063, s * 0.106, 0.108, 0.071, 0.061, detail);
  }
  const body = m.finish(site, "Canopy squirrel");
  const curl = new T.CatmullRomCurve3(
    Array.from({ length: 9 }, (_, i) => {
      const a = (PI * i) / 8;
      return v(-0.32 * sin(a), 0.32 * (1 - cos(a)), 0);
    }),
  );
  tail.add(
    new T.TubeGeometry(curl, detail ? 14 : 9, 0.136, detail ? 9 : 6),
    light,
    0,
    0,
    0,
  );
  tail.oval(ivory, 0, 0.64, 0, 0.12, 0.137, 0.137, 1);
  const brush = tail.finish(body, "Brush");
  brush.position.set(-0.245, 0.21, 0);
  return (time: number) => {
    const phase = time % 8;
    const u = T.MathUtils.smootherstep(phase % 4, 0.45, 3.3);
    const x = phase < 4 ? u : 1 - u;
    const hop = sin(PI * 8 * x) ** 2;
    body.position.set(-7.25 + 3.7 * x, h + 0.24 + 0.105 * hop, z);
    body.rotation.y =
      -PI *
      (T.MathUtils.smootherstep(phase, 3.3, 4) +
        T.MathUtils.smootherstep(phase, 7.3, 8));
    body.rotation.z = 0.15 * sin(16 * PI * u) * hop;
    brush.rotation.z = 0.16 * sin(PI * time) + 0.26 * hop;
  };
}

// Soft shafts between the cabins, with pollen sharing their local coordinates.
export function sunbreaks(site: T.Group) {
  const coords: number[] = [],
    colors: number[] = [];
  const centers = [-5.5, 10.5, 13.1];
  for (const x of centers) {
    const g = new T.PlaneGeometry(1, 1, 6, 10).toNonIndexed();
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        t = pos.getY(i) + 0.5;
      coords.push(x + u * (4 - 3 * t) + 3 * t, 8 + 14 * t, 2.2 - t * 4);
      colors.push(
        1,
        0.86,
        0.44,
        0.13 * Math.sin(Math.PI * t) ** 2 * (1 - 4 * u * u) ** 2,
      );
    }
  }
  const rays = new T.BufferGeometry();
  rays.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  rays.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  const shafts = new T.Mesh(
    rays,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  );
  shafts.material.forceSinglePass = true;
  shafts.name = "Canopy sunbeams";
  shafts.raycast = () => {};
  const grains = new T.BufferGeometry();
  const pos = new T.BufferAttribute(
    new Float32Array((quality === "low" ? 36 : 90) * 3),
    3,
  );
  grains.setAttribute("position", pos);
  grains.boundingSphere = new T.Sphere(v(5, 15, 0), 16);
  const pollen = new T.Points(
    grains,
    new T.PointsMaterial({
      size: 0.052,
      color: 0xffdf82,
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
    }),
  );
  pollen.name = "Canopy pollen";
  pollen.raycast = () => {};
  site.add(shafts, pollen);
  return (t: number, clear: boolean) => {
    shafts.visible = pollen.visible = clear;
    if (!clear) return;
    for (let i = 0; i < pos.count; i++) {
      const h = 0.5 + 0.45 * sin(i * 36.71 + t * 0.17);
      pos.setXYZ(
        i,
        centers[i % 3] + 3 * h + 1.6 * cos(i * 9.7 + t * 0.48),
        8 + 14 * h,
        2.2 - 4 * h + sin(i * 12.3 + t * 0.4),
      );
    }
    pos.needsUpdate = true;
  };
}
