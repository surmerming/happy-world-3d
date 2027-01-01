import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import * as T from "three";
import { Parts } from "../garden/parts";

// Keep the coloured paving below the crowned paths (0.118–0.156) and rides.
export function playCourt(root: T.Group) {
  const paving = new Parts(),
    garden = new Parts();
  const coral = 0xe25f52,
    aqua = 0x197f85,
    honey = 0xffb530,
    cream = 0xffefca;
  const disk = (x: number, z: number, r: number, color: number, y: number, ratio = 1) =>
    paving.add(new T.CircleGeometry(r, r < 1 ? 8 : 56).rotateX(-Math.PI / 2).scale(1, 1, ratio), color, x, y, z);
  // Overlapping terraces share a sand-coloured border and a dotted walking loop.
  for (const [x, z, r, ratio, i] of [
    [108, 22, 19, 1, 0],
    [99, 60, 17.8, 1, 1],
    [138, 53, 20, 0.86, 2],
  ]) {
    disk(x, z, r, 0xe8bf85, 0.045 + i * 0.004, ratio);
    disk(x, z, r - 0.55, cream, 0.065 + i * 0.004, ratio);
    disk(x, z, r - 1.35, [0xf3bf9c, 0x91dbca, 0xefca89][i], 0.083 + i * 0.004, ratio);
    for (let j = 0; j < 60; j++) {
      const a = (j * Math.PI) / 30;
      disk(
        x + (r - 0.94) * Math.cos(a),
        z + (r - 0.94) * ratio * Math.sin(a),
        0.21,
        [coral, aqua, honey][(i + j) % 3],
        0.105,
      );
    }
  }
  paving.add(new T.PlaneGeometry(49, 5.8).rotateX(-Math.PI / 2).rotateY(0.057), cream, 119, 0.062, 38);
  // Arch motifs face the main approaches. No posts on the path or in the circuit.
  function arch(x: number, z: number, theme: number, dir: number) {
    const color = [coral, aqua, 0x34526e][theme];
    const part = new Parts();
    for (const side of [-1, 1]) {
      part.drum(cream, side * 3.35, 1.84, 0, 0.22, 0.27, 3.68, 10);
      part.drum(color, side * 3.35, 0.54, 0, 0.43, 0.54, 1.08, 10);
      part.drum(honey, side * 3.35, 3.52, 0, 0.34, 0.34, 0.25, 10);
    }
    for (let i = 0; i < 18; i++) {
      const a = ((i + 0.5) * Math.PI) / 18;
      part.add(
        new T.BoxGeometry(0.71, 0.69, 0.55).rotateZ(Math.atan2(-1.45 * Math.cos(a), 3.35 * Math.sin(a))),
        theme === 2 ? (i % 2 ? cream : color) : [coral, honey, aqua][Math.floor(i / 3) % 3],
        3.35 * Math.cos(a),
        3.7 + 1.45 * Math.sin(a),
        0,
      );
    }
    part.add(new T.CylinderGeometry(1.14, 1.14, 0.74, 24).rotateX(Math.PI / 2), color, 0, 5.1, 0);
    for (const side of [-1, 1]) {
      const icon = new T.Shape();
      const points = theme === 1 ? 32 : 10;
      for (let i = 0; i < points; i++) {
        const a = (2 * Math.PI * i) / points,
          r = i % 2 ? 0.4 : 0.87;
        const u = theme === 1 ? 0.57 * Math.sin(a) * (1 - 0.48 * Math.cos(a)) : r * Math.sin(a);
        const v = theme === 1 ? 0.83 * Math.cos(a) : r * Math.cos(a);
        if (i) icon.lineTo(u, v);
        else icon.moveTo(u, v);
      }
      part.add(new T.ShapeGeometry(icon).rotateY(side < 0 ? Math.PI : 0), cream, 0, 5.1, side * 0.38);
    }
    for (const g of part.pieces) garden.pieces.push(g.rotateY(dir).translate(x, 0, z));
  }
  arch(108, 36, 0, 0);
  arch(99, 43, 1, Math.PI);
  arch(138, 68.8, 2, 0);
  for (const [x, z, angle] of [
    [96, 7, 0.2],
    [120, 7, -0.2],
    [124, 26, 1.55],
    [97, 34, 0.14],
    [118, 34, -0.2],
    [113, 49, -0.9],
    [116, 61, 1.4],
    [150, 66, -0.55],
    [127, 67, 0.45],
    [150, 39, 0.4],
  ]) {
    for (let i = -4; i <= 4; i++) {
      const u = x + i * 0.83 * Math.cos(angle),
        v = z + i * 0.83 * Math.sin(angle);
      garden.add(
        new T.IcosahedronGeometry(0.86, 0).scale(1, 0.81, 1),
        i % 2 ? 0x609845 : 0x85b745,
        u,
        0.46,
        v,
      );
      for (let k = -1; k <= 1; k++)
        garden.add(
          new T.IcosahedronGeometry(0.235),
          [cream, honey, coral][(i + k + 6) % 3],
          u + 0.31 * k,
          1 + 0.09 * Math.sin(i),
          v + 0.35 * Math.cos(k * 3 + i),
        );
    }
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  const floor = paving.mesh(mat),
    beds = garden.mesh(mat);
  floor.name = "ENV__playCourt";
  beds.name = "ENV__playGardens";
  floor.castShadow = false;
  root.add(floor, beds);
}

// Exterior only. Keep the original mat heights and the centre aisle.
export function roundedPlayMats(model: T.Group) {
  const ground = model.getObjectByName("ENV__playland_ground");
  if (!ground) return;
  const mats = new Parts();
  function cushion(
    x: number,
    z: number,
    w: number,
    d: number,
    r: number,
    y: number,
    h: number,
    color: number,
  ) {
    const s = new T.Shape(),
      a = w / 2,
      b = d / 2;
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.quadraticCurveTo(a, -b, a, -b + r);
    s.lineTo(a, b - r);
    s.quadraticCurveTo(a, b, a - r, b);
    s.lineTo(-a + r, b);
    s.quadraticCurveTo(-a, b, -a, b - r);
    s.lineTo(-a, -b + r);
    s.quadraticCurveTo(-a, -b, -a + r, -b);
    mats.add(
      new T.ExtrudeGeometry(s, {
        depth: h - 0.04,
        curveSegments: 6,
        bevelThickness: 0.02,
        bevelSize: 0.03,
        bevelSegments: 1,
      }).rotateX(-Math.PI / 2),
      color,
      x,
      y + 0.02,
      z,
    );
  }
  cushion(0, 0, 30, 27, 5.4, -0.25, 0.38, 0xfff3dc);
  for (const [x, z, c] of [
    [-7.4, 6, 0xffc6de],
    [7.4, 6, 0xbdeaff],
    [-7.4, -6, 0xc4f3d6],
    [7.4, -6, 0xffe396],
  ]) {
    cushion(x, z, 14.2, 11.4, 3.5, 0.13, 0.12, c);
  }
  // Twin stacks on the pink mat face the existing loose blocks.
  const block = (x: number, y: number, w: number, h: number, c: number) =>
    mats.add(new RoundedBoxGeometry(w, h, 1.54, 1, 0.095), c, x, y, 4);
  for (const side of [-1, 1]) {
    const x = -7 + side * 1.95;
    block(x, 0.95, 1.58, 1.4, side < 0 ? 0x41c8ac : 0xff9074);
    block(x, 2.35, 1.58, 1.4, side < 0 ? 0xffc333 : 0x58aee9);
    mats.drum(side < 0 ? 0xff606d : 0x44c4ab, x, 3.78, 4, 0, 1.12, 1.46, 4);
    for (const z of [3.22, 4.78]) {
      mats.add(
        new T.CircleGeometry(0.39, 20).rotateY(z < 4 ? Math.PI : 0),
        0xfff4d2,
        x,
        2.35,
        z,
      );
      mats.add(
        new T.CircleGeometry(0.25, side < 0 ? 3 : 4).rotateY(
          z < 4 ? Math.PI : 0,
        ),
        0xe64c64,
        x,
        2.35,
        z + (z < 4 ? -0.01 : 0.01),
      );
    }
  }
  block(-7, 2.65, 2.32, 0.8, 0xff759d);
  for (const x of [-7.76, -7, -6.24]) block(x, 3.32, 0.47, 0.54, 0xffc333);
  const surface = mats.mesh(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }),
  );
  surface.name = "Playland cushions";
  ground.visible = false;
  model.add(surface);
}
