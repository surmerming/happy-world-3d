// @ts-nocheck
/* 3D 动物园：低多边形树木 / 动物玩偶 / 小屋等合并几何体 */
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* 圆润玩具感材质：平滑着色 + 低粗糙度，配合高饱和顶点色 */
export const VMAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0 });

export const M = (pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) =>
  new T.Matrix4().compose(
    new T.Vector3(pos[0], pos[1], pos[2]),
    new T.Quaternion().setFromEuler(new T.Euler(rot[0], rot[1], rot[2])),
    new T.Vector3(scale[0], scale[1], scale[2])
  );

function tinted(geo, color, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  if (!g.attributes.color) {
    const c = new T.Color(color ?? 0xffffff);
    // 统一提一点饱和度和明度，让整体更接近皮克斯式的鲜亮玩具色
    c.offsetHSL(0, 0.12, 0.025);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new T.BufferAttribute(arr, 3));
  }
  if (g.attributes.uv) g.deleteAttribute("uv");
  return g;
}

/** 把若干带颜色的基础体合并成一个几何体（顶点色） */
export function mergeParts(parts) {
  const geos = parts.map((p) => tinted(p.geo, p.color, p.m));
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

const box = (w, h, d) => new T.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, seg = 7) => new T.CylinderGeometry(rt, rb, h, seg);
const sph = (r, w = 9, h = 7) => new T.SphereGeometry(r, w, h);
const ico = (r, d = 1) => new T.IcosahedronGeometry(r, d);
const cone = (r, h, seg = 8) => new T.ConeGeometry(r, h, seg);

/* ================= 树木原型（底部在 y=0） ================= */
function treeAcacia() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(cyl(0.15, 0.27, 2.7, 7), 0xa9763f, [0, 1.35, 0]);
  add(cyl(0.08, 0.13, 1.5, 6), 0xa9763f, [0.5, 2.8, 0.1], [0, 0, -0.65]);
  add(cyl(0.08, 0.13, 1.4, 6), 0xa9763f, [-0.45, 2.85, -0.15], [0, 0, 0.6]);
  add(ico(1.55, 2), 0xb4d24c, [0, 3.55, 0], [0, 0.3, 0], [1.45, 0.44, 1.3]);
  add(ico(1.2, 2), 0xc8e45e, [0.95, 3.45, 0.35], [0, 0.8, 0], [1.2, 0.4, 1.1]);
  add(ico(1.1, 2), 0xbedc54, [-0.85, 3.5, -0.25], [0, 0.5, 0], [1.2, 0.42, 1.1]);
  return mergeParts(p);
}

function treeBroad() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(cyl(0.2, 0.34, 2.1, 8), 0xa9763f, [0, 1.05, 0]);
  add(ico(1.6, 2), 0x55b95a, [0, 3.15, 0], [0, 0.2, 0], [1.12, 0.95, 1.05]);
  add(ico(1.22, 2), 0x6acc68, [0.95, 2.8, 0.4], [0, 0.5, 0], [1, 0.95, 1]);
  add(ico(1.15, 2), 0x60c460, [-0.85, 2.9, -0.3], [0, 0.2, 0], [1, 0.92, 1]);
  add(ico(1.02, 2), 0x84d97c, [0.1, 4.05, 0.1], [0, 0.7, 0], [1, 0.9, 1]);
  return mergeParts(p);
}

function treeFir() {
  const p = [];
  const add = (geo, color, pos) => p.push({ geo, color, m: M(pos) });
  add(cyl(0.14, 0.26, 1.2, 7), 0x9a6a3a, [0, 0.6, 0]);
  add(cone(1.55, 2.0, 12), 0x2f9a61, [0, 1.95, 0]);
  add(cone(1.25, 1.8, 12), 0x38aa6c, [0, 2.95, 0]);
  add(cone(0.95, 1.6, 12), 0x44b97a, [0, 3.9, 0]);
  add(cone(0.62, 1.35, 12), 0x55c88a, [0, 4.78, 0]);
  return mergeParts(p);
}

function treePine() {
  const p = [];
  const add = (geo, color, pos) => p.push({ geo, color, m: M(pos) });
  add(cyl(0.14, 0.24, 1.1, 6), 0x6b4f2e, [0, 0.55, 0]);
  add(cone(1.45, 1.85), 0x5f8d7d, [0, 1.85, 0]);
  add(cone(1.15, 1.65), 0x6d9a89, [0, 2.85, 0]);
  add(cone(0.85, 1.45), 0x7ba697, [0, 3.78, 0]);
  add(cone(0.52, 0.9), 0xeaf6fa, [0, 4.45, 0]);
  add(cone(0.62, 0.5), 0xe3f2f8, [0, 2.68, 0]);
  return mergeParts(p);
}

function treeBamboo() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  const stems = [
    [0, 0, 4.7, 0.085], [0.5, 0.25, 4.1, 0.07], [-0.48, 0.3, 4.3, 0.075],
    [0.25, -0.5, 4.5, 0.07], [-0.32, -0.42, 3.7, 0.065], [0.7, -0.2, 3.5, 0.06],
  ];
  stems.forEach(([x, z, h, r], i) => {
    const lean = (x * 0.12);
    add(cyl(r * 0.8, r, h, 6), i % 2 ? 0x6da24a : 0x7bad50, [x, h / 2, z], [z * 0.08, 0, -lean]);
    add(ico(0.62, 0), i % 2 ? 0x8fbe5f : 0x7cb052, [x * 1.35, h * 0.86, z * 1.35], [0.2, i, 0.1], [1.25, 0.6, 1.2]);
    add(ico(0.5, 0), 0x95c466, [x * 1.6, h * 0.68, z * 1.2], [0.4, i * 2, 0.2], [1.2, 0.55, 1.15]);
  });
  return mergeParts(p);
}

function treePalm() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(cyl(0.17, 0.24, 1.9, 6), 0x9a7442, [0, 0.95, 0], [0, 0, 0.08]);
  add(cyl(0.13, 0.18, 1.8, 6), 0x8f6a3a, [0.18, 2.7, 0], [0, 0, 0.16]);
  const top = [0.42, 3.55, 0];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    const droop = i % 2 ? -0.62 : -0.4;
    add(box(2.4, 0.07, 0.52), i % 2 ? 0x54b96c : 0x62c97a, [top[0] + Math.cos(a) * 1.02, top[1] - 0.18, top[2] + Math.sin(a) * 1.02], [0, -a, droop]);
    add(box(1.5, 0.05, 0.34), 0x76d888, [top[0] + Math.cos(a + 0.4) * 0.8, top[1] + 0.08, top[2] + Math.sin(a + 0.4) * 0.8], [0, -(a + 0.4), -0.24]);
  }
  add(sph(0.3, 7, 5), 0x8a6a3f, [top[0], top[1] + 0.05, top[2]]);
  return mergeParts(p);
}

function treeWillow() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(cyl(0.2, 0.32, 2.3, 8), 0xa9763f, [0, 1.15, 0]);
  add(ico(1.45, 2), 0x8ad06e, [0, 3.35, 0], [0, 0.2, 0], [1.15, 0.85, 1.1]);
  add(ico(1.1, 2), 0xa2df84, [0.8, 3.0, 0.3], [0, 0.5, 0], [1, 0.85, 1]);
  add(ico(1.05, 2), 0x97d87a, [-0.75, 3.05, -0.35], [0, 0.2, 0], [1, 0.85, 1]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    add(cone(0.13, 1.55, 6), i % 2 ? 0xa2df84 : 0x8ad06e, [Math.cos(a) * 1.25, 2.35, Math.sin(a) * 1.25], [Math.PI, 0, 0]);
  }
  return mergeParts(p);
}

function treeReed() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0]) => p.push({ geo, color, m: M(pos, rot) });
  const stems = [[0, 0, 1.7], [0.25, 0.12, 1.4], [-0.22, 0.15, 1.55], [0.12, -0.24, 1.3], [-0.28, -0.18, 1.45], [0.36, -0.1, 1.2]];
  stems.forEach(([x, z, h], i) => {
    add(cyl(0.025, 0.045, h, 5), i % 2 ? 0x6f9a5f : 0x82ab6d, [x, h / 2, z], [z * 0.2, 0, -x * 0.25]);
    if (i < 4) add(new T.CapsuleGeometry(0.07, 0.28, 3, 6), 0x8a6a3f, [x * 1.4, h * 0.95, z * 1.4], [z, 0, -x * 0.5]);
  });
  return mergeParts(p);
}

function treeIce() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0]) => p.push({ geo, color, m: M(pos, rot) });
  add(cone(0.75, 2.0, 5), 0xdff1f7, [0, 1.0, 0], [0.05, 0.3, 0.05]);
  add(cone(0.52, 1.45, 5), 0xbfe0ee, [0.68, 0.72, 0.3], [0.1, 0.8, -0.16]);
  add(cone(0.42, 1.15, 5), 0xf2fbff, [-0.6, 0.57, -0.2], [-0.08, 0.2, 0.18]);
  return mergeParts(p);
}

function treeFlower() {
  const p = [];
  const cols = [0xff8fa8, 0xffcf5e, 0xb98cff, 0xff8a63, 0xfff08a, 0xff9bc4];
  cols.forEach((c, i) => {
    const x = -0.6 + i * 0.24, z = (i % 2 ? 0.18 : -0.14), h = 0.42 + (i % 3) * 0.12;
    p.push({ geo: cyl(0.02, 0.03, h, 5), color: 0x58b562, m: M([x, h / 2, z]) });
    p.push({ geo: sph(0.14, 6, 5), color: c, m: M([x, h + 0.06, z]) });
    p.push({ geo: sph(0.06, 5, 4), color: 0xfff6d8, m: M([x, h + 0.14, z]) });
  });
  return mergeParts(p);
}

function treeWood() {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0]) => p.push({ geo, color, m: M(pos, rot) });
  add(cyl(0.22, 0.22, 1.9, 7), 0xb08a55, [0, 0.22, -0.2], [0, 0, Math.PI / 2]);
  add(cyl(0.19, 0.19, 1.7, 7), 0x9a7442, [0.1, 0.22, 0.28], [0, 0.1, Math.PI / 2]);
  add(cyl(0.2, 0.2, 1.75, 7), 0xc09a63, [0.02, 0.6, 0.02], [0, 0.04, Math.PI / 2]);
  return mergeParts(p);
}

export function buildTreeGeos() {
  return {
    acacia: treeAcacia(), broad: treeBroad(), fir: treeFir(), pine: treePine(), bamboo: treeBamboo(),
    palm: treePalm(), willow: treeWillow(), reed: treeReed(), ice: treeIce(), flower: treeFlower(), wood: treeWood(),
  };
}

/* ================= 小动物玩偶 ================= */
const SEA_SHAPES = new Set(["sea", "octo", "jelly", "crab", "turtle", "ray", "eel", "seal"]);
export const isSeaLook = (look) => SEA_SHAPES.has(look.shape);

export function lookFor(key) {
  const K = key;
  /* --- 特殊明星 --- */
  if (K === "giant-panda") return { shape: "panda", c: 0xf2eee0, c2: 0x282828, s: 1.02 };
  if (K.includes("tiger")) return { shape: "quad", c: K === "white-tiger" ? 0xeee9dc : 0xd8893c, c2: 0xf6efe0, stripes: K === "white-tiger" ? 0x9a8f7a : 0x3a2a1a, s: 1.05, big: true };
  if (K === "african-lion") return { shape: "quad", c: 0xc9974b, c2: 0xe7c78b, mane: 0x9a6a2e, s: 1.05, big: true };
  if (K === "giraffe") return { shape: "quad", c: 0xe2b45a, c2: 0xf3dfae, longNeck: true, s: 1.15 };
  if (K === "zebra") return { shape: "quad", c: 0xf0ede4, c2: 0x2b2b2b, stripes: 0x2b2b2b, s: 1.0 };
  if (K === "white-rhino") return { shape: "quad", c: 0xa9a59a, c2: 0xc4c0b4, horn: true, s: 1.2, big: true };
  if (K === "hippopotamus") return { shape: "quad", c: 0x9a8a94, c2: 0xc2b3ba, s: 1.2, big: true, stubby: true };
  if (K === "asian-elephant") return { shape: "quad", c: 0x9d9a92, c2: 0xbcb9b0, trunk: true, s: 1.25, big: true };
  if (K === "oryx") return { shape: "quad", c: 0xefe7d6, c2: 0xffffff, horn: true, s: 0.95 };
  if (K === "llama") return { shape: "quad", c: 0xd9bf9a, c2: 0xffffff, longNeck: true, s: 0.95 };
  if (K === "red-kangaroo") return { shape: "quad", c: 0xb8653a, c2: 0xe0a37e, s: 0.9, longTail: true };
  if (K === "emu") return { shape: "bird", c: 0x7a5b3f, c2: 0x9a7a58, longNeck: true, s: 1.1 };
  if (K === "rhea") return { shape: "bird", c: 0x8a8278, c2: 0xb0a89c, longNeck: true, s: 1.0 };
  if (K === "ostrich") return { shape: "bird", c: 0x3b3530, c2: 0xe8e2d4, longNeck: true, s: 1.15 };
  if (K === "koala") return { shape: "quad", c: 0x9aa0a4, c2: 0xd8dbdc, roundEars: true, s: 0.85 };
  if (K === "brown-bear") return { shape: "quad", c: 0x7a5636, c2: 0xa67c54, s: 1.1, big: true };
  if (K === "polar-bear") return { shape: "quad", c: 0xf0ecdd, c2: 0xffffff, s: 1.15, big: true };
  if (K === "arctic-wolf") return { shape: "quad", c: 0xe9e6da, c2: 0xffffff, ears: "pointy", s: 0.95 };
  if (K === "arctic-fox") return { shape: "quad", c: 0xe9e6da, c2: 0xffffff, ears: "pointy", s: 0.72, longTail: true };
  if (K === "meerkat") return { shape: "quad", c: 0xc9a36a, c2: 0xe8d3ae, s: 0.55, upright: true };
  if (K === "capybara") return { shape: "quad", c: 0x9c6f42, c2: 0xc09468, s: 0.9, stubby: true };
  if (K === "giant-anteater") return { shape: "quad", c: 0x6e6258, c2: 0xd9c9a8, s: 0.95, snout: true, bushyTail: true };
  if (K === "golden-takin") return { shape: "quad", c: 0xc9a24a, c2: 0xe8d193, s: 1.0, horn: true };
  if (K === "african-spurred-tortoise" || K === "aldabra-giant-tortoise") return { shape: "turtle", c: 0x8a7a4a, c2: 0xc9b878, s: 0.62 };
  if (K === "komodo-dragon") return { shape: "lizard", c: 0x8a8a6a, c2: 0xb8b48f, s: 1.0 };
  if (K === "giant-salamander") return { shape: "lizard", c: 0x5a5448, c2: 0x8a8272, s: 0.82 };
  /* --- 鸟类 --- */
  if (K.includes("penguin")) {
    const sz = K === "emperor-penguin" ? 1.0 : K === "adelie-penguin" ? 0.78 : 0.88;
    return { shape: "penguin", c: 0x2b303a, c2: 0xf2efe6, beak: 0xf0a03a, s: sz };
  }
  if (K === "black-swan") return { shape: "bird", c: 0x2f2f33, c2: 0xd83a3a, swim: true, s: 0.82 };
  if (K === "black-necked-swan") return { shape: "bird", c: 0xf1efe6, c2: 0x2b2b2b, swim: true, s: 0.82 };
  if (K === "great-white-pelican") return { shape: "bird", c: 0xf2eee0, c2: 0xf0b04a, bigBeak: true, swim: true, s: 0.9 };
  if (K === "hornbill") return { shape: "bird", c: 0x2b2b2b, c2: 0xf2b63a, bigBeak: true, s: 0.74 };
  if (K === "toucan") return { shape: "bird", c: 0x262626, c2: 0xf08a2a, bigBeak: true, s: 0.74 };
  if (K === "sun-conure") return { shape: "bird", c: 0xf2a83a, c2: 0x3f8a4a, s: 0.66 };
  if (K === "lorikeet") return { shape: "bird", c: 0x3f9a4a, c2: 0xe85a3a, s: 0.65 };
  /* --- 灵长类 --- */
  if (K === "golden-snub-nosed-monkey") return { shape: "quad", c: 0xd9a441, c2: 0xf1d9a4, s: 0.8, longTail: true };
  if (K === "francois-langur") return { shape: "quad", c: 0x2f2f2f, c2: 0x4a4a4a, s: 0.8, longTail: true };
  if (K === "proboscis-monkey") return { shape: "quad", c: 0xb86f3a, c2: 0xd9a070, s: 0.85, longTail: true };
  if (K === "chimpanzee") return { shape: "quad", c: 0x4a392c, c2: 0x8a6a4f, s: 0.9 };
  if (K === "mandrill") return { shape: "quad", c: 0x8a7f6a, c2: 0x5a6aa0, s: 0.9 };
  if (K === "marmoset") return { shape: "quad", c: 0xd8b98a, c2: 0xf0dcc0, s: 0.55, longTail: true };
  if (K === "gibbon" || K === "siamang") return { shape: "quad", c: 0x2f2d2a, c2: 0x4d4a45, s: 0.85 };
  /* --- 水生 / 海洋 --- */
  if (K === "whale-shark") return { shape: "sea", c: 0x3f6d94, c2: 0xd9e6ee, s: 1.5, fin: true };
  if (K === "beluga-whale") return { shape: "sea", c: 0xeef2f2, c2: 0xffffff, s: 1.05, fin: false };
  if (K.includes("dolphin")) return { shape: "sea", c: 0x7f95a8, c2: 0xdfe7ec, s: 1.0, fin: true };
  if (K.includes("manatee")) return { shape: "seal", c: 0x8a8f92, c2: 0xb0b5b8, s: 1.0 };
  if (K.includes("sea-lion")) return { shape: "seal", c: 0x8a7a5f, c2: 0xb8a88a, s: 0.92, flipper: true };
  if (K.includes("fur-seal")) return { shape: "seal", c: 0x5f4c3a, c2: 0x8a7258, s: 0.88, flipper: true };
  if (K === "spotted-seal") return { shape: "seal", c: 0x9aa0a0, c2: 0xc8cccc, s: 0.82, flipper: true };
  if (K === "walrus") return { shape: "seal", c: 0xa98a63, c2: 0xd0b488, s: 1.05, tusks: true };
  if (K === "green-sea-turtle") return { shape: "turtle", c: 0x5f8f4a, c2: 0x9ab86a, s: 0.9 };
  if (K === "reef-manta-ray" || K === "ray") return { shape: "ray", c: 0x3f5f7a, c2: 0xe6eef2, s: K === "ray" ? 0.92 : 1.05 };
  if (K === "spotted-garden-eel") return { shape: "eel", c: 0xd9c79a, c2: 0x8a6a3a, s: 0.8 };
  if (K === "alligator-gar" || K === "arapaima" || K === "chinese-sturgeon") {
    const col = K === "arapaima" ? 0x8a5a3f : K === "alligator-gar" ? 0x6b7a5a : 0x7a8a8a;
    return { shape: "sea", c: col, c2: 0xe0d6b8, s: 0.95, fin: false };
  }
  if (K === "scalloped-hammerhead") return { shape: "sea", c: 0x8a97a0, c2: 0xe6ecef, s: 1.05, fin: true, hammer: true };
  if (K === "japanese-spider-crab") return { shape: "crab", c: 0xc4552e, c2: 0xf0a070, s: 0.9 };
  if (K === "horned-sea-star") return { shape: "star", c: 0xe8743a, c2: 0xf6b46a, s: 0.72 };
  if (K === "sea-urchin") return { shape: "urchin", c: 0x4a3a6a, c2: 0x6a5a8a, s: 0.72 };
  if (K === "moon-jelly") return { shape: "jelly", c: 0xd9eaf2, c2: 0xbfe0ee, s: 0.86 };
  if (K === "giant-pacific-octopus") return { shape: "octo", c: 0xb5554a, c2: 0xd98a7a, s: 0.95 };
  if (K === "anaconda") return { shape: "snake", c: 0x5f7a4a, c2: 0x8a9a5a, s: 0.9 };
  if (K === "corn-snake") return { shape: "snake", c: 0xe0a070, c2: 0xf2c9a0, s: 0.7 };
  if (K === "rainbow-boa") return { shape: "snake", c: 0xc97a5a, c2: 0xe8b07a, s: 0.85 };
  if (K === "albino-python") return { shape: "snake", c: 0xf2e3b0, c2: 0xfff6d6, s: 0.9 };
  return { shape: "quad", c: 0xb89a6a, c2: 0xe2d2ae, s: 0.85 };
}

export function critterParts(L) {
  const P = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => P.push({ geo, color, m: M(pos, rot, scale) });
  const c = L.c, c2 = L.c2 ?? 0xf2ead8;
  // 大眼睛：白眼球 + 黑瞳孔，Q 版动物的灵魂
  const eye = (x, y, z, s = 1) => {
    add(sph(0.085 * s, 7, 6), 0xffffff, [x, y, z]);
    add(sph(0.05 * s, 6, 5), 0x1c1c1c, [x + 0.045 * s, y + 0.005, z * 0.96]);
    add(sph(0.02 * s, 5, 4), 0xffffff, [x + 0.07 * s, y + 0.03, z * 0.98]);
  };

  if (L.shape === "panda") {
    add(sph(0.46), c, [0, 0.66, 0], [0, 0, 0], [1.3, 1.0, 1.02]);
    add(sph(0.3), 0x282828, [0.42, 0.66, 0], [0, 0, 0], [0.72, 1.03, 1.05]);
    [[-0.36, -0.3], [-0.36, 0.3], [0.36, -0.3], [0.36, 0.3]].forEach(([x, z]) => add(cyl(0.1, 0.11, 0.42, 6), 0x282828, [x, 0.21, z]));
    add(sph(0.36), c, [0.62, 1.0, 0], [0, 0, 0], [1, 0.94, 0.96]);
    [-1, 1].forEach((k) => {
      add(sph(0.125), 0x282828, [0.5, 1.3, k * 0.25], [0, 0, 0], [0.7, 1, 1]);
      add(sph(0.085), 0x282828, [0.9, 1.02, k * 0.14], [0, 0, 0], [0.6, 1, 0.9]);
    });
    add(sph(0.06), 0x1f1f1f, [0.97, 0.93, 0]);
    return P;
  }

  if (L.shape === "quad") {
    const s = L.big ? 1.12 : 1;
    const lh = L.stubby ? 0.32 : 0.46;
    const legX = 0.34 * s, legZ = 0.2 * s;
    [[-legX, -legZ], [legX, -legZ], [-legX, legZ], [legX, legZ]].forEach(([x, z]) =>
      add(cyl(0.085 * s, 0.075 * s, lh, 6), L.stripes === 0x2b2b2b ? c2 : c, [x, lh / 2, z])
    );
    add(sph(0.44 * s), c, [0, lh + 0.26 * s, 0], [0, 0, 0], [1.35, 0.92, 0.9]);
    add(sph(0.3 * s), c2, [0.08, lh + 0.18 * s, 0], [0, 0, 0], [1.15, 0.7, 0.84]);
    if (L.longNeck) {
      add(cyl(0.11 * s, 0.16 * s, 0.78 * s, 7), c, [0.44 * s, lh + 0.86 * s, 0], [0, 0, -0.32]);
      add(sph(0.2 * s), c, [0.68 * s, lh + 1.2 * s, 0], [0, 0, 0], [1.25, 0.9, 0.85]);
    } else if (L.upright) {
      add(sph(0.26 * s), c, [0.05, lh + 0.62 * s, 0], [0, 0, 0], [0.9, 1.25, 0.9]);
      add(sph(0.18 * s), c, [0.14 * s, lh + 0.98 * s, 0]);
    } else {
      add(sph(0.25 * s), c, [0.48 * s, lh + 0.46 * s, 0], [0, 0, 0], [1.1, 0.95, 0.9]);
      add(sph(0.14 * s), c2, [0.68 * s, lh + 0.4 * s, 0], [0, 0, 0], [0.9, 0.8, 0.85]);
    }
    const hy = L.longNeck ? lh + 1.32 * s : L.upright ? lh + 1.12 * s : lh + 0.62 * s;
    const hx = L.longNeck ? 0.66 * s : L.upright ? 0.14 * s : 0.46 * s;
    const er = L.roundEars ? 0.13 * s : 0.085 * s;
    [-1, 1].forEach((k) =>
      add(sph(er, 6, 5), c, [hx - 0.04 * s, hy, k * (L.roundEars ? 0.2 * s : 0.15 * s)], [0, 0, 0], L.ears === "pointy" ? [0.8, 1.5, 0.8] : [1, 1, 1])
    );
    if (L.mane) add(sph(0.37 * s), L.mane, [0.34 * s, lh + 0.52 * s, 0], [0, 0, 0], [0.82, 1.0, 1.06]);
    if (L.horn) add(cone(0.05 * s, 0.3 * s, 5), 0xe8dcc0, [0.68 * s, lh + 0.68 * s, 0], [0, 0, -0.3]);
    if (L.trunk) add(cyl(0.07 * s, 0.09 * s, 0.58 * s, 6), c, [0.74 * s, lh + 0.22 * s, 0], [0, 0, -0.25]);
    if (L.snout) add(cyl(0.05 * s, 0.1 * s, 0.5 * s, 6), c2, [0.84 * s, lh + 0.34 * s, 0], [0, 0, -1.2]);
    if (L.bushyTail) add(sph(0.22 * s), c, [-0.56 * s, lh + 0.36 * s, 0], [0, 0, 0.6], [1.6, 0.8, 0.85]);
    else add(sph(0.09 * s), c, [-0.56 * s, lh + 0.44 * s, 0], [0, 0, 0.6], [1.5, 0.8, 0.8]);
    if (L.longTail) add(cyl(0.035 * s, 0.05 * s, 0.72 * s, 5), c, [-0.78 * s, lh + 0.56 * s, 0], [0, 0, 0.95]);
    if (L.stripes) for (let i = 0; i < 4; i++) add(box(0.07 * s, 0.5 * s, 0.86 * s), L.stripes, [-0.24 * s + i * 0.16 * s, lh + 0.28 * s, 0]);
    const ex = L.longNeck ? 0.76 * s : L.upright ? 0.24 * s : 0.6 * s;
    const ey = L.longNeck ? lh + 1.24 * s : L.upright ? lh + 1.02 * s : lh + 0.5 * s;
    eye(ex, ey, 0.12 * s, s * 0.9);
    eye(ex, ey, -0.12 * s, s * 0.9);
    return P;
  }

  if (L.shape === "bird") {
    if (L.swim) {
      add(sph(0.4), c, [0, 0.34, 0], [0, 0, 0], [1.35, 0.7, 0.9]);
      add(sph(0.22), c, [0.48, 0.62, 0], [0, 0, 0], [0.85, 1.25, 0.8]);
      add(sph(0.17), c, [0.56, 0.92, 0]);
      add(cone(L.bigBeak ? 0.11 : 0.06, L.bigBeak ? 0.5 : 0.26, 6), L.c2, [0.8, 0.88, 0], [0, 0, -1.45]);
      [-1, 1].forEach((k) => add(sph(0.22), c, [-0.1, 0.42, k * 0.3], [0, 0, 0], [1.2, 0.4, 0.8]));
      add(cone(0.16, 0.5, 5), c, [-0.62, 0.46, 0], [0, 0, 1.2]);
      eye(0.66, 0.96, 0.1, 0.75);
      eye(0.66, 0.96, -0.1, 0.75);
      return P;
    }
    const legH = L.longNeck ? 0.7 : 0.34;
    [-1, 1].forEach((k) => add(cyl(0.035, 0.04, legH, 5), 0xd9a23a, [0.02, legH / 2, k * 0.13]));
    const by = legH + 0.34;
    add(sph(0.38), c, [0, by, 0], [0, 0, 0], [1.3, 0.95, 0.95]);
    add(sph(0.25), c2, [0.16, by - 0.04, 0], [0, 0, 0], [0.9, 0.85, 0.8]);
    [-1, 1].forEach((k) => add(sph(0.26), c, [-0.08, by + 0.04, k * 0.32], [0, 0, 0], [1.05, 0.72, 0.45]));
    add(cone(0.13, 0.45, 5), c, [-0.56, by + 0.08, 0], [0, 0, 1.2]);
    if (L.longNeck) {
      add(cyl(0.07, 0.1, 0.8), c, [0.36, by + 0.6, 0], [0, 0, -0.28]);
      add(sph(0.17), c, [0.56, by + 1.02, 0], [0, 0, 0], [1.15, 0.9, 0.9]);
      add(cone(0.06, 0.24, 5), 0xe8a03a, [0.79, by + 0.98, 0], [0, 0, -1.5]);
      eye(0.67, by + 1.07, 0.1, 0.8);
      eye(0.67, by + 1.07, -0.1, 0.8);
    } else {
      add(sph(0.23), c, [0.38, by + 0.3, 0]);
      add(cone(L.bigBeak ? 0.11 : 0.06, L.bigBeak ? 0.46 : 0.22, 6), L.c2, [L.bigBeak ? 0.72 : 0.65, by + 0.28, 0], [0, 0, -1.5]);
      eye(0.52, by + 0.38, 0.13, 0.85);
      eye(0.52, by + 0.38, -0.13, 0.85);
    }
    return P;
  }

  if (L.shape === "penguin") {
    add(sph(0.3), c, [0, 0.62, 0], [0, 0, 0], [0.9, 1.5, 0.86]);
    add(sph(0.24), c2, [0.14, 0.58, 0], [0, 0, 0], [0.72, 1.34, 0.7]);
    add(sph(0.2), c, [0.04, 1.14, 0]);
    add(cone(0.07, 0.26, 6), L.beak, [0.3, 1.12, 0], [0, 0, -1.5]);
    [-1, 1].forEach((k) => {
      add(sph(0.22), c, [-0.02, 0.66, k * 0.3], [0, 0, 0], [0.55, 1.15, 0.35]);
      add(sph(0.08), 0xf0a03a, [0.12, 0.05, k * 0.15]);
      add(sph(0.03), 0x151515, [0.19, 1.18, k * 0.09]);
    });
    return P;
  }

  if (L.shape === "seal") {
    add(sph(0.42), c, [0, 0.34, 0], [0, 0, 0], [1.35, 0.72, 0.86]);
    add(sph(0.24), c, [0.64, 0.56, 0], [0, 0, 0], [1.1, 0.92, 0.95]);
    add(sph(0.12), c2, [0.86, 0.5, 0]);
    eye(0.78, 0.65, 0.11, 0.85);
    eye(0.78, 0.65, -0.11, 0.85);
    [-1, 1].forEach((k) => {
      add(sph(0.17), c, [0.34, 0.16, k * 0.36], [0, 0, 0], [1.0, 0.3, 0.6]);
      add(sph(0.16), c, [-0.64, 0.24, k * 0.16], [0, 0, 0], [1.2, 0.28, 0.5]);
      if (L.tusks) add(cone(0.04, 0.3, 5), 0xfff8e6, [0.88, 0.34, k * 0.09], [Math.PI, 0, 0]);
    });
    if (L.flipper) add(sph(0.2), c, [0.28, 0.42, 0], [0, 0, 0.5], [1.3, 0.5, 0.35]);
    return P;
  }

  if (L.shape === "sea") {
    add(sph(0.42), c, [0, 0.32, 0], [0, 0, 0], [1.6, 0.58, 0.72]);
    add(sph(0.3), c2, [0.1, 0.24, 0], [0, 0, 0], [1.4, 0.36, 0.56]);
    add(cone(0.2, 0.42, 4), c, [-0.76, 0.36, 0], [0, 0, 1.25]);
    if (L.fin) add(cone(0.16, 0.38, 4), c, [0, 0.52, 0], [0, 0, 0.15]);
    if (L.hammer) {
      add(box(0.16, 0.14, 0.92), c, [0.72, 0.34, 0]);
      eye(0.78, 0.36, 0.42, 0.8);
      eye(0.78, 0.36, -0.42, 0.8);
    } else {
      add(sph(0.2), c, [0.62, 0.34, 0], [0, 0, 0], [1.1, 0.9, 0.85]);
      eye(0.74, 0.42, 0.12, 0.85);
      eye(0.74, 0.42, -0.12, 0.85);
    }
    return P;
  }

  if (L.shape === "turtle") {
    add(sph(0.4), c, [0, 0.32, 0], [0, 0, 0], [1.12, 0.56, 0.9]);
    add(sph(0.32), c2, [0, 0.24, 0], [0, 0, 0], [1.05, 0.42, 0.85]);
    add(sph(0.16), c2, [0.48, 0.34, 0]);
    [[-0.24, -0.38], [-0.24, 0.38], [0.24, -0.38], [0.24, 0.38]].forEach(([x, z]) =>
      add(sph(0.14), c2, [x, 0.18, z], [0, 0, 0], [1.0, 0.3, 0.75])
    );
    return P;
  }

  if (L.shape === "ray") {
    add(sph(0.4), c, [0, 0.26, 0], [0, 0, 0], [0.9, 0.22, 1.15]);
    [-1, 1].forEach((k) => add(sph(0.42), c, [0, 0.26, k * 0.45], [0, k * 0.5, 0], [0.68, 0.16, 1.0]));
    add(cyl(0.025, 0.04, 0.8, 5), c, [-0.82, 0.28, 0], [0, 0, Math.PI / 2]);
    add(sph(0.15), c2, [0.02, 0.32, 0], [0, 0, 0], [1.3, 0.3, 0.9]);
    return P;
  }

  if (L.shape === "eel") {
    for (let i = 0; i < 5; i++) add(sph(0.14), i % 2 ? c2 : c, [-0.5 + i * 0.22, 0.24 + Math.sin(i * 1.3) * 0.1, Math.cos(i * 1.3) * 0.12], [0, 0, 0], [1.2, 0.8, 0.9]);
    return P;
  }

  if (L.shape === "octo") {
    add(sph(0.42), c, [0, 0.66, 0], [0, 0, 0], [1.05, 1.05, 1.0]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(cyl(0.07, 0.11, 0.66, 6), i % 2 ? c2 : c, [Math.cos(a) * 0.42, 0.28, Math.sin(a) * 0.42], [Math.sin(a) * 0.95, -a, -Math.cos(a) * 0.95]);
    }
    [-1, 1].forEach((k) => add(sph(0.05), 0x1f1f1f, [0.34, 0.74, k * 0.14]));
    return P;
  }

  if (L.shape === "jelly") {
    add(new T.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), c, [0, 0.72, 0], [0, 0, 0], [1, 0.85, 1]);
    add(sph(0.34), c2, [0, 0.7, 0], [0, 0, 0], [1, 0.34, 1]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(cyl(0.025, 0.04, 0.52, 4), c2, [Math.cos(a) * 0.2, 0.3, Math.sin(a) * 0.2], [Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18]);
    }
    return P;
  }

  if (L.shape === "crab") {
    add(sph(0.4), c, [0, 0.36, 0], [0, 0, 0], [1.15, 0.55, 0.9]);
    [-1, 1].forEach((k) => {
      add(sph(0.2), c2, [0.42, 0.44, k * 0.34], [0, 0, 0], [1.25, 0.7, 0.8]);
      add(cone(0.09, 0.26, 5), c, [0.62, 0.42, k * 0.3], [0, 0, -1.4]);
      for (let i = 0; i < 3; i++) add(cyl(0.03, 0.04, 0.44, 4), c, [0.05 - i * 0.08, 0.2, k * 0.44], [k * 0.9, 0, 0.2 * (i - 1)]);
      add(sph(0.05), 0x1f1f1f, [0.34, 0.54, k * 0.14]);
    });
    return P;
  }

  if (L.shape === "star") {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(sph(0.18), c, [Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3], [0, -a, 0], [1.6, 0.42, 0.7]);
    }
    add(sph(0.2), c2, [0, 0.26, 0], [0, 0, 0], [1, 0.5, 1]);
    return P;
  }

  if (L.shape === "urchin") {
    add(sph(0.3), c, [0, 0.32, 0]);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, tilt = (i % 2 ? 0.7 : 1.25);
      add(cone(0.045, 0.42, 4), c2, [Math.cos(a) * 0.32, 0.32 + Math.sin(tilt - 0.6) * 0.28, Math.sin(a) * 0.32], [Math.sin(a) * (1.4 - tilt), 0, -Math.cos(a) * (1.4 - tilt)]);
    }
    return P;
  }

  if (L.shape === "snake") {
    add(new T.TorusGeometry(0.4, 0.12, 6, 14, Math.PI * 1.55), c, [0, 0.3, 0], [Math.PI / 2, 0, 0.4], [1.05, 0.9, 0.9]);
    add(sph(0.17), c2, [0.36, 0.34, 0.24], [0, 0, 0], [1.25, 0.8, 0.9]);
    return P;
  }

  if (L.shape === "lizard") {
    const lh = 0.26;
    [[-0.32, -0.2], [0.32, -0.2], [-0.32, 0.2], [0.32, 0.2]].forEach(([x, z]) => add(cyl(0.07, 0.07, lh, 5), c2, [x, lh / 2, z]));
    add(sph(0.36), c, [0, lh + 0.18, 0], [0, 0, 0], [1.6, 0.52, 0.8]);
    add(sph(0.22), c, [0.56, lh + 0.22, 0], [0, 0, 0], [1.25, 0.72, 0.85]);
    add(cyl(0.06, 0.13, 0.9, 6), c, [-0.72, lh + 0.14, 0], [0, 0, Math.PI / 2 - 0.12]);
    eye(0.68, lh + 0.3, 0.12, 0.85);
    eye(0.68, lh + 0.3, -0.12, 0.85);
    return P;
  }

  return P;
}

/* ================= 小建筑 / 门 / 站台 ================= */
export function pavilionParts(w, d, h, roofColor) {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(box(w, h, d), 0xfff6e6, [0, h / 2, 0]);
  add(box(w * 0.68, h * 0.56, 0.08), 0x7fd6f2, [0, h * 0.46, d / 2 + 0.02]);
  add(box(w * 0.68, 0.07, 0.1), 0xffffff, [0, h * 0.46, d / 2 + 0.04]);
  add(box(w * 0.1, h * 0.56, 0.1), 0xffffff, [0, h * 0.46, d / 2 + 0.045]);
  add(box(w * 0.2, h * 0.5, 0.08), 0x9a6238, [-w * 0.32, h * 0.26, d / 2 + 0.02]);
  // 圆滚滚的屋顶 + 奶油色雨棚 + 金色顶珠
  const dome = Math.min(w, d) * 0.36;
  add(box(w * 1.1, 0.18, d * 1.14), 0xfff7e8, [0, h + 0.07, 0]);
  add(new T.SphereGeometry(dome, 14, 9, 0, Math.PI * 2, 0, Math.PI / 2), roofColor, [0, h + 0.14, 0], [0, 0, 0], [1.2, 0.86, 1.04]);
  add(sph(0.11, 8, 6), 0xffd35a, [0, h + 0.16 + dome * 0.86, 0]);
  return p;
}

export function stationParts(len, depth, roofColor, isMain) {
  const p = [];
  const add = (geo, color, pos, rot = [0, 0, 0], scale = [1, 1, 1]) => p.push({ geo, color, m: M(pos, rot, scale) });
  add(box(len, 0.32, depth), 0xfff0cf, [0, 0.16, 0]);
  add(box(len * 0.96, 0.07, depth * 0.86), 0xfffaf0, [0, 0.35, 0]);
  // 台阶
  add(box(len * 0.24, 0.2, 0.34), 0xffe7bd, [0, 0.1, depth / 2 + 0.16]);
  const px = len * 0.42, pz = depth * 0.34;
  [[-px, -pz], [px, -pz], [-px, pz], [px, pz]].forEach(([x, z]) => add(cyl(0.085, 0.11, 2.3, 7), 0xb98555, [x, 1.5, z]));
  // 弧形糖果顶棚
  const roof = new T.CylinderGeometry(depth * 0.64, depth * 0.64, len * 1.04, 16, 1, false, 0, Math.PI);
  roof.rotateZ(Math.PI / 2);
  add(roof, roofColor, [0, 2.66, 0]);
  add(box(len * 1.02, 0.1, 0.16), 0xfff7e8, [0, 2.68, depth * 0.62]);
  add(box(len * 1.02, 0.1, 0.16), 0xfff7e8, [0, 2.68, -depth * 0.62]);
  add(sph(0.22, 9, 7), 0xffd35a, [0, 2.66 + depth * 0.64 + 0.06, 0]);
  add(box(len * 0.42, 0.09, 0.38), 0xd9a964, [0, 0.64, pz * 0.5]);
  add(box(len * 0.42, 0.3, 0.08), 0xd9a964, [0, 0.8, pz * 0.5 + 0.18]);
  if (isMain) {
    [-len * 0.42, len * 0.42].forEach((x) => {
      add(box(0.34, 2.3, 0.54), 0xe0503a, [x, 1.55, 0]);
      add(sph(0.24, 8, 6), 0xffd35a, [x, 2.86, 0]);
    });
  }
  return p;
}