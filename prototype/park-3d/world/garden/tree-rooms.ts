import * as T from "three";
import { Parts } from "./parts";
import { cabins, deckZ } from "./tree-layout";

const wood = 0x70391f,
  pine = 0xd99851,
  milk = 0xffedbc,
  brass = 0xffbd46;
const colors = [0x247c78, 0xbf4a32, 0x426e97, 0xffbd47, 0x7ba142];
export function room(p: Parts, lights: Parts, id: number) {
  const { x, y, scale: s, roof } = cabins[id];
  const at = (u: number, h: number, w: number) =>
    new T.Vector3(x + u * s, y + h * s, deckZ + w * s);
  const box = (
    c: number,
    u: number,
    h: number,
    w: number,
    width: number,
    height: number,
    depth: number,
    angle = 0,
  ) => {
    const a = at(u, h, w);
    p.add(
      new T.BoxGeometry(width * s, height * s, depth * s).rotateY(angle),
      c,
      a.x,
      a.y,
      a.z,
    );
  };
  const disc = (
    c: number,
    u: number,
    h: number,
    w: number,
    r: number,
    height: number,
    top = r,
  ) => {
    const a = at(u, h, w);
    p.drum(c, a.x, a.y, a.z, top * s, r * s, height * s, 16);
  };
  const ball = (
    parts: Parts,
    c: number,
    u: number,
    h: number,
    w: number,
    r: number,
  ) => {
    const a = at(u, h, w);
    parts.add(new T.IcosahedronGeometry(r * s, 1), c, a.x, a.y, a.z);
  };
  // Open octagonal timber frame with two opposing doorways and real sight lines.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const panel = (
      color: number,
      u: number,
      h: number,
      r: number,
      width: number,
      height: number,
      depth = 0.14,
    ) =>
      box(
        color,
        Math.cos(a) * u + Math.sin(a) * r,
        h,
        Math.cos(a) * r - Math.sin(a) * u,
        width,
        height,
        depth,
        a,
      );
    panel(wood, 1.16, 1.91, 2.8, 0.19, 3.82, 0.23);
    panel(wood, 0, 3.52, 2.8, 2.34, 0.41, 0.23);
    panel(milk, 0, 3.08, 2.8, 2.33, 0.49);
    if (i === 2 || i === 6) {
      for (const side of [-1, 1])
        panel(roof, side * 0.99, 1.43, 2.8, 0.22, 2.86, 0.22);
      panel(roof, 0, 2.84, 2.8, 2.1, 0.18, 0.23);
      continue;
    }
    panel(milk, 0, 0.61, 2.8, 2.32, 1.22);
    panel(wood, 0, 0.19, 2.8, 2.32, 0.32, 0.18);
    for (const side of [-1, 1]) {
      panel(milk, side * 0.95, 2, 2.8, 0.45, 1.73);
      panel(wood, side * 0.74, 2, 2.8, 0.12, 1.78, 0.22);
    }
    panel(pine, 0, 1.2, 2.8, 1.8, 0.14, 0.4);
    panel(wood, 0, 2.82, 2.8, 1.67, 0.15, 0.23);
    panel(wood, 0, 2, 2.8, 0.065, 1.6, 0.1);
    panel(wood, 0, 2.25, 2.8, 1.48, 0.065, 0.1);
    if (i % 2) {
      panel(roof, 0, 1, 3.08, 1.65, 0.38, 0.42);
      for (let j = -2; j <= 2; j++) {
        const u = j * 0.28;
        const flower = (parts: Parts, c: number, h: number, r: number) =>
          ball(
            parts,
            c,
            Math.cos(a) * u + Math.sin(a) * 3.12,
            h,
            Math.cos(a) * 3.12 - Math.sin(a) * u,
            r,
          );
        flower(p, 0x579333, 1.25, 0.2);
        flower(p, j % 2 ? brass : 0xff8378, 1.42, 0.126);
      }
    }
    p.rod(
      wood,
      at(0, 3.56, 0),
      at(2.8 * Math.sin(a), 3.56, 2.8 * Math.cos(a)),
      0.09 * s,
    );
  }
  for (let j = -9; j <= 9; j++)
    box(
      j % 2 ? 0xc98b4e : 0xdb9b57,
      0,
      0.022,
      j * 0.4,
      2 * Math.sqrt(16 - (j * 0.4) ** 2),
      0.02,
      0.39,
    );
  disc(roof, 0, 0.045, 0, 1.54, 0.022);
  disc(milk, 0, 0.06, 0, 1.38, 0.012);
  disc(roof, 0, 0.071, 0, 1.28, 0.012);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    box(
      milk,
      Math.cos(a) * 1.09,
      0.081,
      Math.sin(a) * 1.09,
      0.14,
      0.012,
      0.14,
      Math.PI / 4 - a,
    );
  }
  disc(wood, 0, 3.31, 0, 0.04, 0.74);
  disc(brass, 0, 3.05, 0, 0.53, 0.34, 0.22);
  ball(lights, 0xffdc84, 0, 2.85, 0, 0.31);
  // Window bench and cushions.
  box(wood, 0, 0.29, 2.21, 2.6, 0.52, 0.8);
  box(roof, 0, 0.62, 2.21, 2.64, 0.17, 0.83);
  for (const side of [-1, 1])
    box(side === 1 ? milk : brass, side * 0.84, 0.96, 2.43, 0.58, 0.56, 0.24);
  box(pine, 0, 0.75, -2.25, 2.75, 0.16, 0.78);
  for (const side of [-1, 1])
    box(wood, side * 1.14, 0.37, -2.25, 0.16, 0.74, 0.65);
  if (id === 0) {
    for (let k = 0; k < 2; k++) {
      box(wood, 0, 1.63 + k * 0.8, -2.25, 2.8, 0.1, 0.74);
      for (let i = 0; i < 13; i++) {
        const h = 0.38 + ((i * 7 + k * 3) % 5) * 0.068,
          u = (i - 6) * 0.186;
        box(
          colors[(i + 2 * k) % 5],
          u,
          0.84 + k * 0.8 + h / 2,
          -2.24,
          0.167,
          h,
          0.47,
        );
        box(milk, u, 0.95 + k * 0.8, -1.99, 0.14, 0.04, 0.04);
      }
    }
    for (const side of [-1, 1])
      box(wood, side * 1.33, 1.65, -2.25, 0.13, 1.62, 0.72);
    for (const i of [-1, 0, 1])
      box(
        colors[i + 1],
        0.67,
        2.55 + i * 0.12,
        -2.24,
        0.71,
        0.115,
        0.5,
        i * 0.12,
      );
  } else if (id === 1) {
    disc(wood, 0, 0.92, -2.25, 0.61, 0.18, 0.45);
    disc(brass, 0, 1.19, -2.25, 0.08, 0.46);
    ball(p, 0x238bb2, 0, 1.89, -2.25, 0.67);
    for (let i = 0; i < 13; i++)
      ball(
        p,
        0x9abd4e,
        0.52 * Math.cos(i * 3),
        1.89 + 0.39 * Math.sin(i * 3),
        -1.89 + 0.06 * Math.sin(i),
        0.16,
      );
    const a = at(0, 1.89, -2.25);
    p.add(
      new T.TorusGeometry(0.8 * s, 0.046 * s, 6, 32).rotateZ(0.4),
      brass,
      a.x,
      a.y,
      a.z,
    );
    ball(lights, brass, 1.04, 1.06, -2.25, 0.21);
  } else {
    for (let j = -1; j <= 1; j++) {
      const u = j * 0.87;
      disc(j ? 0xbc5032 : 0x198778, u, 1.08, -2.24, 0.21, 0.52, 0.34);
      for (let i = -2; i <= 2; i++) {
        const h = 1.94 - 0.18 * Math.abs(i) + (j === 0 ? 0.42 : 0);
        p.rod(
          0x448342,
          at(u, 1.28, -2.24),
          at(u + i * 0.15, h, -2.24),
          0.04 * s,
        );
        ball(p, i % 2 ? 0x8bb832 : 0x43904b, u + i * 0.15, h, -2.24, 0.165);
      }
      ball(p, j ? brass : 0xff7592, u, j ? 2.14 : 2.56, -2.24, 0.18);
    }
  }
}
