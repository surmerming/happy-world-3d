import * as T from "three";
import { Model, ivory, teal, gold, mint, rose, v } from "./kit";
import { quality } from "../../core/quality";

const cherry = 0xe44147,
  wood = 0x9d5234,
  sea = 0x154455;
const flavours = [rose, 0xffb42d, mint, 0xb598ed, ivory, 0xba6953];

function cone(m: Model, x: number, y: number, z: number, s: number) {
  m.drum(0xd58436, x, y + 0.84 * s, z, 0.69 * s, 0.07 * s, 1.68 * s, 12);
  for (let i = 1; i <= 3; i++)
    m.drum(
      gold,
      x,
      y + i * 0.48 * s,
      z,
      (0.122 + i * 0.18) * s,
      (0.086 + i * 0.18) * s,
      0.09 * s,
      12,
    );
  for (const side of [-1, 1])
    m.oval(
      side < 0 ? mint : rose,
      x + side * 0.46 * s,
      y + 2 * s,
      z,
      0.69 * s,
      0.65 * s,
      0.7 * s,
      1,
    );
  m.oval(ivory, x, y + 2.78 * s, z, 0.72 * s, 0.72 * s, 0.72 * s, 2);
  m.oval(cherry, x, y + 3.5 * s, z, 0.23 * s, 0.22 * s, 0.22 * s, 1);
  m.rod(teal, v(x, y + 3.6 * s, z), v(x + 0.21 * s, y + 4 * s, z), 0.047 * s);
}

// The last terrace kiosk in ENV__promenade faces +Z. Keep the original
// striped awning, roof, window and counter in place.
export function gelato(root: T.Group) {
  const site = new T.Group();
  site.position.set(-139, 0, -15);
  root.add(site);
  const m = new Model();
  m.box(teal, 0, 0.71, 3.04, 8.04, 1.42, 0.14);
  for (let i = -8; i <= 8; i++)
    m.box(0x44aca0, i * 0.45, 0.71, 3.12, 0.34, 1.12, 0.06);
  for (const s of [-1, 1]) {
    m.box(ivory, s * 3.58, 2.03, 3.12, 0.72, 3.95, 0.21);
    m.box(teal, s * 3.58, 2.04, 3.24, 0.47, 3.88, 0.09);
    m.box(ivory, s * 3.58, 2.14, 3.3, 0.095, 2.65, 0.08);
    m.box(teal, s * 4.02, 1.93, 0, 0.1, 3.86, 5.98);
    m.add(
      new T.TorusGeometry(0.85, 0.12, 6, 24).rotateY(Math.PI / 2),
      ivory,
      s * 4.13,
      2,
      0,
    );
    for (const k of [-1, 1]) {
      m.box(cherry, s * 4.14, 2 + k * 0.85, 0, 0.26, 0.26, 0.3);
      m.box(cherry, s * 4.14, 2, k * 0.85, 0.26, 0.3, 0.26);
    }
    m.box(wood, 0.65 + s * 2.37, 4.95, 2.89, 0.18, 0.92, 0.18);
  }
  m.box(teal, 0, 4.28, 4.03, 9.63, 0.43, 0.22);
  m.box(ivory, 0, 4.07, 4.15, 9.68, 0.105, 0.14);
  m.box(ivory, 0, 1.38, 4, 7.96, 0.16, 0.12);
  for (let i = 0; i < 8; i++)
    m.oval(i % 2 ? ivory : cherry, i - 3.5, 3.48, 4.39, 0.51, 0.25, 0.13, 1);
  m.box(sea, 0, 1.79, 3.58, 5.66, 0.29, 0.78);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.92;
    m.box(ivory, x, 1.94, 3.6, 0.86, 0.09, 0.69);
    for (const d of [-1, 1])
      m.oval(flavours[i], x + 0.18 * d, 2, 3.6, 0.23, 0.21, 0.27, 1);
  }
  for (const x of [-2.84, 2.84]) {
    m.box(gold, x, 2.11, 3.94, 0.07, 0.94, 0.06);
    for (let i = 0; i < 4; i++)
      m.drum(0xf2aa58, x * 1.11, 1.91 + i * 0.11, 3.57, 0.18, 0.06, 0.52, 9);
  }
  m.box(ivory, 0, 2.57, 3.94, 5.75, 0.06, 0.06);
  m.box(wood, 0, 2.53, 3.26, 5.84, 0.09, 0.27);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.94;
    m.drum(flavours[i], x, 2.84, 3.25, 0.19, 0.22, 0.51, 10);
    m.drum(gold, x, 3.13, 3.25, 0.22, 0.22, 0.084, 10);
    m.oval(ivory, x, 2.85, 3.45, 0.1, 0.13, 0.03, 1);
  }
  m.drum(teal, -2.63, 6.45, 0, 0.86, 1.04, 0.54, 12);
  cone(m, -2.63, 6.65, 0, 1.19);
  m.box(teal, 0.65, 5.52, 2.89, 5.88, 1.47, 0.34);
  m.box(gold, 0.65, 5.52, 3.07, 5.66, 1.28, 0.08);
  m.box(sea, 0.65, 5.52, 3.13, 5.53, 1.16, 0.06);
  terrace(m);
  seating(m);
  const bulbs = new Model();
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.73;
    m.drum(wood, x, 3.98, 4.18, 0.075, 0.075, 0.16, 8);
    bulbs.oval(0xffe0a3, x, 3.85, 4.18, 0.105, 0.14, 0.105, 1);
  }
  for (let i = 0; i < 5; i++)
    bulbs.drum(0xffdea2, -8.92, 1.18, -3.9 + i * 2.55, 0.082, 0.088, 0.18, 8);
  bulbs.box(0xffeac1, 0, 1.259, 4.04, 7.72, 0.06, 0.06);
  const lamps = bulbs.finish(site, "Gelato lights", true);
  lamps.visible = false;
  const stall = m.finish(site, "ENV__bayGelato");
  const canvas = document.createElement("canvas");
  canvas.width = quality === "low" ? 256 : 512;
  canvas.height = canvas.width / 4;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(canvas.width / 512, canvas.width / 512);
  ctx.fillStyle = "#fff2d0";
  ctx.font = "900 92px system-ui";
  ctx.textAlign = "center";
  ctx.fillText("GELATO", 256, 97);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(
    new T.PlaneGeometry(5.3, 1.325),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  sign.name = "Gelato lettering";
  sign.position.set(0.65, 5.52, 3.17);
  site.add(sign);
  let lastMode = "";
  return (mode: string) => {
    if (mode === lastMode) return;
    lastMode = mode;
    lamps.visible = mode === "night" || mode === "sunset";
    (stall.material as T.MeshStandardMaterial).emissive.setHex(
      mode === "night" ? 0x27170d : 0,
    );
  };
}

// Narrow path along the west side of the existing rock and a clear aisle
// to the serving window. Keep this spur out of the automatic guest routes.
export function onGelatoWalk(x: number, z: number) {
  return (
    (Math.abs(x + 147) < 0.67 && z >= -20.5 && z <= -8) ||
    (x >= -147 &&
      x <= -136.4 &&
      z >= -9.81 &&
      z <= -6.1 &&
      (Math.abs(x + 142.45) > 1.05 || z <= -7.25))
  );
}

function terrace(m: Model) {
  const boards = [0xd59861, 0xe9b879, 0xe6aa68, 0xe0a374];
  m.box(wood, -8, -0.105, 0.5, 1.96, 0.44, 12);
  for (let i = 0; i < 30; i++)
    m.box(boards[i % 4], -8, 0.139, -5.3 + i * 0.4, 2, 0.09, 0.385);
  for (const x of [-8.96, -7.04]) m.box(ivory, x, 0.16, 0.5, 0.1, 0.08, 12);
  for (let i = 0; i < 5; i++) {
    const z = -3.9 + i * 2.55;
    m.drum(teal, -8.92, 0.47, z, 0.084, 0.103, 1.13, 8);
    m.drum(gold, -8.92, 1.05, z, 0.113, 0.113, 0.1, 8);
    if (i)
      m.line(
        ivory,
        0.042,
        [-8.92, 0.94, z - 2.55],
        [-8.92, 0.71, z - 1.275],
        [-8.92, 0.94, z],
      );
  }
  m.box(wood, -0.25, 0.014, 6.5, 13.5, 0.21, 6);
  for (let i = 0; i < 30; i++)
    m.box(boards[i % 4], -6.775 + i * 0.45, 0.15, 6.5, 0.435, 0.08, 6);
  for (const z of [3.6, 9.4]) m.box(ivory, -0.25, 0.177, z, 13.5, 0.05, 0.16);
  for (let i = 0; i < 6; i++)
    m.add(
      new T.BoxGeometry(0.24, 0.024, 0.24).rotateY(Math.PI / 4),
      teal,
      -6.4 + i * 1.09,
      0.197,
      6.2,
    );
}

function seating(m: Model) {
  // Leave the centre and the blue diamond trail free for turning.
  for (const dx of [-1, 1]) {
    m.box(teal, -3.45 + dx, 0.46, 8.77, 0.15, 0.54, 0.59);
    m.box(teal, -3.45 + dx, 1, 9.05, 0.11, 0.8, 0.12);
  }
  for (let i = -1; i <= 1; i++)
    m.box(wood, -3.45, 0.74, 8.77 + i * 0.22, 2.67, 0.12, 0.21);
  for (let i = 0; i < 2; i++)
    m.box(i ? rose : ivory, -3.45, 1 + i * 0.26, 9.05, 2.67, 0.23, 0.13);
  {
    const x = 4.9;
    const z = 7.54;
    m.drum(teal, x, 0.68, z, 0.095, 0.13, 0.97, 10);
    m.drum(wood, x, 1.14, z, 0.74, 0.74, 0.16, 18);
    m.drum(ivory, x, 1.23, z, 0.7, 0.7, 0.04, 18);
    for (const side of [-1, 1]) {
      const seat = z + side * 1.19;
      for (const foot of [-0.32, 0.32])
        m.box(teal, x + foot, 0.44, seat, 0.095, 0.51, 0.54);
      for (let i = -1; i <= 1; i++)
        m.box(wood, x, 0.73, seat + i * 0.21, 1.02, 0.11, 0.198);
      for (const foot of [-0.42, 0.42])
        m.box(teal, x + foot, 1, seat + side * 0.3, 0.08, 0.72, 0.09);
      m.box(mint, x, 1.24, seat + side * 0.32, 1.06, 0.32, 0.09);
    }
    m.drum(wood, x, 2.33, z, 0.052, 0.06, 2.18, 8);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        c = i % 2 ? ivory : 0x169c97;
      m.add(
        new T.ConeGeometry(1.78, 0.66, 1, 1, true, a, Math.PI / 6),
        c,
        x,
        3.26,
        z,
      );
      m.add(
        new T.CylinderGeometry(1.78, 1.78, 0.16, 1, 1, true, a, Math.PI / 6),
        c,
        x,
        2.85,
        z,
      );
    }
    m.oval(gold, x, 3.63, z, 0.13);
    if (quality !== "low") {
      for (const s of [-1, 1]) {
        m.drum(ivory, x + 0.33 * s, 1.37, z, 0.16, 0.09, 0.24, 8);
        m.oval(s < 0 ? mint : rose, x + 0.33 * s, 1.5, z, 0.15, 0.15, 0.15, 1);
      }
    }
  }
}
