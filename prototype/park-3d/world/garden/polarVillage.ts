import { Model, v } from "../realm/kit";
import * as T from "three";
import { Parts } from "./parts";
import { quality } from "../../core/quality";

// Local +Z faces the station footpath. Bake all three houses in two batches.
export function polarVillage(
  root: T.Group,
  height: (x: number, z: number) => number | undefined,
) {
  const town = new Parts(),
    lights = new Parts();
  const white = 0xf5fcff,
    wood = 0x683936,
    trim = 0xffe5b4;
  const sites = [
    [-69.6, -111, 1, 0xbb4134],
    [-69.35, -105, 0.78, 0x207983],
    [-69.7, -99.6, 0.66, 0xdb7631],
  ];
  for (const [x, z, s, color] of sites) {
    const y = height(x, z);
    if (y === undefined) continue;
    const p = new Parts(),
      l = new Parts();
    p.box(wood, 0, 0.1, 0.25, 3.5, 0.3, 3.5);
    p.box(color, 0, 1.23, 0, 3, 2, 2.7);
    const gable = new T.Shape();
    gable.moveTo(-1.5, 2.2);
    gable.lineTo(0, 3.55);
    gable.lineTo(1.5, 2.2);
    p.add(
      new T.ExtrudeGeometry(gable, { depth: 2.7, bevelEnabled: false }),
      color,
      0,
      0,
      -1.35,
    );
    if (quality !== "low")
      for (let i = 0; i < 8; i++)
        p.box(color, 0, 0.38 + i * 0.24, 0, 3.06, 0.22, 2.76);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1])
        p.box(trim, 1.45 * side, 1.24, end * 1.34, 0.2, 2, 0.18);
      for (const [h, d, tint] of [
        [2.72, 0.21, wood],
        [2.91, 0.19, white],
      ]) {
        p.add(
          new T.BoxGeometry(2.61, d, tint === white ? 3.46 : 3.4).rotateZ(
            -side * Math.atan(0.9),
          ),
          tint,
          0.92 * side,
          h,
          0,
        );
      }
      p.box(wood, side * 0.98, 1.36, 1.41, 0.74, 0.88, 0.12);
      l.box(0xffbc55, side * 0.98, 1.36, 1.48, 0.61, 0.74, 0.04);
      p.box(trim, side * 0.98, 1.36, 1.52, 0.05, 0.76, 0.05);
      p.box(trim, side * 0.98, 1.36, 1.52, 0.65, 0.055, 0.05);
      p.box(white, side * 0.98, 0.92, 1.54, 0.83, 0.1, 0.29);
      p.box(wood, side * 1.55, 1.31, 0, 0.08, 0.87, 1);
      l.box(0xffbc55, side * 1.6, 1.31, 0, 0.03, 0.7, 0.84);
      p.box(trim, side * 1.62, 1.31, 0, 0.04, 0.72, 0.06);
    }
    p.box(trim, 0, 1.08, 1.42, 0.94, 1.7, 0.12);
    p.box(wood, 0, 1.04, 1.49, 0.75, 1.61, 0.06);
    p.box(0xffbc55, 0.23, 1, 1.56, 0.09, 0.09, 0.1);
    p.box(wood, 0, 0.1, 2.14, 1.3, 0.16, 0.34);
    p.box(wood, 0.87, 3.23, -0.71, 0.42, 1.15, 0.46);
    p.box(white, 0.87, 3.83, -0.71, 0.53, 0.14, 0.56);
    p.add(
      new T.CylinderGeometry(0.34, 0.34, 0.12, 12).rotateX(Math.PI / 2),
      trim,
      0,
      2.56,
      1.4,
    );
    l.add(new T.CircleGeometry(0.255, 12), 0xffb84a, 0, 2.56, 1.47);
    for (const [src, dst] of [
      [p, town],
      [l, lights],
    ])
      for (const piece of src.pieces)
        dst.pieces.push(
          piece
            .scale(s, s, s)
            .rotateY(-Math.PI / 2)
            .translate(x, y, z),
        );
  }
  if (!town.pieces.length) return;
  winterPlay(town, height);
  const houses = town.mesh(new T.MeshStandardMaterial({ vertexColors: true }));
  houses.name = "ENV__polarVillage";
  root.add(houses);
  const windows = lights.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  windows.name = "ENV__polarWindows";
  windows.castShadow = windows.receiveShadow = false;
  root.add(windows);
  addPenguins(root, height);
}

function addPenguins(
  root: T.Group,
  height: (x: number, z: number) => number | undefined,
) {
  const colony = new Parts();
  const dark = 0x17283d,
    white = 0xfffaf0,
    gold = 0xffa32a;
  for (const [x, z, size, turn] of [
    [-71.1, -108.6, 1, 0.66],
    [-71.32, -107.8, 0.59, -0.52],
    [-70.24, -107.36, 0.92, -0.68],
    [-70.96, -102.98, 0.62, 0.4],
    [-70.57, -102.14, 1.05, -0.34],
    [-71.21, -101.46, 0.7, -0.22],
  ]) {
    const y = height(x, z);
    if (y === undefined) continue;
    const p = new Parts();
    const oval = (
      color: number,
      u: number,
      v: number,
      w: number,
      a: number,
      b: number,
      c: number,
      tilt = 0,
    ) => {
      const g = new T.IcosahedronGeometry(
        1,
        quality === "low" || b < 0.1 ? 0 : 1,
      );
      p.add(g.scale(a, b, c).rotateZ(tilt), color, u, v, w);
    };
    oval(size < 0.8 ? 0x849aaa : dark, 0, 0.46, 0, 0.326, 0.47, 0.3);
    oval(white, 0, 0.44, 0.115, 0.277, 0.38, 0.23);
    oval(dark, 0, 0.88, 0.025, 0.275, 0.27, 0.26);
    for (const side of [-1, 1]) {
      oval(gold, side * 0.132, 0.062, 0.095, 0.123, 0.073, 0.21);
      oval(
        dark,
        side * 0.339,
        0.534,
        0,
        0.076,
        0.274,
        0.125,
        side * (side * turn > 0 ? 0.85 : 0.32),
      );
      oval(white, side * 0.093, 0.871, 0.206, 0.122, 0.149, 0.075);
      oval(0x101a2c, side * 0.098, 0.903, 0.276, 0.038, 0.046, 0.031);
    }
    p.add(
      new T.ConeGeometry(0.078, 0.19, 6).rotateX(Math.PI / 2).scale(1, 0.7, 1),
      gold,
      0,
      0.812,
      0.323,
    );
    for (const g of p.pieces)
      colony.pieces.push(
        g
          .scale(size, size, size)
          .rotateY(turn - Math.PI / 2)
          .translate(x, y, z),
      );
  }
  if (!colony.pieces.length) return;
  const mesh = colony.mesh(new T.MeshStandardMaterial({ vertexColors: true }));
  mesh.name = "ENV__polarPenguins";
  root.add(mesh);
}

// A miniature ice run at the southern end, a station greeter to the north.
function winterPlay(
  town: Parts,
  height: (x: number, z: number) => number | undefined,
) {
  const m = new Model();
  const white = 0xfaffff,
    ink = 0x1b344e,
    red = 0xd84336;
  const y = height(-71, -114),
    base = height(-70, -96.4);
  if (y === undefined || base === undefined) return;
  m.oval(white, 0, 0.53, 0, 0.65, 0.65, 0.65, 1);
  m.oval(white, 0, 1.39, 0, 0.465, 0.465, 0.465, 1);
  m.drum(red, 0, 1.06, 0, 0.425, 0.46, 0.15, 14);
  m.box(red, 0.23, 0.9, 0.49, 0.15, 0.46, 0.11);
  m.drum(ink, 0, 1.78, 0, 0.48, 0.48, 0.075, 14);
  m.drum(ink, 0, 1.96, 0, 0.33, 0.31, 0.36, 14);
  m.drum(red, 0, 1.88, 0, 0.33, 0.32, 0.09, 14);
  for (const s of [-1, 1]) {
    m.oval(ink, 0.154 * s, 1.47, 0.416, 0.051);
    m.rod(0x6b4230, v(0.43 * s, 0.72, 0), v(0.98 * s, 1.15, 0), 0.042);
  }
  for (const h of [0.44, 0.69]) m.oval(ink, 0, h, 0.63, 0.054);
  m.add(
    new T.ConeGeometry(0.087, 0.36, 7).rotateX(Math.PI / 2),
    0xff8128,
    0,
    1.36,
    0.56,
  );
  for (const g of m.pieces)
    town.pieces.push(g.rotateY(-1.35).translate(-71, y, -114));
  const slide = new Model();
  // Build a continuous slope with a flat runout and raised ice rails.
  const profile = new T.Shape();
  profile.moveTo(0, -0.2);
  profile.lineTo(3.6, -0.2);
  profile.lineTo(3.6, 1.52);
  profile.lineTo(3, 1.52);
  profile.bezierCurveTo(2.11, 1.52, 1.65, 0.15, 0.57, 0.15);
  profile.lineTo(0, 0.15);
  for (const s of [-1, 0, 1]) {
    const d = s ? 0.14 : 1;
    const g = new T.ExtrudeGeometry(profile, {
      depth: d,
      bevelEnabled: false,
      curveSegments: quality === "low" ? 5 : 10,
    });
    slide.add(
      g,
      s ? 0x65c6ee : 0xcbf6ff,
      -71.15,
      base + (s ? 0.17 : 0),
      -96.4 + s * 0.55 - d / 2,
    );
  }
  for (let i = 0; i < 4; i++)
    slide.box(
      i % 2 ? 0x8ed6fb : 0xb5efff,
      -67.38 + i * 0.29,
      base + 0.15 * (4 - i),
      -96.4,
      0.3,
      0.3 * (4 - i),
      1,
    );
  town.pieces.push(...slide.pieces);
}
