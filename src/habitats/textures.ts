import * as T from "three";
import { fbm2, noise2, rng } from "./noise";

function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return { canvas, ctx };
}

function finish(canvas: HTMLCanvasElement, repeat: [number, number] = [1, 1]) {
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Neutral, tileable detail maps that multiply the baked vertex colours.
export function groundDetail() {
  const size = 256;
  const { canvas, ctx } = surface(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2,
        v = (y / size) * Math.PI * 2;
      const n = fbm2(u * 1.1 + 4, v * 1.1 + 9, 4);
      const fine = fbm2(u * 5.2, v * 5.2, 2);
      const g = 0.78 + 0.25 * n + 0.12 * fine;
      const i = (y * size + x) * 4;
      img.data[i] = 255 * g * 0.96;
      img.data[i + 1] = 255 * g;
      img.data[i + 2] = 255 * g * 0.86;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const rand = rng(5);
  for (let i = 0; i < 900; i++) {
    const x = rand() * size,
      y = rand() * size,
      len = 3 + rand() * 9,
      ang = rand() * Math.PI,
      lum = rand() > 0.5 ? 235 : 110;
    ctx.strokeStyle = `rgba(${lum},${lum},${lum * 0.82},${0.1 + rand() * 0.16})`;
    ctx.lineWidth = 0.7 + rand();
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox < -12 || x + ox > size + 12 || y + oy < -12 || y + oy > size + 12)
          continue;
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len);
        ctx.stroke();
      }
    }
  }
  return finish(canvas, [1, 1]);
}

export function rockDetail() {
  const size = 256;
  const { canvas, ctx } = surface(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 6,
        v = (y / size) * Math.PI * 6;
      const base = fbm2(u + 2.2, v + 7.7, 4);
      const crack = Math.pow(1 - Math.abs(fbm2(u * 0.55 + 11, v * 0.55 + 3, 3) * 2 - 1), 7);
      const grain = noise2(u * 4.7, v * 4.7);
      let g = 0.82 + 0.16 * base + 0.05 * grain - 0.24 * crack;
      g = Math.min(1, Math.max(0.35, g));
      const i = (y * size + x) * 4;
      img.data[i] = 255 * Math.min(1, g * 1.02);
      img.data[i + 1] = 255 * g;
      img.data[i + 2] = 255 * g * 0.93;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, [1, 1]);
}

export function woodDetail() {
  const w = 512,
    h = 256;
  const { canvas, ctx } = surface(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 2,
        v = (y / h) * Math.PI * 2;
      // Grain runs horizontally (along the log / plank length).
      const grain = fbm2(u * 1.4 + 3, v * 5.8 + 1, 3);
      const fine = fbm2(u * 6 + 9, v * 18 + 2, 2);
      const rings = 0.5 + 0.5 * Math.sin((v * 6 + grain * 7) * 2.2);
      let g = 0.68 + 0.26 * grain + 0.12 * fine + 0.07 * rings;
      g = Math.min(1, Math.max(0.42, g));
      const i = (y * w + x) * 4;
      img.data[i] = 255 * Math.min(1, g * 1.06);
      img.data[i + 1] = 255 * g;
      img.data[i + 2] = 255 * g * 0.86;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, [1, 1]);
}

export function bambooDetail() {
  const w = 128,
    h = 256;
  const { canvas, ctx } = surface(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const u = (x / w) * Math.PI * 4,
        v = (y / h) * Math.PI * 2;
      const fiber = fbm2(u * 2.6, v * 0.55 + 4, 3);
      const streak = noise2(u * 7.5, v * 0.3);
      const g = 0.8 + 0.17 * fiber + 0.06 * streak;
      const i = (y * w + x) * 4;
      img.data[i] = 255 * g;
      img.data[i + 1] = 255 * g;
      img.data[i + 2] = 255 * g * 0.92;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(canvas, [1, 1]);
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  length: number,
  width: number,
  angle: number,
  base: string,
  mid: string,
  tip: string,
  alpha = 1,
  bend = 0,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, 0, 0, -length);
  grad.addColorStop(0, base);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, tip);
  ctx.fillStyle = grad;
  const tipX = bend * length * 0.22;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -length * 0.22, tipX - width * 0.6, -length * 0.7, tipX, -length);
  ctx.bezierCurveTo(tipX + width * 0.6, -length * 0.7, width, -length * 0.22, 0, 0);
  ctx.fill();
  // Midrib and a few side veins.
  ctx.strokeStyle = "rgba(232,244,190,0.45)";
  ctx.lineWidth = Math.max(0.9, width * 0.06);
  ctx.beginPath();
  ctx.moveTo(0, -length * 0.04);
  ctx.quadraticCurveTo(tipX * 0.45, -length * 0.5, tipX * 0.94, -length * 0.92);
  ctx.stroke();
  ctx.strokeStyle = "rgba(210,232,160,0.18)";
  ctx.lineWidth = Math.max(0.7, width * 0.03);
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const mx = tipX * t * t;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(mx, -length * t);
      ctx.quadraticCurveTo(
        mx + side * width * 0.36,
        -length * (t + 0.05),
        mx + side * width * 0.55,
        -length * (t + 0.13),
      );
      ctx.stroke();
    }
  }
  // Darker rim.
  ctx.strokeStyle = "rgba(30,62,22,0.32)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-width, -length * 0.22, tipX - width * 0.6, -length * 0.7, tipX, -length);
  ctx.bezierCurveTo(tipX + width * 0.6, -length * 0.7, width, -length * 0.22, 0, 0);
  ctx.stroke();
  ctx.restore();
}

// A spray of slender bamboo leaves rising from the bottom centre.
export function leafCluster() {
  const size = 512;
  const { canvas, ctx } = surface(size, size);
  const rand = rng(31);
  const palettes = [
    ["#2c5c25", "#568f37", "#93bf58"],
    ["#356b28", "#649f3f", "#a5cc66"],
    ["#3f6f2a", "#75a848", "#b3d178"],
    ["#2a5422", "#4c8533", "#85b452"],
  ];
  // Two slender twigs the leaves hang off.
  for (const [tx, bend] of [
    [-10, -0.12],
    [16, 0.14],
  ] as const) {
    ctx.strokeStyle = "#4f7a34";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(size / 2 + tx * 0.3, size - 2);
    ctx.quadraticCurveTo(size / 2 + tx * 0.8, size - 120, size / 2 + tx + bend * 150, size - 195);
    ctx.stroke();
  }
  // Back layer: darker leaves.
  const backAngles = [-0.98, -0.58, -0.2, 0.24, 0.62, 1.02];
  for (let i = 0; i < backAngles.length; i++) {
    const ang = backAngles[i] + (rand() - 0.5) * 0.16;
    const len = 225 + rand() * 85;
    const wid = 21 + rand() * 8;
    drawLeaf(
      ctx,
      size / 2 + (rand() - 0.5) * 26,
      size - 8,
      len,
      wid,
      ang,
      palettes[0][0],
      palettes[0][1],
      palettes[0][2],
      0.95,
      (rand() - 0.5) * 1.4,
    );
  }
  // Front layer: lighter, uneven lengths.
  const frontAngles = [-1.12, -0.82, -0.52, -0.22, 0.06, 0.36, 0.66, 0.96, 1.18];
  for (let i = 0; i < frontAngles.length; i++) {
    const ang = frontAngles[i] + (rand() - 0.5) * 0.14;
    const len = 165 + rand() * 145;
    const wid = 15 + rand() * 10;
    const p = palettes[1 + (i % 3)];
    drawLeaf(
      ctx,
      size / 2 + (rand() - 0.5) * 22,
      size - 4,
      len,
      wid,
      ang,
      p[0],
      p[1],
      p[2],
      1,
      (rand() - 0.5) * 1.6,
    );
  }
  // Small drooping tips near the branch.
  for (const side of [-1, 1]) {
    drawLeaf(
      ctx,
      size / 2 + side * 20,
      size - 30,
      105 + rand() * 35,
      13 + rand() * 5,
      side * (1.28 + rand() * 0.2),
      "#3a6e2a",
      "#669f40",
      "#a2cb67",
      0.95,
      side * 0.9,
    );
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// One elongated leaf, pointing right, used for litter and falling leaves.
export function leafSingle() {
  const w = 128,
    h = 64;
  const { canvas, ctx } = surface(w, h);
  drawLeaf(ctx, 10, 32, 110, 15, Math.PI / 2, "#3a7129", "#6ea443", "#b2d172");
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function softDot() {
  const { canvas, ctx } = surface(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,251,228,1)");
  g.addColorStop(0.35, "rgba(255,244,204,0.7)");
  g.addColorStop(1, "rgba(255,240,190,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function signBoard() {
  const w = 640,
    h = 400;
  const { canvas, ctx } = surface(w, h);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "#f6eed6");
  bg.addColorStop(1, "#e9dcbb");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  // Faint timber grain.
  const rand = rng(77);
  for (let i = 0; i < 130; i++) {
    ctx.strokeStyle = `rgba(120,92,52,${0.03 + rand() * 0.05})`;
    ctx.lineWidth = 1 + rand() * 2;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + rand() * 8 - 4, w * 0.7, y + rand() * 8 - 4, w, y);
    ctx.stroke();
  }
  ctx.strokeStyle = "#2c5c42";
  ctx.lineWidth = 10;
  roundRect(ctx, 14, 14, w - 28, h - 28, 26);
  ctx.stroke();
  ctx.strokeStyle = "rgba(44,92,66,0.45)";
  ctx.lineWidth = 3;
  roundRect(ctx, 28, 28, w - 56, h - 56, 18);
  ctx.stroke();
  // Bamboo emblem on the left.
  ctx.save();
  ctx.translate(94, 92);
  for (const [dx, tilt, top] of [
    [-10, -0.06, 194],
    [22, 0.07, 156],
  ] as const) {
    ctx.save();
    ctx.translate(dx, 0);
    ctx.rotate(tilt);
    ctx.strokeStyle = "#3c7444";
    ctx.lineWidth = 13;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 180);
    ctx.lineTo(0, 180 - top);
    ctx.stroke();
    ctx.strokeStyle = "#8fb96f";
    ctx.lineWidth = 4;
    for (let k = 1; k < 4; k++) {
      const y = 180 - (top * k) / 4;
      ctx.beginPath();
      ctx.moveTo(-8, y);
      ctx.lineTo(8, y);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const [lx, ly, ang, len] of [
    [-6, 40, -0.95, 74],
    [-4, 22, -0.45, 82],
    [28, 52, 0.7, 66],
    [30, 34, 0.35, 72],
  ] as const) {
    drawLeaf(ctx, lx, ly, len, 13, ang, "#3f7a38", "#6ba54a", "#a6cd6d");
  }
  ctx.restore();
  // Text block.
  ctx.fillStyle = "#234a38";
  ctx.textBaseline = "alphabetic";
  ctx.font = '700 96px "PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
  ctx.fillText("大熊猫", 224, 172);
  ctx.font = '800 42px "Avenir Next","Segoe UI",system-ui,sans-serif';
  ctx.fillStyle = "#386650";
  ctx.fillText("GIANT PANDA", 228, 226);
  ctx.strokeStyle = "rgba(44,92,66,0.5)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(228, 250);
  ctx.lineTo(w - 52, 250);
  ctx.stroke();
  ctx.fillStyle = "#4b6a56";
  ctx.font = '600 24px "PingFang SC","Hiragino Sans GB",system-ui,sans-serif';
  ctx.fillText("中国山地竹林 · Mountain bamboo forests", 228, 288);
  // Footer pill.
  ctx.fillStyle = "#2c5c42";
  roundRect(ctx, 224, 312, 356, 44, 22);
  ctx.fill();
  ctx.fillStyle = "#f6eed6";
  ctx.font = '600 22px "PingFang SC","Hiragino Sans GB",system-ui,sans-serif';
  ctx.fillText("请勿投喂 · Please do not feed", 244, 342);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}