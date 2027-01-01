import * as THREE from "three";

/** 沿枝干 UV 绘制可平铺的纵向皮纹和树结。所有树种共用一张高度/颜色图。 */
export function createBarkMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#eeeeee";
  ctx.fillRect(0, 0, 512, 512);

  // 各段错开，延伸到相邻周期，避免树干接缝。
  for (let i = 0; i < 27; i++) {
    const x = (i * 137 + 13) % 512;
    const y = (i * 83) % 512;
    const h = 75 + ((i * 71) % 210);
    const w = 2 + (i % 5);
    const drift = 17 * Math.sin(i * 7);
    const groove = new Path2D();
    groove.moveTo(0, 0);
    groove.bezierCurveTo(drift - w, h * 0.32, -drift - w, h * 0.6, 0, h);
    groove.bezierCurveTo(w - drift, h * 0.6, drift + w, h * 0.32, 0, 0);
    for (const dx of [-512, 0, 512]) {
      for (const dy of [-512, 0]) {
        ctx.save();
        ctx.translate(x + dx, y + dy);
        ctx.fillStyle = "#fff";
        ctx.fill(groove);
        ctx.translate(w, 0);
        ctx.fillStyle = i % 3 ? "#c9c9c9" : "#aaa";
        ctx.fill(groove);
        ctx.restore();
      }
    }
  }
  for (const [x, y, r] of [
    [92, 108, 11],
    [356, 365, 8],
  ]) {
    for (const [size, color] of [
      [1.6, "#fff"],
      [1.32, "#aaa"],
      [1, "#eee"],
      [0.55, "#888"],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x, y, r * size, r * size * 1.68, 0.13, 0, 2 * Math.PI);
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.y = 0.58;
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    map,
    bumpMap: map,
    bumpScale: 0.045,
  });
}
