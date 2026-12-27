// @ts-nocheck
/* 3D 动物园场景构件：地形、39 块领地、湖泊、树木、铁轨、小火车、站点、入口 */
import * as T from "three";
import { VMAT, M, mergeParts, buildTreeGeos, lookFor, critterParts, isSeaLook, pavilionParts, stationParts } from "./props";
import { ANIMALS, ZONES, PARK, TRANSITIONS, ZOO } from "./data";

export { ANIMALS, ZONES, PARK, TRANSITIONS, ZOO };
export const S = 0.1, CX = 840, CY = 610;
export const toX = (x) => (x - CX) * S;
export const toZ = (y) => (y - CY) * S;

export function mulberry(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function blobPts(cx, cy, rx, ry, seed, wobble = 0.09, n = 18) {
  const rnd = mulberry(seed * 991 + 17);
  const p1 = rnd() * 6.28, p2 = rnd() * 6.28, p3 = rnd() * 6.28;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2;
    const k = 1 + wobble * (0.6 * Math.sin(3 * th + p1) + 0.35 * Math.sin(2 * th + p2) + 0.25 * Math.sin(4 * th + p3));
    pts.push([cx + Math.cos(th) * rx * k, cy + Math.sin(th) * ry * k]);
  }
  return pts;
}

export function shapeFromPts(pts) {
  const sh = new T.Shape();
  sh.moveTo(pts[0].x, pts[0].y);
  if (pts.length > 2) sh.splineThru([...pts.slice(1), pts[0].clone()]);
  else sh.lineTo(pts[1].x, pts[1].y);
  sh.closePath();
  return sh;
}

/** 平铺在 XZ 平面的不规则圆片，几何中心在 (cx, 0, cz) */
function flatBlob(rx, rz, seed, cx = 0, cz = 0, wobble = 0.1, n = 16) {
  const pts = blobPts(0, 0, rx, rz, seed, wobble, n).map(([x, z]) => new T.Vector2(x, -z));
  const geo = new T.ShapeGeometry(shapeFromPts(pts), 8);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, cz);
  return geo;
}

/* 皮克斯式鲜亮糖果色生态色板 */
export const BIOME = {
  savanna: { fill: 0xffdf9a, ink: 0xb8862a },
  outback: { fill: 0xffc08e, ink: 0xbf6a34 },
  forest: { fill: 0xb4e88a, ink: 0x3f9a4a },
  tiger: { fill: 0xcdf08e, ink: 0x5a9a34 },
  bamboo: { fill: 0xc4f28a, ink: 0x4aa538 },
  polar: { fill: 0xe9f9ff, ink: 0x7fb0cf },
  ocean: { fill: 0x92dcf7, ink: 0x2f8ec4 },
  wetland: { fill: 0x9fe9d6, ink: 0x2aa698 },
  bird: { fill: 0xa9e2fd, ink: 0x4a92c9 },
};

/* 穿梭园区的小火车环线：外环串联 7 站，再从东南入园绕湖一圈、穿过菱形交叉回到入口总站 */
export const TRACK_POINTS = [
  // 外环：入口总站 → 飞鸟站 → 河岸站 → 海洋站 → 极地站 → 森林站 → 草原站
  [840, 1005], [782, 1022], [712, 1034], [640, 1038], [566, 1036], [490, 1038], [405, 1036],
  [335, 1022], [285, 990], [260, 942], [256, 884], [214, 842], [162, 798], [140, 738], [142, 682],
  [128, 610], [114, 528], [102, 448], [96, 368], [104, 290], [116, 222], [140, 164],
  [196, 120], [258, 98], [328, 86], [408, 84], [490, 86], [570, 90], [650, 94], [735, 94],
  [820, 90], [892, 88], [972, 86], [1060, 86], [1150, 84], [1240, 82], [1320, 84],
  [1404, 90], [1474, 104], [1556, 160], [1582, 220], [1592, 292], [1598, 368], [1592, 444],
  [1576, 520], [1566, 600], [1560, 690], [1540, 780], [1496, 862], [1432, 925], [1350, 968],
  [1260, 990], [1168, 1000], [1082, 1000], [1020, 985],
  // 穿梭园区：东南入园 → 湖西南 → 中央西廊道北上 → 湖北岸东行 → 发卡弯 → 沿湖西岸南下 → 菱形交叉 → 回入口总站
  [978, 944], [940, 872], [904, 806], [846, 786], [766, 778], [690, 772], [624, 752],
  [586, 700], [578, 632], [582, 560], [596, 492], [618, 442], [658, 406], [720, 390],
  [790, 386], [860, 394], [930, 410], [984, 440], [998, 474], [966, 488],
  [930, 480], [880, 468], [810, 466], [742, 470], [690, 490], [654, 526], [636, 570],
  [628, 620], [630, 672], [642, 722], [668, 760], [712, 806], [752, 842], [790, 882],
  [818, 928], [836, 972],
];

export const WATER_IDS = new Set([
  "hippo-lagoon", "aviary-lake", "beluga-hall", "whale-shark-hall", "dolphin-bay", "pinniped-point",
  "coral-reef", "shark-hall", "jellyfish-hall", "octopus-den", "otter-creek", "capybara-bank",
  "great-river-hall", "riverbank-house", "penguin-coast", "walrus-bay",
]);
export const ROCK_IDS = new Set(["lion-rock", "polar-ice", "arctic-wolf", "red-centre", "tortoise-yard", "bear-hollow", "arctic-fox"]);
export const INDOOR_IDS = new Set([
  "whale-shark-hall", "beluga-hall", "coral-reef", "shark-hall", "octopus-den", "jellyfish-hall",
  "great-river-hall", "riverbank-house", "reptile-house",
]);

export const TERRITORIES = [];
ZONES.forEach((z) => z.territories.forEach((t) => TERRITORIES.push({ ...t, zone: z.id })));
export const ZONE_BY_ID = new Map(ZONES.map((z) => [z.id, z]));
export const TERR_BY_ID = new Map(TERRITORIES.map((t) => [t.id, t]));

export const LAKE_MAT = new T.MeshPhysicalMaterial({ color: 0x37c6f2, roughness: 0.08, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.06 });
export const WATER_MAT = new T.MeshPhysicalMaterial({ color: 0x4fd2f4, roughness: 0.12, metalness: 0.04, clearcoat: 0.95, clearcoatRoughness: 0.1 });
export const OCEAN_MAT = new T.MeshPhysicalMaterial({ color: 0x1fa3e8, roughness: 0.12, metalness: 0.06, clearcoat: 0.95, clearcoatRoughness: 0.08 });

function blobPath(ctx, cx, cy, rx, ry, seed, wobble = 0.085, n = 18, t = 0.19) {
  const pts = blobPts(cx, cy, rx, ry, seed, wobble, n);
  const at = (i) => pts[(i + n) % n];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    ctx.bezierCurveTo(
      p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t,
      p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t,
      p2[0], p2[1]
    );
  }
  ctx.closePath();
}

/* ================= 地面贴图 ================= */
export function makeGroundTexture(anisotropy = 4) {
  const K = 1.2;
  const cv = document.createElement("canvas");
  cv.width = Math.round(1680 * K);
  cv.height = Math.round(1220 * K);
  const ctx = cv.getContext("2d");
  ctx.scale(K, K);
  const grad = ctx.createLinearGradient(0, 0, 0, 1220);
  grad.addColorStop(0, "#b9e58c");
  grad.addColorStop(0.55, "#c6eb95");
  grad.addColorStop(1, "#b8e383");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1680, 1220);
  const rnd = mulberry(77);
  for (let i = 0; i < 560; i++) {
    const x = rnd() * 1680, y = rnd() * 1220, r = 16 + rnd() * 70;
    ctx.fillStyle = rnd() > 0.5 ? `rgba(140,212,110,${0.06 + rnd() * 0.1})` : `rgba(236,250,180,${0.06 + rnd() * 0.13})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.5 + rnd() * 0.45), rnd() * 3, 0, 7);
    ctx.fill();
  }
  // 展区底色
  ZONES.forEach((z) => {
    z.land.forEach(([x, y, rx, ry, seed]) => {
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = z.wash;
      blobPath(ctx, x, y, rx + 28, ry + 28, seed + 7, 0.07, 16);
      ctx.fill();
      ctx.globalAlpha = 0.95;
      blobPath(ctx, x, y, rx, ry, seed, 0.08, 18);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.setLineDash([9, 10]);
      ctx.strokeStyle = z.stroke;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = 2.6;
      blobPath(ctx, x, y, rx + 3, ry + 3, seed + 1, 0.08, 18);
      ctx.stroke();
      ctx.restore();
    });
  });
  // 领地外围生态过渡晕
  TERRITORIES.forEach((t) => {
    const bm = BIOME[t.biome] || BIOME.savanna;
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = "#" + bm.fill.toString(16).padStart(6, "0");
    blobPath(ctx, t.x, t.y, t.rx + 15, t.ry + 15, t.seed + 4, 0.09, 18);
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#" + bm.ink.toString(16).padStart(6, "0");
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.globalAlpha = 1;
  });
  // 步道
  const strokePoly = (pts, closed) => {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    const trace = (width, style, dash) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (closed) ctx.closePath();
      ctx.lineWidth = width;
      ctx.strokeStyle = style;
      ctx.setLineDash(dash || []);
      ctx.stroke();
      ctx.setLineDash([]);
    };
    trace(23, "#e0c996");
    trace(16, "#fff6e2");
    trace(1.8, "#d9c08c", [2, 9]);
  };
  const ring = [];
  for (let i = 0; i < 26; i++) {
    const th = (i / 26) * Math.PI * 2;
    const k = 1 + 0.025 * Math.sin(3 * th + 0.8) + 0.02 * Math.sin(5 * th);
    ring.push([PARK.lake.x + Math.cos(th) * 238 * k, PARK.lake.y + Math.sin(th) * 156 * k]);
  }
  strokePoly(ring, true);
  PARK.paths.forEach((pts) => strokePoly(pts, false));
  strokePoly([[840, 1074], [840, 1146], [840, 1210]], false);
  strokePoly([[690, 640], [735, 700], [742, 760], [760, 850], [800, 950], [840, 990]], false);
  // 入口广场
  ctx.fillStyle = "#f1e7cd";
  blobPath(ctx, 840, 1082, 60, 44, 41, 0.05, 16);
  ctx.fill();
  ctx.strokeStyle = "#c8b78f";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#faf4e3";
  blobPath(ctx, 840, 1082, 47, 32, 42, 0.05, 16);
  ctx.fill();
  ctx.strokeStyle = "#d3c4a0";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // 草纹与小花
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * 1680, y = rnd() * 1220;
    ctx.strokeStyle = rnd() > 0.5 ? "rgba(120,150,86,0.22)" : "rgba(170,190,120,0.26)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 5, y - 4 - rnd() * 5);
    ctx.stroke();
  }
  const fcols = ["#f2b6c2", "#f7d98a", "#cfb3e6", "#f6a98e", "#fff5dc"];
  for (let i = 0; i < 300; i++) {
    const x = rnd() * 1680, y = rnd() * 1220;
    ctx.fillStyle = fcols[Math.floor(rnd() * fcols.length)];
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, 1.6 + rnd() * 2, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/* ================= 浮岛底板 ================= */
export function buildIsland(groundTex) {
  const group = new T.Group();
  const basePts = blobPts(840, 624, 868, 646, 5, 0.035, 26).map(([x, y]) => new T.Vector2(toX(x), -toZ(y)));
  const baseGeo = new T.ExtrudeGeometry(shapeFromPts(basePts), {
    depth: 3.2, bevelEnabled: true, bevelThickness: 0.55, bevelSize: 1.3, bevelSegments: 3, curveSegments: 10,
  });
  baseGeo.rotateX(-Math.PI / 2);
  baseGeo.computeBoundingBox();
  baseGeo.translate(0, -baseGeo.boundingBox.max.y, 0);
  const soilMat = new T.MeshStandardMaterial({ color: 0xd9b182, roughness: 1, metalness: 0 });
  const base = new T.Mesh(baseGeo, soilMat);
  base.receiveShadow = true;
  base.castShadow = true;
  group.add(base);
  // 底层深色土层
  const underPts = blobPts(840, 624, 850, 630, 8, 0.03, 26).map(([x, y]) => new T.Vector2(toX(x), -toZ(y)));
  const underGeo = new T.ExtrudeGeometry(shapeFromPts(underPts), { depth: 0.7, bevelEnabled: false, curveSegments: 10 });
  underGeo.rotateX(-Math.PI / 2);
  underGeo.translate(0, -3.75, 0);
  const under = new T.Mesh(underGeo, new T.MeshStandardMaterial({ color: 0xbd9568, roughness: 1 }));
  group.add(under);
  // 草地顶面（贴图对齐 map 坐标）
  const gPts = blobPts(840, 624, 846, 628, 6, 0.03, 26).map(([x, y]) => new T.Vector2(toX(x), -toZ(y)));
  const gGeo = new T.ShapeGeometry(shapeFromPts(gPts), 14);
  gGeo.rotateX(-Math.PI / 2);
  const pos = gGeo.attributes.position, uv = gGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) * 10 + 840) / 1680, 1 - (pos.getZ(i) * 10 + 610) / 1220);
  }
  const ground = new T.Mesh(gGeo, new T.MeshStandardMaterial({ map: groundTex, roughness: 0.96, metalness: 0 }));
  ground.position.y = 0.035;
  ground.receiveShadow = true;
  group.add(ground);
  return group;
}

/* ================= 领地 ================= */
function pondLocal(t, rxW, ryW) {
  if (!WATER_IDS.has(t.id)) return null;
  let x = 0.2 * rxW, z = 0.1 * ryW, rx = 0.46 * rxW, ry = 0.4 * ryW;
  if (t.id === "aviary-lake") { x = 0; z = 0.06 * ryW; rx = 0.6 * rxW; ry = 0.5 * ryW; }
  else if (t.id === "hippo-lagoon") { x = 0.08 * rxW; z = 0.05 * ryW; rx = 0.56 * rxW; ry = 0.46 * ryW; }
  else if (t.id === "pinniped-point") { x = 0.1 * rxW; z = 0.03 * ryW; rx = 0.52 * rxW; ry = 0.42 * ryW; }
  if (INDOOR_IDS.has(t.id)) { x = 0.26 * rxW; z = 0.18 * ryW; rx = 0.38 * rxW; ry = 0.32 * ryW; }
  return { x, z, rx, ry };
}

export function buildTerritories(trees) {
  const root = new T.Group();
  const pads = [];
  const padMeshes = [];
  const animated = [];
  const shade = (hex, k) => new T.Color(hex).multiplyScalar(k).getHex();

  TERRITORIES.forEach((t) => {
    const zone = ZONE_BY_ID.get(t.zone);
    const bm = BIOME[t.biome] || BIOME.savanna;
    const wx = toX(t.x), wz = toZ(t.y);
    const rxW = t.rx * S, ryW = t.ry * S;
    const group = new T.Group();
    group.position.set(wx, 0.03, wz);

    // 奶油色杯垫外圈：让领地像一颗颗糖果摆件
    const coasterGeo = flatBlob(rxW + 0.42, ryW + 0.42, t.seed + 9, 0, 0, 0.06, 16);
    const coaster = new T.Mesh(coasterGeo, new T.MeshStandardMaterial({ color: new T.Color(zone.color).lerp(new T.Color(0xffffff), 0.58), roughness: 0.82 }));
    coaster.position.y = 0.014;
    coaster.receiveShadow = true;
    coaster.userData.territoryId = t.id;
    group.add(coaster);
    padMeshes.push(coaster);

    // 领地垫层（更厚更圆的果冻垫）
    const pts = blobPts(t.x, t.y, t.rx, t.ry, t.seed, 0.085, 18).map(([x, y]) => new T.Vector2((x - t.x) * S, -(y - t.y) * S));
    const geo = new T.ExtrudeGeometry(shapeFromPts(pts), {
      depth: 0.18, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.2, bevelSegments: 3, curveSegments: 10,
    });
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();
    const minY = geo.boundingBox.min.y;
    geo.translate(0, -minY, 0);
    const top = geo.boundingBox.max.y - minY;
    const mat = new T.MeshStandardMaterial({ color: bm.fill, roughness: 0.84, metalness: 0, emissive: new T.Color(zone.color), emissiveIntensity: 0 });
    const mesh = new T.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.userData.territoryId = t.id;
    group.add(mesh);
    padMeshes.push(mesh);

    // 选中光环
    const ring = new T.Mesh(
      new T.TorusGeometry(1, 0.032, 6, 72),
      new T.MeshBasicMaterial({ color: 0xffdf8a, transparent: true, opacity: 0.95, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(wx, 0.42, wz);
    ring.scale.set(rxW + 0.5, ryW + 0.5, 1);
    ring.visible = false;
    ring.renderOrder = 3;
    root.add(ring);

    const by = top - 0.02;
    const pond = pondLocal(t, rxW, ryW);
    const P = [];
    const rnd = mulberry(t.seed * 131 + 5);
    const add = (g, color, x, y, z, rot = [0, 0, 0], scale = [1, 1, 1]) => P.push({ geo: g, color, m: M([x, y, z], rot, scale) });
    const addTree = (type, x, z, s = 0.62, rot = rnd() * 6.28) => P.push({ geo: trees[type] || trees.broad, m: M([x, by, z], [0, rot, 0], [s, s, s]) });
    const rock = (x, z, s, color = 0xb3ab97) => add(new T.DodecahedronGeometry(s, 0), color, x, by + s * 0.42, z, [rnd(), rnd() * 3, rnd()], [1, 0.72, 0.9]);
    const tuft = (x, z, color = 0x9fae62) => add(new T.ConeGeometry(0.1, 0.42, 4), color, x, by + 0.2, z, [0, rnd() * 3, 0]);
    const flowers = (x, z, cols = [0xf2b6c2, 0xf7d98a, 0xcfb3e6]) => {
      for (let i = 0; i < 3; i++) add(new T.SphereGeometry(0.09, 5, 4), cols[i % cols.length], x + (i - 1) * 0.26, by + 0.12, z + (i % 2) * 0.18);
    };

    // 垫层上的深浅色块
    const blotchN = 3;
    for (let i = 0; i < blotchN; i++) {
      const a = rnd() * 6.28, rr = 0.15 + rnd() * 0.3;
      const bx = Math.cos(a) * rxW * rr, bz = Math.sin(a) * ryW * rr;
      add(flatBlob(rxW * (0.22 + rnd() * 0.16), ryW * (0.2 + rnd() * 0.14), t.seed + i * 3, bx, bz, 0.14, 12), i % 2 ? shade(bm.fill, 0.93) : shade(bm.fill, 1.06), 0, top + 0.005, 0);
    }

    // 水体
    if (pond) {
      add(flatBlob(pond.rx + 0.32, pond.ry + 0.3, t.seed + 5, pond.x, pond.z, 0.12, 14), bm.pondRim ?? (t.biome === "ocean" ? 0xdfe8ea : 0xe6d8ba), 0, top + 0.006, 0);
      const wGeo = flatBlob(pond.rx, pond.ry, t.seed + 3, pond.x, pond.z, 0.11, 14);
      const wMat = INDOOR_IDS.has(t.id) || t.biome === "ocean" ? OCEAN_MAT : WATER_MAT;
      const water = new T.Mesh(wGeo, wMat);
      water.position.y = top + 0.028;
      water.receiveShadow = true;
      group.add(water);
    }

    // 室内展馆 / 爬行馆
    if (INDOOR_IDS.has(t.id)) {
      const pw = rxW * 0.82, pd = ryW * 0.56, ph = 1.55;
      const pav = mergeParts(pavilionParts(pw, pd, ph, zone.color));
      const pm = new T.Mesh(pav, VMAT);
      pm.castShadow = true;
      pm.position.set(-rxW * 0.16, by, -ryW * 0.24);
      group.add(pm);
    }

    // 生态装饰
    const biome = t.biome;
    if (t.id === "lion-rock") {
      rock(-rxW * 0.42, -ryW * 0.28, 1.5, 0xa79c86); rock(-rxW * 0.2, -ryW * 0.48, 1.1, 0x998e78); rock(rxW * 0.46, -ryW * 0.34, 1.2, 0xb3a892);
      addTree("acacia", -rxW * 0.6, ryW * 0.1, 0.5);
    } else if (biome === "savanna") {
      addTree("acacia", -rxW * 0.58, -ryW * 0.44, 0.55);
      for (let i = 0; i < 5; i++) tuft((rnd() - 0.5) * rxW * 1.3, (rnd() - 0.5) * ryW * 1.2, 0xb5a35e);
      rock(rxW * 0.5, -ryW * 0.42, 0.6, 0xbbb29b);
      flowers(rxW * 0.3, ryW * 0.6, [0xf6d98a, 0xf2b6c2, 0xfff1c4]);
    } else if (biome === "outback") {
      rock(-rxW * 0.46, -ryW * 0.3, 1.2, 0xc27a4a); rock(rxW * 0.4, -ryW * 0.44, 0.9, 0xb86a3e);
      add(new T.ConeGeometry(0.42, 1.3, 7), 0xb86a44, rxW * 0.56, by + 0.65, ryW * 0.1, [0, 0.5, 0.05]);
      addTree("acacia", -rxW * 0.55, ryW * 0.3, 0.48);
      tuft(rxW * 0.1, -ryW * 0.5, 0xa8a060);
    } else if (biome === "bamboo") {
      addTree("bamboo", -rxW * 0.62, -ryW * 0.32, 0.52);
      addTree("bamboo", -rxW * 0.44, -ryW * 0.56, 0.44);
      addTree("bamboo", rxW * 0.64, -ryW * 0.26, 0.5);
      addTree("bamboo", -rxW * 0.14, -ryW * 0.62, 0.4);
      rock(rxW * 0.44, ryW * 0.56, 0.55, 0xa9a493);
      rock(-rxW * 0.3, ryW * 0.6, 0.45, 0x9d9888);
    } else if (biome === "tiger") {
      rock(-rxW * 0.42, -ryW * 0.36, 1.4, 0x9c9582); rock(-rxW * 0.14, -ryW * 0.5, 1.0, 0x8f8875); rock(rxW * 0.52, -ryW * 0.3, 0.85, 0xa8a08c);
      addTree("broad", -rxW * 0.64, -ryW * 0.1, 0.6);
      addTree("fir", rxW * 0.62, -ryW * 0.06, 0.52);
      addTree("broad", rxW * 0.3, -ryW * 0.56, 0.46);
      flowers(-rxW * 0.1, ryW * 0.56, [0xf7d98a, 0xffffff, 0xf2b6c2]);
    } else if (biome === "polar") {
      addTree("ice", -rxW * 0.58, -ryW * 0.36, 0.5);
      addTree("ice", rxW * 0.56, -ryW * 0.44, 0.42);
      add(new T.SphereGeometry(0.8, 8, 6), 0xf4fafc, -rxW * 0.34, by + 0.05, ryW * 0.5, [0, 0, 0], [0.8, 0.28, 0.7]);
      add(new T.SphereGeometry(0.6, 8, 6), 0xeaf4f8, rxW * 0.5, by + 0.04, ryW * 0.42, [0, 0, 0], [0.8, 0.26, 0.7]);
      if (t.id === "arctic-wolf" || t.id === "arctic-fox") {
        rock(-rxW * 0.4, -ryW * 0.28, 1.3, 0x9aa4a8); rock(-rxW * 0.12, -ryW * 0.46, 0.9, 0x8a9498);
        addTree("pine", -rxW * 0.62, -ryW * 0.04, 0.48);
      }
    } else if (biome === "ocean") {
      addTree("palm", -rxW * 0.6, -ryW * 0.4, 0.48);
      if (pond) {
        const coralCols = [0xe8876a, 0xf2c66d, 0xb999d6, 0xe8a0ad, 0xf08a5a];
        for (let i = 0; i < 4; i++) {
          const a = -0.4 + i * 0.55;
          const cx = pond.x + Math.cos(a) * (pond.rx + 0.28), cz = pond.z + Math.sin(a) * (pond.ry + 0.2);
          add(new T.ConeGeometry(0.11, 0.42, 5), coralCols[i % coralCols.length], cx, by + 0.18, cz, [0.1, i, 0.15]);
          add(new T.SphereGeometry(0.12, 6, 5), coralCols[(i + 2) % coralCols.length], cx + 0.16, by + 0.1, cz + 0.1);
        }
      }
    } else if (biome === "wetland") {
      addTree("willow", -rxW * 0.6, -ryW * 0.4, 0.55);
      if (pond) {
        for (let i = 0; i < 3; i++) addTree("reed", pond.x + pond.rx * Math.cos(i * 2.1 + 0.4) * 0.92, pond.z + pond.ry * Math.sin(i * 2.1 + 0.4) * 0.92, 0.5);
      } else addTree("reed", -rxW * 0.44, ryW * 0.46, 0.5);
      flowers(rxW * 0.2, ryW * 0.56, [0xffffff, 0xf7d98a, 0xf2b6c2]);
    } else if (biome === "bird") {
      addTree("willow", -rxW * 0.68, -ryW * 0.34, 0.46);
      if (t.id === "aviary-lake" && pond) {
        // 湖上木栈桥
        add(new T.BoxGeometry(pond.rx * 2.05, 0.09, 0.36), 0xd9b77f, pond.x, top + 0.22, pond.z - pond.ry * 0.05);
        add(new T.BoxGeometry(pond.rx * 2.05, 0.05, 0.16), 0xf3e2bd, pond.x, top + 0.28, pond.z - pond.ry * 0.05);
        for (let i = -2; i <= 2; i++) add(new T.CylinderGeometry(0.06, 0.07, 0.34, 5), 0xa17b45, pond.x + i * pond.rx * 0.44, top + 0.12, pond.z - pond.ry * 0.05 + 0.16);
        for (let i = 0; i < 4; i++) addTree("reed", pond.x + pond.rx * Math.cos(i * 1.7 + 1) * 0.9, pond.z + pond.ry * Math.sin(i * 1.7 + 1) * 0.9, 0.46);
      } else {
        addTree("reed", -rxW * 0.5, ryW * 0.42, 0.46);
        addTree("broad", rxW * 0.56, -ryW * 0.36, 0.44);
      }
    } else if (t.id === "koala-eucalypt") {
      addTree("broad", -rxW * 0.56, -ryW * 0.3, 0.56); addTree("broad", rxW * 0.54, -ryW * 0.42, 0.5); addTree("broad", rxW * 0.2, -ryW * 0.56, 0.42);
    } else if (t.id === "gibbon-island" || t.id === "langur-island") {
      addTree("broad", -rxW * 0.52, -ryW * 0.34, 0.64); addTree("broad", rxW * 0.5, -ryW * 0.3, 0.6); addTree("palm", rxW * 0.02, -ryW * 0.52, 0.46);
      add(new T.CylinderGeometry(0.06, 0.08, 1.5, 5), 0x8a6a3f, -rxW * 0.22, by + 0.75, -ryW * 0.1);
      add(new T.CylinderGeometry(0.06, 0.08, 1.5, 5), 0x8a6a3f, rxW * 0.22, by + 0.75, -ryW * 0.1);
      add(new T.BoxGeometry(rxW * 0.46, 0.05, 0.05), 0xd9c49a, 0, by + 1.42, -ryW * 0.1);
    } else if (t.id === "reptile-house") {
      rock(rxW * 0.44, ryW * 0.44, 0.6, 0xb8ae96); addTree("broad", rxW * 0.56, -ryW * 0.28, 0.42);
    } else if (t.id === "meerkat-mound") {
      add(new T.SphereGeometry(0.85, 8, 6), 0xd9bd86, -rxW * 0.24, by + 0.06, -ryW * 0.16, [0, 0, 0], [1.1, 0.32, 0.9]);
      addTree("acacia", rxW * 0.52, -ryW * 0.44, 0.42);
      tuft(-rxW * 0.44, ryW * 0.34, 0xb5a35e); tuft(rxW * 0.3, ryW * 0.46, 0xb5a35e);
    } else {
      // forest 及其他
      addTree("broad", -rxW * 0.58, -ryW * 0.4, 0.58);
      addTree("fir", rxW * 0.56, -ryW * 0.46, 0.5);
      rock(rxW * 0.36, ryW * 0.5, 0.5, 0xb3ab97);
      flowers(-rxW * 0.06, ryW * 0.58);
    }

    if (P.length) {
      const detail = new T.Mesh(mergeParts(P), VMAT);
      detail.castShadow = true;
      detail.receiveShadow = true;
      group.add(detail);
    }

    // 动物玩偶
    const spots = [[-0.3, 0.16], [0.14, 0.4], [0.36, -0.2], [-0.12, -0.22], [0.5, 0.22], [-0.46, -0.12], [0.06, 0.02]];
    t.animals.forEach((key, i) => {
      const look = lookFor(key);
      const mesh = new T.Mesh(mergeParts(critterParts(look)), VMAT);
      mesh.castShadow = true;
      const sea = isSeaLook(look);
      let lx, lz, yBase = by + 0.005;
      if (sea && pond) {
        const a = i * 2.3 + 0.7, rr = 0.3 + 0.26 * ((i * 0.37) % 1);
        lx = pond.x + Math.cos(a) * pond.rx * rr;
        lz = pond.z + Math.sin(a) * pond.ry * rr;
        yBase = top + 0.065;
      } else if (sea) {
        const a = i * 2.3 + 0.7;
        lx = Math.cos(a) * rxW * 0.3; lz = Math.sin(a) * ryW * 0.24;
      } else {
        const [sx, sz] = spots[i % spots.length];
        const k = 0.86 + (i % 3) * 0.08;
        lx = sx * rxW * k; lz = sz * ryW * k;
      }
      if (t.biome === "bird" && t.id === "aviary-lake" && sea && pond) yBase = top + 0.065;
      mesh.position.set(lx, yBase, lz);
      const baseRot = 0.5 + i * 1.7;
      mesh.rotation.y = baseRot;
      // Q 版放大一点，让动物在总览里也能被看见
      mesh.scale.setScalar((look.s || 0.9) * 1.22);
      group.add(mesh);
      animated.push({ mesh, baseY: yBase, baseRot, phase: rnd() * 6.28, sea, seed: t.seed + i });
    });

    root.add(group);
    pads.push({
      t, zone, wx, wz, rxW, ryW, top, group, mesh, mat, ring,
      baseColor: new T.Color(bm.fill),
      zoneColor: new T.Color(zone.color),
      scaleTarget: 0.62, // 初始缩放略小
    });
  });

  return { root, pads, padMeshes, animated };
}

/* ================= 中央湖 ================= */
export function buildLake(trees) {
  const group = new T.Group();
  const lake = PARK.lake;
  const rxW = lake.rx * S, rzW = lake.ry * S;
  // 岸线
  const shore = new T.Mesh(flatBlob(rxW * 1.13, rzW * 1.16, lake.seed + 4, 0, 0, 0.075, 20), new T.MeshStandardMaterial({ color: 0xffe8c0, roughness: 0.9 }));
  shore.position.y = 0.045;
  shore.receiveShadow = true;
  group.add(shore);
  // 水面
  const wGeo = flatBlob(rxW, rzW, lake.seed, 0, 0, 0.075, 20);
  const water = new T.Mesh(wGeo, LAKE_MAT);
  water.position.y = 0.095;
  water.receiveShadow = true;
  group.add(water);
  // 波光贴图
  const sc = document.createElement("canvas");
  sc.width = sc.height = 256;
  const sx = sc.getContext("2d");
  sx.clearRect(0, 0, 256, 256);
  sx.strokeStyle = "rgba(255,255,255,0.9)";
  sx.lineCap = "round";
  const rnd = mulberry(19);
  for (let i = 0; i < 22; i++) {
    const x = rnd() * 256, y = rnd() * 256, w = 14 + rnd() * 26;
    sx.lineWidth = 1.4 + rnd() * 1.6;
    sx.globalAlpha = 0.35 + rnd() * 0.45;
    sx.beginPath();
    sx.moveTo(x - w, y);
    sx.quadraticCurveTo(x, y - 4, x + w, y);
    sx.stroke();
  }
  const shimTex = new T.CanvasTexture(sc);
  shimTex.wrapS = shimTex.wrapT = T.RepeatWrapping;
  shimTex.repeat.set(3, 2.2);
  const shim = new T.Mesh(
    wGeo.clone(),
    new T.MeshBasicMaterial({ map: shimTex, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending })
  );
  shim.position.y = 0.115;
  shim.renderOrder = 1;
  group.add(shim);
  const shim2 = new T.Mesh(shim.geometry, shim.material.clone());
  shim2.material.map = shimTex.clone();
  shim2.material.map.needsUpdate = true;
  shim2.material.map.wrapS = shim2.material.map.wrapT = T.RepeatWrapping;
  shim2.material.map.repeat.set(2, 3);
  shim2.material.opacity = 0.3;
  shim2.scale.set(0.86, 1, 0.86);
  shim2.position.y = 0.12;
  shim2.rotation.y = 0.5;
  group.add(shim2);

  // 湖心小岛
  const islX = toX(782), islZ = toZ(584);
  const islGeo = flatBlob(3.5, 2.3, 15, islX, islZ, 0.12, 14);
  const isl = new T.Mesh(islGeo, new T.MeshStandardMaterial({ color: 0x8fe070, roughness: 0.88 }));
  isl.position.y = 0.15;
  isl.receiveShadow = true;
  group.add(isl);
  const ip = [];
  ip.push({ geo: trees.broad, m: M([islX - 0.9, 0.15, islZ - 0.2], [0, 0.4, 0], [0.46, 0.46, 0.46]) });
  ip.push({ geo: trees.broad, m: M([islX + 0.9, 0.15, islZ + 0.3], [0, 2.1, 0], [0.36, 0.36, 0.36]) });
  ip.push({ geo: trees.reed, m: M([islX + 2.2, 0.15, islZ - 0.7], [0, 1, 0], [0.46, 0.46, 0.46]) });
  ip.push({ geo: new T.DodecahedronGeometry(0.42, 0), color: 0xa9a390, m: M([islX - 2.2, 0.42, islZ + 0.5], [0.3, 0.6, 0.2], [1, 0.7, 1]) });
  const islDeco = new T.Mesh(mergeParts(ip), VMAT);
  islDeco.castShadow = true;
  group.add(islDeco);

  // 荷叶
  const lp = [];
  [[892, 574, 0.62], [906, 588, 0.5], [888, 596, 0.42], [740, 642, 0.55], [756, 652, 0.45], [770, 560, 0.48], [918, 634, 0.4]].forEach(([mx, my, r], i) => {
    const lx = toX(mx), lz = toZ(my);
    lp.push({ geo: new T.CylinderGeometry(r, r, 0.05, 12), color: 0x5cc466, m: M([lx, 0.14, lz], [0, i * 0.7, 0]) });
    if (i % 2 === 0) lp.push({ geo: new T.SphereGeometry(0.15, 8, 6), color: 0xff9fc4, m: M([lx + 0.12, 0.27, lz], [0, 0, 0], [1, 0.7, 1]) });
  });
  const lotus = new T.Mesh(mergeParts(lp), VMAT);
  group.add(lotus);

  // 小船
  function makeBoat(sailColor) {
    const parts = [];
    parts.push({ geo: new T.BoxGeometry(1.9, 0.3, 0.62), color: 0xb5432e, m: M([0, 0.16, 0]) });
    parts.push({ geo: new T.BoxGeometry(1.5, 0.12, 0.46), color: 0xf3dfb8, m: M([0, 0.34, 0]) });
    parts.push({ geo: new T.CylinderGeometry(0.035, 0.045, 1.5, 5), color: 0x8a6a3f, m: M([0.1, 1.05, 0]) });
    parts.push({ geo: new T.BoxGeometry(0.05, 0.92, 0.72), color: sailColor, m: M([0.16, 1.12, 0]) });
    parts.push({ geo: new T.BoxGeometry(0.05, 0.3, 0.28), color: 0xf6d98a, m: M([0.16, 1.72, 0]) });
    const g = new T.Group();
    const m = new T.Mesh(mergeParts(parts), VMAT);
    m.castShadow = true;
    g.add(m);
    return g;
  }
  const boat1 = makeBoat(0xfff6e0);
  const boat2 = makeBoat(0xf6d98a);
  group.add(boat1, boat2);

  // 天鹅
  function makeSwan(look) {
    const m = new T.Mesh(mergeParts(critterParts(look)), VMAT);
    m.scale.setScalar(0.62);
    return m;
  }
  const swan1 = makeSwan({ shape: "bird", c: 0xf3f0e6, c2: 0xf0a03a, swim: true, s: 0.8 });
  const swan2 = makeSwan({ shape: "bird", c: 0x303034, c2: 0xd83a3a, swim: true, s: 0.8 });
  group.add(swan1, swan2);

  const anim = (group, a, rx, rz, y, bobPh) => {
    const x = Math.cos(a) * rx, z = Math.sin(a) * rz;
    const dx = -Math.sin(a) * rx, dz = Math.cos(a) * rz;
    group.position.set(x, y, z);
    group.rotation.y = Math.atan2(-dz, dx);
    group.position.y += Math.sin(bobPh) * 0.035;
    group.rotation.z = Math.sin(bobPh * 0.8) * 0.04;
  };

  return {
    group,
    update(dt, time) {
      shimTex.offset.x = (time * 0.012) % 1;
      shimTex.offset.y = (time * 0.007) % 1;
      shim2.material.map.offset.x = (-time * 0.01) % 1;
      shim2.material.map.offset.y = (time * 0.009) % 1;
      anim(boat1, time * 0.11 + 0.5, 11.5, 6.2, 0.1, time * 1.6);
      anim(boat2, -time * 0.09 + 2.6, 8.6, 4.7, 0.1, time * 1.4 + 1);
      anim(swan1, time * 0.07 + 3.6, 6.2, 3.4, 0.14, time * 1.8 + 2);
      anim(swan2, -time * 0.06 + 0.9, 7.4, 4.0, 0.14, time * 1.7);
    },
  };
}

/* ================= 树木布置 ================= */
function distToPoly(x, y, pts, closed) {
  let best = Infinity;
  const n = pts.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n];
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((x - x1) * dx + (y - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t));
    if (d < best) best = d;
  }
  return best;
}

export function buildTrees(trees) {
  const group = new T.Group();
  const rnd = mulberry(404);
  const insidePad = (x, y, pad = 8) => TERRITORIES.some((t) => ((x - t.x) / (t.rx + pad)) ** 2 + ((y - t.y) / (t.ry + pad)) ** 2 < 1);
  const nearTrack = (x, y) => distToPoly(x, y, TRACK_POINTS, true);
  const nearPath = (x, y) => Math.min(...PARK.paths.map((p) => distToPoly(x, y, p, false)));
  const lakeQ = (x, y, pad = 0) => Math.pow((x - PARK.lake.x) / (PARK.lake.rx + pad), 2) + Math.pow((y - PARK.lake.y) / (PARK.lake.ry + pad), 2);
  function place(type, x, y, s, yy = 0.07) {
    const geo = trees[type] || trees.broad;
    const m = new T.Mesh(geo, VMAT);
    m.position.set(toX(x), yy, toZ(y));
    m.rotation.y = rnd() * 6.28;
    m.scale.setScalar(s);
    m.castShadow = true;
    group.add(m);
  }
  // 数据里指定的树（避让领地/湖/轨道）
  const tryExplicit = (x, y, type) => {
    if (insidePad(x, y, 4)) return;
    if (lakeQ(x, y, 16) < 1) return;
    if (nearTrack(x, y) < 22) return;
    for (const st of PARK.stations) if (Math.hypot(x - st.probe[0], y - st.probe[1]) < 42) return;
    if (Math.hypot(x - PARK.gate.x, y - PARK.gate.y) < 46) return;
    place(type, x, y, 0.92 + rnd() * 0.42);
  };
  ZONES.forEach((z) => z.trees.forEach(([x, y, type]) => tryExplicit(x, y, type)));
  TRANSITIONS.forEach(([x, y, type]) => tryExplicit(x, y, type));

  const freeSpot = (x, y) => {
    if (Math.pow((x - 840) / 806, 2) + Math.pow((y - 624) / 592, 2) > 1) return false;
    if (lakeQ(x, y, 26) < 1) return false;
    if (insidePad(x, y, 16)) return false;
    if (nearTrack(x, y) < 34) return false;
    if (nearPath(x, y) < 22) return false;
    if (Math.hypot(x - PARK.plaza.x, y - PARK.plaza.y) < PARK.plaza.r + 34) return false;
    if (PARK.stations.some((st) => Math.hypot(x - st.probe[0], y - st.probe[1]) < 52)) return false;
    if (Math.hypot(x - PARK.gate.x, y - PARK.gate.y) < 62) return false;
    return true;
  };
  const pick = {
    savanna: () => (rnd() < 0.72 ? "acacia" : rnd() < 0.5 ? "broad" : "reed"),
    forest: () => (rnd() < 0.45 ? "broad" : rnd() < 0.72 ? "fir" : rnd() < 0.88 ? "bamboo" : "pine"),
    polar: () => (rnd() < 0.55 ? "pine" : rnd() < 0.85 ? "ice" : "fir"),
    ocean: () => (rnd() < 0.5 ? "palm" : rnd() < 0.8 ? "broad" : "flower"),
    wetlands: () => (rnd() < 0.42 ? "willow" : rnd() < 0.8 ? "reed" : "broad"),
    bird: () => (rnd() < 0.4 ? "willow" : rnd() < 0.72 ? "reed" : rnd() < 0.9 ? "broad" : "flower"),
  };
  ZONES.forEach((z) => {
    const want = z.id === "savanna" ? 14 : z.id === "forest" ? 16 : 12;
    let placed = 0;
    for (let i = 0; i < 420 && placed < want; i++) {
      const [lx, ly, rx, ry] = z.land[Math.floor(rnd() * z.land.length)];
      const a = rnd() * 6.28, rr = Math.sqrt(rnd()) * 0.85;
      const x = lx + Math.cos(a) * rx * rr, y = ly + Math.sin(a) * ry * rr;
      if (!freeSpot(x, y)) continue;
      const type = pick[z.id]();
      place(type, x, y, 0.62 + rnd() * 0.42);
      placed++;
    }
  });
  return group;
}

/* ================= 轨道与小火车 ================= */
function ribbon(curve, halfW, y, color, samples = 720) {
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const p = curve.getPointAt(u % 1);
    const t = curve.getTangentAt(u % 1);
    const l = Math.hypot(t.x, t.z) || 1;
    const nx = -t.z / l, nz = t.x / l;
    pos.push(p.x + nx * halfW, y, p.z + nz * halfW, p.x - nx * halfW, y, p.z - nz * halfW);
    uv.push(u * samples, 0, u * samples, 1);
    if (i < samples) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new T.Mesh(geo, new T.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0 }));
}

export function buildTrack() {
  const group = new T.Group();
  const pts = TRACK_POINTS.map(([x, y]) => new T.Vector3(toX(x), 0.1, toZ(y)));
  const curve = new T.CatmullRomCurve3(pts, true, "centripetal");
  const L = curve.getLength();

  const ballast = ribbon(curve, 1.12, 0.055, 0xf0d2a0);
  ballast.receiveShadow = true;
  const bed = ribbon(curve, 0.84, 0.085, 0xfff2d8);
  bed.receiveShadow = true;
  group.add(ballast, bed);

  // 枕木
  const sleeperCount = Math.floor(L / 0.92);
  const sleepers = new T.InstancedMesh(new T.BoxGeometry(0.26, 0.07, 1.72), new T.MeshStandardMaterial({ color: 0xb58352, roughness: 0.9 }), sleeperCount);
  const dummy = new T.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    const u = (i + 0.5) / sleeperCount;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    dummy.position.set(p.x, 0.135, p.z);
    dummy.rotation.set(0, Math.atan2(-t.z, t.x), 0);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.receiveShadow = true;
  group.add(sleepers);

  // 钢轨
  const railMat = new T.MeshStandardMaterial({ color: 0xd65f3f, roughness: 0.38, metalness: 0.45 });
  [-0.55, 0.55].forEach((off) => {
    const rp = [];
    const N = 420;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const l = Math.hypot(t.x, t.z) || 1;
      rp.push(new T.Vector3(p.x + (-t.z / l) * off, 0.22, p.z + (t.x / l) * off));
    }
    const rc = new T.CatmullRomCurve3(rp, true, "centripetal");
    const rail = new T.Mesh(new T.TubeGeometry(rc, 1100, 0.055, 5, true), railMat);
    rail.castShadow = true;
    group.add(rail);
  });

  // 采样（等弧长）
  const NS = 1800;
  const samples = [];
  for (let i = 0; i <= NS; i++) {
    const u = i / NS;
    const p = curve.getPointAt(u % 1), t = curve.getTangentAt(u % 1);
    samples.push({ d: u * L, x: p.x, z: p.z, tx: t.x, tz: t.z, yaw: Math.atan2(-t.z, t.x) });
  }
  const mod = (d) => ((d % L) + L) % L;
  function sampleAt(d) {
    const dd = mod(d), f = (dd / L) * NS, i = Math.min(NS - 1, Math.floor(f)), a = samples[i], b = samples[i + 1], k = f - i;
    let yaw = a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k;
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw };
  }
  function nearestMap(mx, my) {
    const wx = toX(mx), wz = toZ(my);
    let best = 0, bd = Infinity;
    for (let i = 0; i < NS; i += 2) {
      const s = samples[i];
      const dd = (s.x - wx) ** 2 + (s.z - wz) ** 2;
      if (dd < bd) { bd = dd; best = i; }
    }
    return { d: samples[best].d, gap: Math.sqrt(bd), x: samples[best].x, z: samples[best].z };
  }
  const stations = PARK.stations.map((st) => {
    const near = nearestMap(st.probe[0], st.probe[1]);
    let d = near.d;
    if (st.id === "main") d = near.d > L / 2 ? 0 : near.d;
    return { ...st, d };
  }).sort((a, b) => a.d - b.d);
  // 站台吸附到轨道的世界坐标与地图坐标（给标签/镜头/寻路用）
  stations.forEach((st) => {
    const s = sampleAt(st.d);
    st.tx = s.x;
    st.tz = s.z;
    st.yaw = s.yaw;
    st.mapX = s.x * 10 + 840;
    st.mapY = s.z * 10 + 610;
  });

  // 奶白色木栅栏：给第一人称穿梭提供清晰的运动参照
  const fenceMat = new T.MeshStandardMaterial({ color: 0xfff7e6, roughness: 0.68 });
  const fenceOff = 1.62;
  const fenceCurves = [];
  [-1, 1].forEach((side) => {
    const fp = [];
    const FN = 520;
    for (let i = 0; i < FN; i++) {
      const u = i / FN, p = curve.getPointAt(u), t = curve.getTangentAt(u);
      const l = Math.hypot(t.x, t.z) || 1;
      fp.push(new T.Vector3(p.x + (-t.z / l) * fenceOff * side, 0, p.z + (t.x / l) * fenceOff * side));
    }
    const fcurve = new T.CatmullRomCurve3(fp, true, "centripetal");
    fenceCurves.push(fcurve);
    [0.32, 0.6].forEach((h) => {
      const rail = new T.Mesh(new T.TubeGeometry(fcurve, 900, 0.045, 5, true), fenceMat);
      rail.position.y = h;
      group.add(rail);
    });
  });
  const postEvery = 1.5;
  const postCount = Math.floor(L / postEvery);
  const posts = new T.InstancedMesh(new T.BoxGeometry(0.12, 0.7, 0.12), fenceMat, postCount * 2);
  posts.castShadow = true;
  const stArcs = stations.map((st) => ({ d: st.d, main: st.id === "main" }));
  let pi = 0;
  [-1, 1].forEach((side, si) => {
    const fcurve = fenceCurves[si];
    for (let i = 0; i < postCount; i++) {
      const d = (i / postCount) * L;
      const u = d / L;
      let skip = false;
      for (const st of stArcs) {
        const dd = Math.abs(((d - st.d) / L + 1.5) % 1 - 0.5) * L;
        if (dd < (st.main ? 5.2 : 4.1)) { skip = true; break; }
      }
      const p = fcurve.getPointAt(u);
      dummy.position.set(p.x, skip ? -20 : 0.38, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      posts.setMatrixAt(pi++, dummy.matrix);
    }
  });
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  // 菱形交叉道口：木板 + 十字警示牌
  const crossW = new T.Vector3(toX(676), 0, toZ(769));
  const cross = new T.Group();
  const cp = [];
  const cadd = (geo, color, pos, rot = [0, 0, 0]) => cp.push({ geo, color, m: M(pos, rot) });
  cadd(new T.BoxGeometry(2.9, 0.06, 1.5), 0xf2cf94, [0, 0.175, 0], [0, 0.72, 0]);
  cadd(new T.BoxGeometry(2.9, 0.06, 1.5), 0xf6d7a0, [0, 0.19, 0], [0, -0.62, 0]);
  cadd(new T.CylinderGeometry(0.07, 0.09, 1.7, 8), 0xfff7e6, [1.75, 0.9, 1.75]);
  cadd(new T.BoxGeometry(0.92, 0.16, 0.07), 0xff5a4a, [1.75, 1.62, 1.75], [0, 0.78, 0.62]);
  cadd(new T.BoxGeometry(0.92, 0.16, 0.07), 0xff5a4a, [1.75, 1.62, 1.75], [0, 0.78, -0.62]);
  cadd(new T.SphereGeometry(0.13, 8, 6), 0xffd35a, [1.75, 1.9, 1.75]);
  const crossMesh = new T.Mesh(mergeParts(cp), VMAT);
  crossMesh.castShadow = true;
  cross.add(crossMesh);
  cross.position.copy(crossW);
  group.add(cross);

  const events = TERRITORIES.map((t) => {
    const near = nearestMap(t.x, t.y + t.ry * 0.1);
    return { id: t.id, d: near.d };
  }).sort((a, b) => a.d - b.d);

  return { group, curve, L, sampleAt, nearestMap, stations, events, mod };
}

export function buildTrain(track) {
  const root = new T.Group();
  const mats = {
    red: new T.MeshStandardMaterial({ color: 0xef5a3c, roughness: 0.48 }),
    redDark: new T.MeshStandardMaterial({ color: 0xd3452c, roughness: 0.48 }),
    gold: new T.MeshStandardMaterial({ color: 0xffc84a, roughness: 0.42, metalness: 0.1 }),
    brown: new T.MeshStandardMaterial({ color: 0xa86630, roughness: 0.62 }),
    dark: new T.MeshStandardMaterial({ color: 0x4a4034, roughness: 0.62 }),
    cream: new T.MeshStandardMaterial({ color: 0xfff3d6, roughness: 0.44, emissive: 0x6b5a30, emissiveIntensity: 0.28 }),
    green: new T.MeshStandardMaterial({ color: 0x34a872, roughness: 0.5 }),
    greenDark: new T.MeshStandardMaterial({ color: 0x21845c, roughness: 0.52 }),
    lamp: new T.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd35a, emissiveIntensity: 1.3 }),
  };
  const mk = (parent, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  const wheelGeo = new T.CylinderGeometry(0.4, 0.4, 0.17, 14);
  wheelGeo.rotateX(Math.PI / 2);
  const hubGeo = new T.CylinderGeometry(0.16, 0.16, 0.2, 10);
  hubGeo.rotateX(Math.PI / 2);
  const wheels = [];
  const addWheel = (parent, x, z, r = 0.4) => {
    const w = new T.Mesh(wheelGeo, mats.dark);
    w.scale.setScalar(r / 0.4);
    w.position.set(x, r, z);
    w.castShadow = true;
    parent.add(w);
    const hub = new T.Mesh(hubGeo, mats.gold);
    hub.scale.setScalar(r / 0.4);
    w.add(hub);
    wheels.push(w);
    return w;
  };

  // 车头
  const engine = new T.Group();
  mk(engine, new T.BoxGeometry(3.5, 0.28, 1.1), mats.dark, 0.05, 0.62, 0);
  const boiler = mk(engine, new T.CylinderGeometry(0.58, 0.58, 1.9, 16), mats.red, 0.72, 1.2, 0, 0, 0, Math.PI / 2);
  mk(engine, new T.CylinderGeometry(0.61, 0.61, 0.14, 16), mats.gold, 1.62, 1.2, 0, 0, 0, Math.PI / 2);
  mk(engine, new T.CylinderGeometry(0.6, 0.6, 0.22, 16), mats.dark, 1.74, 1.2, 0, 0, 0, Math.PI / 2);
  mk(engine, new T.BoxGeometry(1.35, 1.55, 1.46), mats.redDark, -0.94, 1.42, 0);
  mk(engine, new T.BoxGeometry(1.56, 0.14, 1.64), mats.brown, -0.94, 2.26, 0);
  [-1, 1].forEach((k) => {
    mk(engine, new T.BoxGeometry(0.52, 0.52, 0.05), mats.cream, -1.04, 1.68, k * 0.73);
    mk(engine, new T.BoxGeometry(0.05, 0.5, 0.46), mats.cream, -0.25, 1.66, k * 0.36);
  });
  mk(engine, new T.CylinderGeometry(0.2, 0.27, 0.86, 10), mats.brown, 1.34, 2.32, 0);
  mk(engine, new T.CylinderGeometry(0.31, 0.31, 0.13, 10), mats.brown, 1.34, 2.78, 0);
  mk(engine, new T.SphereGeometry(0.3, 10, 7), mats.gold, 0.48, 1.9, 0);
  mk(engine, new T.BoxGeometry(0.52, 0.5, 1.12), mats.gold, 1.86, 0.55, 0, 0, 0, -0.6);
  mk(engine, new T.SphereGeometry(0.17, 8, 6), mats.lamp, 1.94, 1.74, 0);
  addWheel(engine, -0.85, 0.72); addWheel(engine, -0.85, -0.72);
  addWheel(engine, 0.42, 0.72, 0.46); addWheel(engine, 0.42, -0.72, 0.46);
  addWheel(engine, 1.3, 0.72); addWheel(engine, 1.3, -0.72);
  root.add(engine);

  function makeCar(bodyMat, roofMat) {
    const car = new T.Group();
    mk(car, new T.BoxGeometry(3.0, 0.22, 1.5), mats.dark, 0, 0.68, 0);
    mk(car, new T.BoxGeometry(3.0, 0.46, 0.1), bodyMat, 0, 0.96, 0.72);
    mk(car, new T.BoxGeometry(3.0, 0.46, 0.1), bodyMat, 0, 0.96, -0.72);
    mk(car, new T.BoxGeometry(0.1, 0.5, 1.5), bodyMat, 1.46, 0.98, 0);
    mk(car, new T.BoxGeometry(0.1, 0.5, 1.5), bodyMat, -1.46, 0.98, 0);
    [[-1.36, -0.68], [1.36, -0.68], [-1.36, 0.68], [1.36, 0.68]].forEach(([x, z]) => mk(car, new T.CylinderGeometry(0.06, 0.07, 1.16, 6), mats.brown, x, 1.56, z));
    mk(car, new T.BoxGeometry(3.3, 0.16, 1.72), roofMat, 0, 2.14, 0);
    mk(car, new T.BoxGeometry(3.38, 0.08, 1.8), mats.cream, 0, 2.04, 0);
    [-0.72, 0.72].forEach((x) => mk(car, new T.BoxGeometry(0.5, 0.34, 1.14), mats.cream, x, 1.02, 0));
    addWheel(car, -0.92, 0.74, 0.36); addWheel(car, -0.92, -0.74, 0.36);
    addWheel(car, 0.92, 0.74, 0.36); addWheel(car, 0.92, -0.74, 0.36);
    root.add(car);
    return car;
  }
  const car1 = makeCar(mats.green, mats.greenDark);
  const car2 = makeCar(mats.gold, mats.brown);

  // 烟雾
  const smokeCv = document.createElement("canvas");
  smokeCv.width = smokeCv.height = 64;
  const sctx = smokeCv.getContext("2d");
  const sg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  sg.addColorStop(0, "rgba(255,252,242,0.95)");
  sg.addColorStop(0.55, "rgba(255,250,238,0.55)");
  sg.addColorStop(1, "rgba(255,248,232,0)");
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const smokeTex = new T.CanvasTexture(smokeCv);
  const smokeRoot = new T.Group();
  root.add(smokeRoot);
  const puffs = [];
  for (let i = 0; i < 9; i++) {
    const sm = new T.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false });
    const sp = new T.Sprite(sm);
    sp.visible = false;
    smokeRoot.add(sp);
    puffs.push({ sp, mat: sm, off: i / 9 });
  }

  // 路牌灯（车头小前灯）
  const pose = { dist: 0, moving: false, elapsed: 0, spin: 0 };
  function place(obj, d) {
    const s = track.sampleAt(d);
    obj.position.set(s.x, 0.18, s.z);
    obj.rotation.y = s.yaw;
    return s;
  }
  function applyPose(dist, moving, elapsed, dt) {
    pose.dist = dist; pose.moving = moving; pose.elapsed = elapsed;
    if (moving) pose.spin += (dt || 0.016) * 6.2;
    const s = place(engine, dist);
    place(car1, dist - 4.5);
    place(car2, dist - 7.9);
    const bob = moving ? Math.sin(elapsed * 0.02) * 0.025 : 0;
    engine.position.y += bob;
    for (const w of wheels) w.rotation.z = -pose.spin;
    // 烟
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw);
    const cx = s.x + cy * 1.34, cz = s.z - sy * 1.34;
    for (const p of puffs) {
      if (!moving) {
        p.sp.visible = false;
        continue;
      }
      const ph = ((elapsed / 1500 + p.off) % 1 + 1) % 1;
      p.sp.visible = true;
      p.sp.position.set(
        cx + Math.sin(ph * 6 + p.off * 12) * 0.32 - (cy * 0.25) * ph,
        2.78 + ph * 2.7,
        cz + Math.cos(ph * 5 + p.off * 9) * 0.32 + (sy * 0.25) * ph
      );
      const sc = 0.5 + ph * 1.25;
      p.sp.scale.set(sc, sc, 1);
      p.mat.opacity = (1 - ph) * 0.5;
    }
  }
  applyPose(0, false, 0, 0);
  root.position.y = 0;
  return { root, engine, car1, car2, applyPose, puffs };
}

/* ================= 站点与入口 ================= */
export function buildStations(track) {
  const group = new T.Group();
  track.stations.forEach((st) => {
    const s = track.sampleAt(st.d);
    const l = Math.hypot(s.x, s.z) || 1;
    const ix = -s.x / l, iz = -s.z / l;
    let lx = -Math.sin(s.yaw), lz = Math.cos(s.yaw); // 垂直于轨道的左/右侧
    if (lx * ix + lz * iz < 0) { lx = -lx; lz = -lz; }
    const isMain = st.id === "main";
    const off = isMain ? 2.65 : 2.42;
    const depth = isMain ? 2.1 : 1.75;
    const len = isMain ? 8.2 : 6.2;
    const z = st.zone ? ZONE_BY_ID.get(st.zone) : null;
    const roofColor = z ? new T.Color(z.color).getHex() : 0xb5432e;
    const mesh = new T.Mesh(mergeParts(stationParts(len, depth, roofColor, isMain)), VMAT);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(s.x + lx * (off + depth * 0.1), 0.06, s.z + lz * (off + depth * 0.1));
    mesh.rotation.y = s.yaw;
    group.add(mesh);
  });
  return group;
}

export function buildGate() {
  const group = new T.Group();
  const P = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => P.push({ geo, color, m: M(pos, rot, scale) });
  [-3.3, 3.3].forEach((x) => {
    add(new T.BoxGeometry(0.86, 4.2, 0.86), 0xfff3dc, [x, 2.1, 0]);
    add(new T.BoxGeometry(1.06, 0.5, 1.06), 0xe0503a, [x, 0.25, 0]);
    add(new T.BoxGeometry(1.0, 0.3, 1.0), 0xe0503a, [x, 4.2, 0]);
    add(new T.SphereGeometry(0.42, 10, 8), 0xffd35a, [x, 4.68, 0]);
  });
  add(new T.BoxGeometry(8.0, 0.8, 0.96), 0xe0503a, [0, 4.1, 0]);
  add(new T.BoxGeometry(9.4, 0.28, 1.8), 0xb23c28, [0, 4.72, 0]);
  add(new T.BoxGeometry(7.6, 0.22, 1.4), 0xf2a03c, [0, 4.96, 0]);
  // 彩灯串：皮克斯式游乐园氛围
  const bulbs = [0xff5a6a, 0xffd35a, 0x4fd2f4, 0x7ce07c, 0xff9fc4];
  for (let i = 0; i <= 11; i++) {
    const bx = -3.1 + (i / 11) * 6.2;
    const by = 4.52 - Math.sin((i / 11) * Math.PI) * 0.34;
    add(new T.SphereGeometry(0.15, 8, 6), bulbs[i % bulbs.length], [bx, by, 0.62]);
    add(new T.SphereGeometry(0.15, 8, 6), bulbs[i % bulbs.length], [bx, by, -0.62]);
  }
  [-5.6, 5.6].forEach((x) => {
    add(new T.BoxGeometry(1.9, 1.9, 1.6), 0xfff3dc, [x, 0.95, 0.2]);
    add(new T.BoxGeometry(2.2, 0.2, 1.9), 0x36a06f, [x, 2.0, 0.2]);
    add(new T.SphereGeometry(0.6, 12, 8), 0x36a06f, [x, 2.1, 0.2], [0, 0, 0], [1.5, 0.55, 1.3]);
    add(new T.BoxGeometry(0.9, 0.7, 0.08), 0x7fd6f2, [x, 1.25, 1.02]);
  });
  // 门前小路两旁矮栏
  for (let i = 0; i < 4; i++) {
    [-2.6, 2.6].forEach((x) => add(new T.CylinderGeometry(0.08, 0.1, 0.9, 6), 0xfff3dc, [x, 0.45, 1.6 + i * 1.5]));
    add(new T.BoxGeometry(5.2, 0.12, 0.12), 0xfff3dc, [0, 0.72, 1.6 + i * 1.5]);
  }
  const mesh = new T.Mesh(mergeParts(P), VMAT);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // 招牌
  const cv = document.createElement("canvas");
  cv.width = 1024; cv.height = 224;
  const c = cv.getContext("2d");
  c.fillStyle = "#fff8e6"; c.fillRect(0, 0, 1024, 224);
  c.strokeStyle = "#b5432e"; c.lineWidth = 14; c.strokeRect(12, 12, 1000, 200);
  c.fillStyle = "#1f4d3a"; c.textAlign = "center";
  c.font = '700 86px "Kaiti SC", "STKaiti", "Songti SC", serif';
  c.fillText("野生动物园", 512, 100);
  c.font = '700 40px "Avenir Next", "PingFang SC", sans-serif';
  c.fillStyle = "#b5432e";
  c.fillText("WILD PALS ZOO", 512, 172);
  const tex = new T.CanvasTexture(cv);
  tex.colorSpace = T.SRGBColorSpace;
  const sign = new T.Mesh(new T.PlaneGeometry(5.6, 1.22), new T.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 4.1, 0.52);
  group.add(sign);
  group.position.set(toX(PARK.gate.x), 0.04, toZ(PARK.gate.y));
  group.rotation.y = 0;
  return group;
}

/* 浮岛边缘绿化带 + 轨道外侧花径：让第一人称穿行时有前景花色与远景树墙 */
export function buildOuterGreen(trees) {
  const group = new T.Group();
  const rnd = mulberry(909);
  const insidePad = (x, y, pad) => TERRITORIES.some((t) => ((x - t.x) / (t.rx + pad)) ** 2 + ((y - t.y) / (t.ry + pad)) ** 2 < 1);
  const lakeQ = (x, y, pad = 0) => Math.pow((x - PARK.lake.x) / (PARK.lake.rx + pad), 2) + Math.pow((y - PARK.lake.y) / (PARK.lake.ry + pad), 2);
  const groundQ = (x, y) => Math.pow((x - 840) / 842, 2) + Math.pow((y - 620) / 624, 2);
  const nearStation = (mx, my, r) => PARK.stations.some((st) => Math.hypot(mx - st.probe[0], my - st.probe[1]) < r);
  const placeTree = (type, mx, my, scale) => {
    const isLow = type === "flower" || type === "reed";
    const m = new T.Mesh(trees[type] || trees.broad, VMAT);
    m.position.set(toX(mx), 0.06, toZ(my));
    m.rotation.y = rnd() * 6.28;
    m.scale.setScalar(scale);
    if (!isLow) m.castShadow = true;
    group.add(m);
  };
  // 1) 岛缘一圈树墙
  const N = 104;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (rnd() - 0.5) * 0.05;
    const k = 0.955 + rnd() * 0.03;
    const mx = 840 + Math.cos(a) * 812 * k;
    const my = 624 + Math.sin(a) * 594 * k;
    if (Math.hypot(mx - PARK.gate.x, my - PARK.gate.y) < 100) continue;
    if (Math.hypot(mx - PARK.plaza.x, my - PARK.plaza.y) < 84) continue;
    if (nearStation(mx, my, 58)) continue;
    if (distToPoly(mx, my, TRACK_POINTS, true) < 24) continue;
    if (insidePad(mx, my, 20)) continue;
    if (lakeQ(mx, my, 26) < 1) continue;
    if (rnd() < 0.08) continue;
    let type;
    if (mx > 1020 && my > 600) type = rnd() < 0.6 ? "acacia" : rnd() < 0.8 ? "flower" : "broad";
    else if (mx > 1000) type = rnd() < 0.48 ? "broad" : rnd() < 0.76 ? "fir" : rnd() < 0.88 ? "flower" : "pine";
    else if (mx < 480 && my < 520) type = rnd() < 0.45 ? "palm" : rnd() < 0.7 ? "flower" : rnd() < 0.88 ? "broad" : "reed";
    else if (mx < 560) type = rnd() < 0.42 ? "willow" : rnd() < 0.65 ? "flower" : rnd() < 0.85 ? "reed" : "broad";
    else type = rnd() < 0.5 ? "broad" : rnd() < 0.74 ? "willow" : "flower";
    const isLow = type === "flower" || type === "reed";
    placeTree(type, mx, my, isLow ? 0.95 + rnd() * 0.45 : 0.74 + rnd() * 0.34);
  }
  // 2) 沿轨道外侧撒一圈花与芦苇，贴着奶白栅栏形成前景
  const curve = new T.CatmullRomCurve3(TRACK_POINTS.map(([x, y]) => new T.Vector3(toX(x), 0, toZ(y))), true, "centripetal");
  const L = curve.getLength();
  const steps = Math.floor(L / 2.6);
  for (let i = 0; i < steps; i++) {
    const u = ((i + rnd() * 0.5) % steps) / steps;
    if (rnd() < 0.32) continue;
    const side = rnd() < 0.5 ? -1 : 1;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const l = Math.hypot(t.x, t.z) || 1;
    const off = 2.4 + rnd() * 0.95;
    const wx = p.x + (-t.z / l) * off * side, wz = p.z + (t.x / l) * off * side;
    const mx = wx * 10 + 840, my = wz * 10 + 610;
    if (groundQ(mx, my) > 0.955) continue;
    if (nearStation(mx, my, 52)) continue;
    if (Math.hypot(mx - PARK.gate.x, my - PARK.gate.y) < 70) continue;
    if (Math.hypot(mx - PARK.plaza.x, my - PARK.plaza.y) < 64) continue;
    if (insidePad(mx, my, 6)) continue;
    if (lakeQ(mx, my, 12) < 1) continue;
    const r = rnd();
    let type;
    if (mx > 1020 && my > 600) type = r < 0.55 ? "flower" : r < 0.8 ? "reed" : "acacia";
    else if (mx > 1000) type = r < 0.55 ? "flower" : r < 0.8 ? "reed" : "broad";
    else if (mx < 560) type = r < 0.5 ? "flower" : r < 0.82 ? "reed" : "willow";
    else if (mx > 560 && mx < 1020 && my < 480) type = r < 0.55 ? "flower" : "reed";
    else type = r < 0.6 ? "flower" : "reed";
    placeTree(type, mx, my, type === "flower" ? 1.05 + rnd() * 0.45 : type === "reed" ? 0.9 + rnd() * 0.4 : 0.66 + rnd() * 0.2);
  }
  return group;
}

/* 蓬松的云朵：环绕浮岛，给第一人称地平线与总览增加天空层次 */
export function buildClouds() {
  const group = new T.Group();
  const rnd = mulberry(1212);
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, emissive: 0xfffaf0, emissiveIntensity: 0.42 });
  const spots = [
    [-78, 17, -48, 6.4], [-42, 22, -76, 7.6], [4, 19, -86, 6.8], [52, 24, -70, 8.2],
    [88, 18, -26, 6.6], [92, 21, 24, 7.2], [-86, 20, 22, 7.0], [-92, 18, -14, 6.2],
    [-62, 11, 82, 5.2], [46, 12, 88, 5.6], [2, 9, 94, 4.8],
  ];
  spots.forEach(([x, y, z, s]) => {
    const p = [];
    const n = 4 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const ox = (i - (n - 1) / 2) * 0.95 + (rnd() - 0.5) * 0.3;
      const r = (0.72 + rnd() * 0.42) * (i === Math.floor(n / 2) ? 1.25 : 0.9);
      p.push({ geo: new T.SphereGeometry(r, 12, 9), color: 0xffffff, m: M([ox, (rnd() - 0.4) * 0.35, (rnd() - 0.5) * 0.5], [0, 0, 0], [1, 0.78, 0.9]) });
    }
    const mesh = new T.Mesh(mergeParts(p), mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(s);
    mesh.rotation.y = rnd() * 6.28;
    group.add(mesh);
  });
  return group;
}

/* 总装静态场景 */
export function buildStaticWorld(islandGroup, lake, treesGroup, track, stations, gate) {
  const g = new T.Group();
  g.add(islandGroup, lake.group, treesGroup, track.group, stations, gate);
  return g;
}