import * as T from "three";
import { front, shops, type Shop } from "./shops";

const cream = 0xffedca,
  brass = 0xeab254,
  oak = 0x914f32;
const candy = [0xff917e, 0xffc34d, 0x79cdb7, 0x90b4ef, 0xf393ba];

// Share one batch per primitive across the entire street.
class Batch {
  private parts: [T.Matrix4, number][] = [];
  constructor(
    private geometry: T.BufferGeometry,
    private frame: T.Matrix4,
  ) {}
  add = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) => {
    const matrix = new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z);
    this.parts.push([matrix.premultiply(this.frame), color]);
  };
  build(scene: T.Scene) {
    const mesh = new T.InstancedMesh(
      this.geometry,
      new T.MeshStandardMaterial({ roughness: 0.76 }),
      this.parts.length,
    );
    this.parts.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, new T.Color(color));
    });
    scene.add(mesh);
  }
}

function sign(shop: Shop) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 144;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#" + new T.Color(shop.color).getHexString();
  ctx.fillRect(0, 0, 768, 144);
  ctx.strokeStyle = "#ffd68c";
  ctx.lineWidth = 5;
  ctx.strokeRect(9, 9, 750, 126);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff4d6";
  ctx.font = "bold 82px sans-serif";
  ctx.fillText(shop.name, 384, 78);
  for (const x of [78, 690]) ctx.fillText("✦", x, 78);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(
    new T.PlaneGeometry(4.8, 0.9),
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
}

export function buildShops(scene: T.Scene) {
  // Keep the original upper storeys and awnings. Only edit the interior copy,
  // whose vertex attributes initially share the overview's buffers.
  const garden = scene.getObjectByName("GardenBackdrop");
  if (!garden) return;
  garden.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !obj.name.startsWith("ENV__market")) return;
    const p = obj.geometry.getAttribute("position").clone();
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(4.28, p.getY(i)));
    obj.geometry.setAttribute("position", p);
  });
  const frame = new T.Matrix4();
  const boxes = new Batch(new T.BoxGeometry(), frame);
  const balls = new Batch(new T.SphereGeometry(0.5, 12, 8), frame);
  const drums = new Batch(new T.CylinderGeometry(0.5, 0.5, 1, 16), frame);
  const box = boxes.add,
    ball = balls.add,
    drum = drums.add;
  const glass = new T.MeshBasicMaterial({
    color: 0x8adbe1,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  });
  const panes = new T.BoxGeometry(1, 1, 1);
  const trim = new T.MeshStandardMaterial({ color: brass });
  const doors: { shop: Shop; leaf: T.Group; direction: number }[] = [];

  for (const shop of shops) {
    const { side, center, color, kind } = shop;
    const room = new T.Group();
    room.name = "Shop__" + shop.name;
    room.position.set(side * front, 0, center);
    room.rotation.y = (-side * Math.PI) / 2;
    room.updateMatrix();
    frame.copy(room.matrix);
    scene.add(room);
    const entry = (shop.door - center) * side;
    const panel = sign(shop);
    panel.position.set(entry, 3.54, 0.24);
    room.add(panel);
    const inside = panel.clone();
    inside.position.set(0, 3.24, -8.65);
    room.add(inside);
    // Ceiling, tiled floor, back wall and inset display windows.
    box(0, 4.03, -7.5, 13, 0.36, 15.3, cream);
    box(0, -0.06, -4.5, 13, 0.16, 9, 0xffdaac);
    for (let i = -6; i <= 6; i++) {
      box(i, 0.025, -4.5, 0.018, 0.01, 9, 0xc79d75);
      if (i <= 2) box(0, 0.025, i - 2.5, 13, 0.01, 0.018, 0xc79d75);
    }
    box(0, 2, -9, 13, 4, 0.32, color);
    box(0, 3.51, 0, 13, 1.02, 0.4, color);
    for (const s of [-1, 1]) {
      box(s * 6.38, 2, -6.5, 0.24, 4, 13, cream);
      const edge = entry + s * 1.48;
      const width = 6.4 - s * edge;
      const mid = edge + (s * width) / 2;
      box(mid, 0.42, 0, width, 0.84, 0.32, color);
      box(mid, 0.87, -0.3, width, 0.1, 1.18, cream);
      box(edge, 1.5, 0, 0.19, 3, 0.42, brass);
      box(s * 6.27, 1.5, 0, 0.42, 3, 0.5, color);
      for (let i = 1; i * 2.3 < width; i++)
        box(edge + s * i * 2.3, 1.92, 0, 0.09, 2.2, 0.15, cream);
      if (width > 2) {
        box(mid, 0.64, 0.32, width - 0.65, 0.38, 0.47, oak);
        for (let j = 0; j < width - 1.2; j += 0.42) {
          const x = mid - width / 2 + 0.61 + j;
          box(x, 0.88, 0.34, 0.44, 0.19, 0.39, 0x649546);
          box(
            x,
            1.02,
            0.35,
            0.21,
            0.22,
            0.21,
            candy[Math.floor(j * 3) % candy.length],
          );
        }
      }
      const windowPane = new T.Mesh(panes, glass);
      windowPane.position.set(mid, 1.94, 0.08);
      windowPane.scale.set(width, 2.18, 0.025);
      room.add(windowPane);
      const leaf = new T.Group();
      leaf.name = "SlidingDoor";
      room.add(leaf);
      doors.push({ shop, leaf, direction: s });
      const pane = new T.Mesh(panes, glass);
      pane.scale.set(1.45, 3, 0.035);
      leaf.add(pane);
      for (const k of [-1, 1]) {
        const rail = new T.Mesh(panes, trim);
        rail.scale.set(0.075, 3, 0.08);
        rail.position.x = k * 0.7;
        leaf.add(rail);
        const bar = new T.Mesh(panes, trim);
        bar.scale.set(1.45, 0.12, 0.08);
        bar.position.y = k * 1.41;
        leaf.add(bar);
      }
      const handle = new T.Mesh(panes, trim);
      handle.position.set(-s * 0.49, -0.17, 0.09);
      handle.scale.set(0.07, 0.56, 0.12);
      leaf.add(handle);
      for (let i = 0.74; i < width - 0.45; i += 1.2)
        display(edge + s * i, 0.94, -0.48, Math.floor(i));
      for (let i = 0; i < 3; i++) {
        const z = -2 - i * 2.65;
        box(s * 5.87, 0.61, z, 0.92, 1.2, 2.45, color);
        box(s * 5.87, 1.24, z, 1, 0.1, 2.5, brass);
        for (const k of [-0.59, 0.59]) display(s * 5.87, 1.3, z + k, i);
      }
    }
    // Merchandise stays along the perimeter, leaving the centre open for walking.
    function display(x: number, y: number, z: number, i: number) {
      const tint = candy[i % candy.length];
      if (kind === "bear") {
        const fur = 0xd18d54;
        ball(x, y + 0.29, z, 0.58, 0.59, 0.5, fur);
        ball(x, y + 0.28, z + 0.16, 0.4, 0.45, 0.25, cream);
        ball(x, y + 0.65, z, 0.66, 0.56, 0.54, fur);
        for (const s of [-1, 1]) {
          ball(x + s * 0.21, y + 0.89, z, 0.19, 0.2, 0.18, fur);
          ball(x + s * 0.13, y + 0.68, z + 0.25, 0.073, 0.09, 0.065, 0x281e21);
          ball(x + s * 0.19, y + 0.1, z + 0.16, 0.23, 0.17, 0.24, fur);
        }
        ball(x, y + 0.57, z + 0.27, 0.13, 0.09, 0.09, 0x512d23);
        drum(x, y + 0.45, z, 0.54, 0.095, 0.5, tint);
      } else if (kind === "post" || kind === "gift") {
        const post = kind === "post";
        box(x, y + 0.3, z, 0.84, 0.58, post ? 0.15 : 0.65, post ? cream : tint);
        if (post) {
          box(x + 0.25, y + 0.46, z + 0.09, 0.19, 0.16, 0.02, 0xb94738);
          for (const side of [-1, 1])
            for (let k = 0; k < 8; k++)
              box(
                x + side * k * 0.05,
                y + 0.23 + k * 0.04,
                z + 0.09,
                0.06,
                0.04,
                0.02,
                oak,
              );
        } else {
          box(x, y + 0.32, z, 0.13, 0.65, 0.68, brass);
          box(x, y + 0.32, z, 0.88, 0.12, 0.68, brass);
          for (const side of [-1, 1])
            ball(x + 0.12 * side, y + 0.7, z, 0.25, 0.2, 0.18, cream);
        }
      } else if (kind === "bread") {
        ball(x, y + 0.23, z, 0.89, 0.51, 0.49, 0xd38637);
        for (let j = -1; j < 2; j++)
          ball(
            x + 0.22 * j,
            y + 0.435 - 0.04 * j * j,
            z,
            0.061,
            0.08,
            0.26,
            cream,
          );
      } else if (kind === "coffee") {
        drum(x, y + 0.06, z, 0.83, 0.08, 0.83, cream);
        drum(x, y + 0.34, z, 0.57, 0.53, 0.46, tint);
        drum(x, y + 0.61, z, 0.51, 0.02, 0.51, 0x562816);
        ball(x + 0.31, y + 0.37, z, 0.25, 0.29, 0.12, brass);
        ball(x, y + 0.63, z, 0.25, 0.02, 0.17, cream);
      } else if (kind === "ice" || kind === "candy" || kind === "balloon") {
        const h = kind === "balloon" ? 1.18 : 0.71;
        drum(
          x,
          y + h * 0.42,
          z,
          kind === "ice" ? 0.43 : 0.045,
          h * 0.84,
          0.05,
          brass,
        );
        ball(x, y + h, z, 0.61, kind === "balloon" ? 0.8 : 0.58, 0.56, tint);
        ball(x - 0.09, y + h + 0.12, z + 0.21, 0.13, 0.12, 0.08, cream);
      } else if (kind === "cake") {
        drum(x, y + 0.04, z, 0.91, 0.07, 0.91, cream);
        drum(x, y + 0.24, z, 0.76, 0.35, 0.76, tint);
        drum(x, y + 0.43, z, 0.79, 0.1, 0.79, cream);
        for (let k = 0; k < 6; k++)
          ball(
            x + 0.25 * Math.cos(k * 1.047),
            y + 0.54,
            z + 0.25 * Math.sin(k * 1.047),
            0.15,
            0.16,
            0.15,
            k % 2 ? 0xdc4149 : cream,
          );
      } else if (kind === "book") {
        for (let k = 0; k < 5; k++) {
          const h = 0.61 + 0.1 * ((k + i) % 3);
          box(
            x + (k - 2) * 0.18,
            y + h / 2,
            z,
            0.16,
            h,
            0.46,
            candy[(i + k) % 5],
          );
          box(
            x + (k - 2) * 0.18,
            y + h * 0.72,
            z + 0.23,
            0.12,
            0.06,
            0.02,
            cream,
          );
        }
      } else {
        drum(x, y + 0.18, z, 0.45, 0.36, 0.45, 0xce7958);
        for (let k = -1; k <= 1; k++) {
          const h = 0.93 - 0.17 * Math.abs(k);
          drum(x + k * 0.21, y + h / 2, z, 0.04, h, 0.04, 0x437149);
          for (let j = 0; j < 6; j++)
            ball(
              x + k * 0.21 + 0.12 * Math.cos(j * 1.047),
              y + h + 0.12 * Math.sin(j * 1.047),
              z,
              0.17,
              0.17,
              0.16,
              tint,
            );
          ball(x + k * 0.21, y + h, z + 0.065, 0.16, 0.16, 0.14, brass);
        }
      }
    }
    for (const x of [-4, 0, 4]) {
      box(x, 1.36, -8.69, 3.83, 2.72, 0.2, oak);
      for (const y of [0.28, 1.58]) {
        box(x, y, -8.26, 3.86, 0.11, 1.1, cream);
        for (let i = 0; i < 3; i++)
          display(x + (i - 1) * 1.18, y + 0.06, -8.19, i + Math.abs(x));
      }
      for (const z of [-2.4, -6]) {
        drum(x, 3.62, z, 0.045, 0.54, 0.045, oak);
        drum(x, 3.31, z, 0.84, 0.24, 0.84, brass);
        ball(x, 3.16, z, 0.64, 0.3, 0.64, 0xfff5cf);
      }
    }
    box(0, 0.05, -6.2, 10, 0.04, 2.2, color);
    for (const z of [-5.24, -7.16]) box(0, 0.075, z, 9.8, 0.01, 0.045, brass);
  }
  for (const batch of [boxes, balls, drums]) batch.build(scene);
  return (camera: T.Camera) => {
    const { x, z } = camera.position;
    for (const { shop, leaf, direction } of doors) {
      const distance = Math.hypot(x - front * shop.side, z - shop.door);
      const open = 1 - T.MathUtils.smoothstep(distance, 1.75, 4.5);
      leaf.position.set(
        (shop.door - shop.center) * shop.side +
          direction * (0.73 + open * 1.47),
        1.5,
        -0.22,
      );
    }
  };
}
