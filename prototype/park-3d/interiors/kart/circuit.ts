import { sweets } from "./sweets";
import * as T from "three";
import { RidePath } from "../ride/path";

import { boostPad } from "./models";

export const pads = [
  [0.075, -1.65],
  [0.235, 1.65],
  [0.405, -1.65],
  [0.58, 1.65],
  [0.745, -1.65],
  [0.925, 1.65],
];

// Smooth the polygon twice to give both edges room through the S bends.
function layout() {
  let points = [
    [-16, 18],
    [18, 18],
    [26, 11],
    [26, 1],
    [13, -6],
    [16, -19],
    [4, -22],
    [-6, -12],
    [-20, -17],
    [-28, -8],
    [-25, 6],
  ].map(([x, z]) => new T.Vector3(x, 0, z));
  for (let i = 0; i < 2; i++) {
    points = points.flatMap((a, j) => {
      const b = points[(j + 1) % points.length];
      return [a.clone().lerp(b, 0.25), a.clone().lerp(b, 0.75)];
    });
  }
  // Start on the long straight, facing +X.
  points.push(points.shift()!);
  return RidePath.build(new T.CatmullRomCurve3(points, true), 0.001);
}

function paint(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function asphalt() {
  const map = paint(768, 512, (c) => {
    c.fillStyle = "#414756";
    c.fillRect(0, 0, 768, 512);
    let seed = 73;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 80000; i++) {
      c.fillStyle = random() < 0.5 ? "#11162935" : "#eff3ff18";
      c.fillRect(random() * 768, random() * 512, 1.5, 1.5);
    }
    for (let i = 0; i < 2; i++) {
      c.fillStyle = "#13b59e";
      c.fillRect(0, 0, 66, 512);
      for (let j = 0; j < 4; j++) {
        c.fillStyle = j % 2 ? "#fffaf2" : "#f13641";
        c.fillRect(31, j * 128, 42, 128);
        c.fillStyle = "#161d3733";
        c.fillRect(31, j * 128, 42, 4);
      }
      c.fillStyle = "#fffdf3";
      c.fillRect(78, 0, 8, 512);
      c.fillStyle = "#16172827";
      c.fillRect(86, 0, 12, 512);
      for (const x of [196, 280, 342]) {
        c.fillStyle = "#12152521";
        c.fillRect(x, 0, 16, 512);
      }
      c.translate(768, 0);
      c.scale(-1, 1);
    }
  });
  map.wrapT = T.RepeatWrapping;
  return map;
}

export function buildCircuit(root: T.Group, overview = false) {
  const path = layout();
  const sections = Math.ceil(path.length * 4);
  const vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  const frame = new T.Object3D();
  const repeats = Math.round(path.length / 5.12);
  for (let i = 0; i <= sections; i++) {
    const u = i / sections;
    path.sample(u, frame.position, frame.quaternion);
    for (const side of [-1, 1]) {
      const v = new T.Vector3(side * 3.84, 0, 0)
        .applyQuaternion(frame.quaternion)
        .add(frame.position);
      vertices.push(v.x, 0, v.z);
      uv.push(side === 1 ? 1 : 0, u * repeats);
    }
    const j = i * 2;
    if (i < sections) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const road = new T.Mesh(geo, new T.MeshStandardMaterial({ map: asphalt() }));
  road.name = "KartAsphalt";
  road.receiveShadow = true;
  root.add(road);
  // The map supplies the surrounding lawn. Only fill the infield there.
  const outline = new T.Shape();
  if (overview) {
    for (let i = 0; i < sections; i++) {
      path.sample(i / sections, frame.position);
      const { x, z } = frame.position;
      if (i === 0) outline.moveTo(x, -z);
      else outline.lineTo(x, -z);
    }
    outline.closePath();
  }
  const lawn = new T.Mesh(
    overview ? new T.ShapeGeometry(outline) : new T.CircleGeometry(45, 96),
    new T.MeshStandardMaterial({ color: 0x78bf51 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -0.035;
  lawn.receiveShadow = true;
  root.add(lawn);
  sweets(root);

  const blocks: [T.Matrix4, number][] = [];
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const transform = new T.Matrix4()
      .makeTranslation(x, y, z)
      .scale(new T.Vector3(w, h, d));
    blocks.push([transform.premultiply(frame.matrix), color]);
  }
  const n = Math.ceil(path.length / 1.1);
  const gold = 0xffb30a,
    navy = 0x152043;
  // The outside wall travels farther than the inside wall on tight bends.
  const before = new T.Vector3(),
    after = new T.Vector3();
  for (let i = 0; i < n; i++) {
    path.tangentAt((i - 0.5) / n, before);
    path.tangentAt((i + 0.5) / n, after);
    const angle = Math.asin(before.cross(after).y);
    path.sample(i / n, frame.position, frame.quaternion);
    frame.updateMatrix();
    for (const s of [-1, 1]) {
      block(
        s * 4.08,
        0.24,
        0,
        0.34,
        0.53,
        path.length / n + s * 4.08 * angle + 0.09,
        i % 6 < 3 ? 0x2053ac : 0xfff8ef,
      );
      if (i % 10 === 4) {
        block(s * 4.36, 1.3, 0, 0.055, 2.65, 0.055, navy);
        block(
          s * 4.36,
          2.04,
          0,
          0.06,
          1.22,
          0.63,
          [0xff4854, gold, 0x00c4dc][Math.floor(i / 10) % 3],
        );
      }
    }
  }
  path.sample(0, frame.position, frame.quaternion);
  frame.updateMatrix();
  for (let j = 0; j < 16; j++)
    for (let r = 0; r < 3; r++)
      block(
        (j - 7.5) * 0.375,
        0.009,
        (r - 1) * 0.375,
        0.375,
        0.01,
        0.375,
        (j + r) % 2 ? navy : 0xffffff,
      );
  for (const s of [-1, 1]) {
    block(s * 3.68, 2.1, 0, 0.4, 4.2, 0.5, gold);
    block(s * 3.68, 0.61, 0, 0.63, 1.22, 0.77, navy);
    for (let j = 0; j < 4; j++) {
      const z = 2.4 + j * 2.65;
      block(s * 1.67, 0.011, z, 1.74, 0.01, 0.08, 0xffffff);
      for (const edge of [-1, 1])
        block(
          s * 1.67 + edge * 0.83,
          0.011,
          z + 0.23,
          0.08,
          0.01,
          0.48,
          0xffffff,
        );
    }
  }
  block(0, 4.43, 0, 8.1, 1.15, 0.56, navy);
  block(0, 3.83, 0, 8.18, 0.12, 0.59, gold);
  const sign = new T.Mesh(
    new T.PlaneGeometry(8, 1.08),
    new T.MeshBasicMaterial({
      map: paint(1024, 138, (c) => {
        c.fillStyle = "#152043";
        c.fillRect(0, 0, 1024, 138);
        c.fillStyle = "#fff";
        c.font = "italic 1000 99px sans-serif";
        c.textAlign = "center";
        c.fillText("PUP KART", 512, 104);
        for (const edge of [0, 872])
          for (let i = 0; i < 4; i++)
            for (let j = 0; j < 4; j++)
              if ((i + j) % 2) c.fillRect(edge + i * 38, j * 35, 38, 35);
      }),
    }),
  );
  sign.position.copy(frame.position);
  sign.quaternion.copy(frame.quaternion);
  sign.translateY(4.43).translateZ(0.29);
  root.add(sign);
  const mesh = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial(),
    blocks.length,
  );
  blocks.forEach(([matrix, color], i) => {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  root.add(mesh);
  for (const [u, x] of pads) {
    const pad = boostPad();
    pad.name = "KartBoostPad";
    path.sample(u, pad.position, pad.quaternion);
    pad.translateX(x).translateY(0.027);
    root.add(pad);
  }
  return path;
}
