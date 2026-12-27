import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bindMotion } from "../motion";
import {
  GeoBuilder,
  addLeafCard,
  buildBamboo,
  buildGrass,
  buildLeafLitter,
  type CulmSpec,
  type WindUniform,
} from "./foliage";
import { clamp, fbm2, lerp, rng, smoothstep } from "./noise";
import * as paint from "./textures";
import type { Habitat } from "./types";

const enclosureUrl = new URL("./giant-panda-enclosure.glb", import.meta.url).href;
const pandaUrl = new URL("../models/giant-panda-web.glb", import.meta.url).href;

const POND = { x: 2.4, z: 1.0, rx: 1.3, rz: 0.86, y: 0.085 };
const PANDA = { x: 0.12, z: 0.55, height: 1.72, yaw: -0.12 };
const MOUTH = new T.Vector3(0.045, 1.085, 1.18);
const FOCUS = new T.Vector3(0.3, 1.16, 0.1);
const FOV = 38;
const BASE_YAW = 0.06;
const BASE_PITCH = 0.1;

function terrainHeight(x: number, z: number) {
  let h =
    0.17 * (fbm2(x * 0.2 + 3.1, z * 0.2 + 7.7, 4) - 0.5) +
    0.055 * (fbm2(x * 0.75 + 1, z * 0.75 + 4, 2) - 0.5);
  const back = 1 - smoothstep(-13.5, -4.6, z);
  h += Math.pow(back, 1.7) * 1.85 * (0.7 + 0.6 * fbm2(x * 0.16 + 5, z * 0.16 + 2, 3));
  const side = smoothstep(4.6, 10.2, Math.abs(x));
  h += side * 1.35 * (0.55 + 0.75 * fbm2(x * 0.18, z * 0.18 + 7, 2)) * (1 - back * 0.6);
  // The clearing where the panda sits stays nearly level.
  const dp = Math.hypot(x - 0.1, z - 0.4);
  const open = smoothstep(1.35, 3.5, dp);
  h = h * (0.16 + 0.84 * open) + (1 - open) * 0.015;
  // Pond basin.
  const q = Math.pow((x - POND.x) / POND.rx, 2) + Math.pow((z - POND.z) / POND.rz, 2);
  h -= (1 - smoothstep(0.55, 1.35, q)) * 0.3;
  // The lawn in front of the enclosure is a gentle shelf.
  const front = smoothstep(2.0, 5.5, z);
  h *= 1 - 0.82 * front;
  return h;
}

function pondDistance(x: number, z: number) {
  return Math.pow((x - POND.x) / POND.rx, 2) + Math.pow((z - POND.z) / POND.rz, 2);
}

const ROCKS: [number, number, number][] = [
  // x, z, radius (used to keep grass out of boulders)
  [-2.95, -2.15, 1.0],
  [-3.85, -1.45, 0.8],
  [-1.58, -1.35, 0.5],
  [-3.25, -3.0, 0.9],
  [-0.55, -2.55, 0.7],
  [0.95, -3.05, 0.58],
  [4.6, -2.7, 1.0],
  [5.35, -1.55, 0.72],
  [3.85, -3.25, 0.74],
  [1.55, 1.95, 0.34],
  [-1.75, 1.92, 0.32],
  [-0.95, 2.62, 0.26],
  [-4.3, 0.55, 0.56],
  [4.35, 2.75, 0.44],
  [3.56, 0.5, 0.5],
  [1.62, 0.78, 0.36],
];

function makeCulms(): CulmSpec[] {
  const rand = rng(1203);
  const culms: CulmSpec[] = [];
  function clump(
    cx: number,
    cz: number,
    count: number,
    spread: number,
    hMin: number,
    hMax: number,
    leanMax = 0.12,
  ) {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const rr = Math.sqrt(rand()) * spread;
      const x = cx + Math.cos(a) * rr,
        z = cz + Math.sin(a) * rr;
      const h = lerp(hMin, hMax, rand());
      const radius = lerp(0.032, 0.058, clamp((h - 4.2) / 3.2)) * (0.86 + rand() * 0.28);
      const out = rand() * Math.PI * 2;
      culms.push({
        x,
        z,
        height: h,
        radius,
        leanX: Math.cos(out) * leanMax + Math.cos(a) * 0.045,
        leanZ: Math.sin(out) * leanMax * 0.8 + Math.sin(a) * 0.045,
        style: Math.floor(rand() * 4),
      });
    }
  }
  // Back grove: tall bamboo walls on the left and right, keeping a misty
// mountain window open in the middle behind the panda.
  clump(-6.8, -5.2, 5, 0.62, 5.0, 7.2);
  clump(-5.0, -6.4, 5, 0.66, 5.4, 7.6);
  clump(-6.0, -3.4, 4, 0.55, 4.6, 6.4);
  clump(-3.9, -4.6, 3, 0.5, 4.4, 6.0, 0.1);
  clump(4.3, -4.9, 4, 0.58, 4.5, 6.6);
  clump(6.2, -5.6, 5, 0.62, 5.2, 7.4);
  clump(5.9, -3.3, 4, 0.55, 4.7, 6.6);
  clump(3.1, -4.5, 2, 0.4, 4.0, 5.2, 0.08);
  // A few solitary far stems on the ridge for depth.
  clump(-2.4, -8.8, 2, 0.5, 5.0, 6.4);
  clump(1.9, -9.0, 2, 0.5, 4.8, 6.2);
  // Mid-distance stems that layer the clearing and hide the open hill.
  clump(-3.7, -5.8, 4, 0.6, 4.4, 6.0, 0.14);
  clump(-1.5, -6.7, 4, 0.6, 4.6, 6.2, 0.14);
  clump(0.6, -6.1, 4, 0.6, 4.4, 6.0, 0.14);
  clump(2.7, -6.9, 4, 0.6, 4.6, 6.2, 0.14);
  clump(-4.2, -4.3, 3, 0.5, 4.2, 5.6, 0.12);
  clump(3.6, -4.5, 3, 0.5, 4.2, 5.6, 0.12);
  clump(-3.3, -3.6, 3, 0.5, 3.8, 5.2, 0.12);
  clump(2.9, -3.9, 3, 0.45, 3.8, 5.0, 0.12);
  clump(-1.35, -4.5, 2, 0.4, 3.6, 4.6, 0.1);
  clump(1.25, -4.7, 2, 0.4, 3.6, 4.5, 0.1);
  clump(-2.4, -8.4, 3, 0.55, 5.0, 6.4, 0.16);
  clump(1.3, -8.6, 3, 0.55, 5.0, 6.4, 0.16);
  // Side groves.
  clump(-5.8, -1.3, 3, 0.45, 4.4, 6.0);
  clump(-6.0, 1.2, 3, 0.4, 4.2, 5.8);
  clump(5.75, 0.2, 3, 0.42, 4.4, 6.1);
  clump(-4.75, 2.2, 2, 0.3, 4.2, 5.4);
  clump(5.55, 1.6, 2, 0.3, 4.0, 5.3);
  // Foreground framing culms leaning in over the view like a window.
  const framing: CulmSpec[] = [
    { x: -3.05, z: 2.55, height: 5.7, radius: 0.064, leanX: 0.15, leanZ: -0.05, style: 1, leafSize: 1.38, leafFrom: 0.25 },
    { x: -3.72, z: 3.0, height: 6.4, radius: 0.074, leanX: 0.17, leanZ: -0.06, style: 0, leafSize: 1.34, leafFrom: 0.27 },
    { x: 3.05, z: 2.5, height: 5.9, radius: 0.066, leanX: -0.15, leanZ: -0.05, style: 2, leafSize: 1.38, leafFrom: 0.25 },
    { x: 3.72, z: 3.0, height: 6.6, radius: 0.076, leanX: -0.17, leanZ: -0.06, style: 1, leafSize: 1.34, leafFrom: 0.27 },
  ];
  for (const c of framing) culms.push(c);
  return culms;
}

function buildTerrain(groundTex: T.Texture) {
  const geo = new T.PlaneGeometry(48, 44, 156, 144);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as T.BufferAttribute;
  const uv = geo.attributes.uv as T.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const grassA = [0.058, 0.108, 0.028];
  const grassB = [0.125, 0.18, 0.052];
  const dry = [0.185, 0.175, 0.07];
  const dirt = [0.185, 0.135, 0.078];
  const mud = [0.05, 0.045, 0.028];
  const mix = (a: number[], b: number[], t: number) => [
    lerp(a[0], b[0], t),
    lerp(a[1], b[1], t),
    lerp(a[2], b[2], t),
  ];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 6;
    pos.setZ(i, z);
    pos.setY(i, terrainHeight(x, z));
    uv.setXY(i, x * 0.33, z * 0.33);
    const n1 = fbm2(x * 0.34 + 2, z * 0.34 + 6, 4);
    const n2 = fbm2(x * 0.95 + 7, z * 0.95 + 1, 2);
    let c = mix(grassA, grassB, smoothstep(0.28, 0.74, n1));
    c = mix(c, dry, smoothstep(0.55, 0.8, n2) * 0.38);
    const dp = Math.hypot(x - 0.15, z - 0.45);
    const worn = (1 - smoothstep(0.45, 1.75, dp)) * (0.46 + 0.32 * n2);
    c = mix(c, dirt, clamp(worn));
    // A worn trail runs from the panda to the pond.
    const trail =
      (1 - smoothstep(0.28, 0.7, Math.abs(z - 0.82 - (x - 0.6) * 0.22))) *
      smoothstep(0.5, 0.95, x) *
      (1 - smoothstep(1.45, 1.95, x));
    c = mix(c, dirt, trail * 0.7 * (0.6 + 0.4 * n2));
    const pond = pondDistance(x, z);
    c = mix(c, mud, 1 - smoothstep(0.62, 1.3, pond));
    const back = 1 - smoothstep(-13.5, -4.6, z);
    const k = 1 - back * 0.08 + (n2 - 0.5) * 0.18;
    colors[i * 3] = c[0] * k;
    colors[i * 3 + 1] = c[1] * k;
    colors[i * 3 + 2] = c[2] * k;
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    map: groundTex,
    bumpMap: groundTex,
    bumpScale: 0.35,
    vertexColors: true,
    roughness: 0.97,
    metalness: 0,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function ridgeRing(
  radius: number,
  base: number,
  peak: number,
  seed: number,
  peaks: [number, number, number][],
  topCol: string,
  bottomCol: string,
) {
  const segs = 300;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cTop = new T.Color(topCol);
  const cBot = new T.Color(bottomCol);
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const n = fbm2(Math.cos(th) * 2.3 + seed, Math.sin(th) * 2.3 + seed * 1.7, 4);
    const ridge = 1 - Math.abs(n * 2 - 1);
    let h = base + peak * (0.2 + 0.8 * Math.pow(ridge, 1.7));
    for (const [center, width, amp] of peaks) {
      let d = th - center;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      h += amp * Math.exp(-(d * d) / (2 * width * width));
    }
    // Fine crags along the silhouette and shaded slopes across the face.
    h += 0.5 * (fbm2(Math.cos(th) * 17 + seed, Math.sin(th) * 17 + seed, 3) - 0.5);
    const x = Math.sin(th) * radius;
    const z = Math.cos(th) * radius;
    const shade = 0.9 + 0.2 * fbm2(th * 5.5 + seed * 2.0, seed, 3);
    const midCol = cBot.clone().lerp(cTop, 0.55).multiplyScalar(shade);
    const top = cTop.clone().multiplyScalar(shade);
    pos.push(x, -8, z, x, h * 0.5, z, x, h, z);
    col.push(cBot.r, cBot.g, cBot.b, midCol.r, midCol.g, midCol.b, top.r, top.g, top.b);
    if (i < segs) {
      const a = i * 3;
      idx.push(a, a + 3, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 1, a + 5, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    fog: false,
    toneMapped: false,
    depthWrite: true,
  });
  const mesh = new T.Mesh(g, m);
  mesh.renderOrder = -5;
  return mesh;
}

// A soft ring of treetops that closes the horizon between the bamboo and the
// distant mountain ridges, so orbiting never reveals a bare hill line.
function treeLine() {
  const radius = 17.5;
  const segs = 360;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const cTop = new T.Color("#4d7d60");
  const cBot = new T.Color("#35604a");
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI * 2;
    const n = fbm2(Math.cos(th) * 6.5 + 3, Math.sin(th) * 6.5 + 9, 3);
    const bump = 1 - Math.abs(fbm2(Math.cos(th) * 18, Math.sin(th) * 18, 2) * 2 - 1);
    const h = 1.9 + 2.7 * n + 1.15 * bump;
    const x = Math.sin(th) * radius;
    const z = Math.cos(th) * radius;
    const shade = 0.86 + 0.28 * fbm2(th * 11 + 2, 4, 2);
    pos.push(x, -2.5, z, x, h * 0.55, z, x, h, z);
    const mid = cBot.clone().lerp(cTop, 0.5).multiplyScalar(shade);
    const top = cTop.clone().multiplyScalar(shade);
    col.push(cBot.r, cBot.g, cBot.b, mid.r, mid.g, mid.b, top.r, top.g, top.b);
    if (i < segs) {
      const a = i * 3;
      idx.push(a, a + 3, a + 4, a, a + 4, a + 1, a + 1, a + 4, a + 5, a + 1, a + 5, a + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
    depthWrite: true,
  });
  const mesh = new T.Mesh(g, m);
  mesh.renderOrder = -4;
  return mesh;
}

function buildSky(time: WindUniform, sunDir: T.Vector3) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: time,
      uSun: { value: sunDir.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSun;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(11.3, 7.1); a *= 0.5; }
        return s;
      }
      void main() {
        vec3 dir = normalize(vDir);
        float h = max(dir.y, 0.0);
        vec3 zenith = vec3(0.3, 0.56, 0.83);
        vec3 mid = vec3(0.64, 0.81, 0.91);
        vec3 horizon = vec3(0.92, 0.94, 0.88);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
        col = mix(col, zenith, smoothstep(0.2, 0.78, h));
        float sd = max(dot(dir, normalize(uSun)), 0.0);
        col += vec3(1.0, 0.8, 0.5) * (pow(sd, 7.0) * 0.38 + pow(sd, 48.0) * 0.5);
        col = mix(col, vec3(1.0, 0.96, 0.86), smoothstep(0.9986, 0.9994, sd));
        vec2 cuv = dir.xz / (dir.y + 0.3);
        float cl = fbm(cuv * 0.5 + vec2(uTime * 0.006, 0.0));
        float cl2 = fbm(cuv * 1.25 + vec2(7.0 + uTime * 0.009, 3.0));
        float cloud = smoothstep(0.5, 0.8, cl * 0.72 + cl2 * 0.36) * smoothstep(0.02, 0.2, h);
        vec3 cloudCol = mix(vec3(0.78, 0.84, 0.88), vec3(1.0, 0.96, 0.88), pow(sd, 3.0) * 0.55 + cl2 * 0.32);
        col = mix(col, cloudCol, cloud * 0.8);
        col = mix(col, vec3(0.88, 0.92, 0.87), smoothstep(0.1, -0.02, dir.y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new T.Mesh(new T.SphereGeometry(280, 40, 20), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, mat };
}

function buildWater(time: WindUniform) {
  const geo = new T.CircleGeometry(1, 72);
  geo.rotateX(-Math.PI / 2);
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float s = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.07 + vec2(3.7, 9.1); a *= 0.5; }
        return s;
      }
      void main() {
        float r = length((vUv - 0.5) * 2.0);
        float edge = smoothstep(1.0, 0.9, r);
        vec2 q = vUv * vec2(7.0, 5.0);
        float n1 = fbm(q + vec2(uTime * 0.1, uTime * 0.06));
        float n2 = fbm(q * 1.7 - vec2(uTime * 0.14, -uTime * 0.08) + n1 * 1.4);
        float wave = n2;
        vec3 deep = vec3(0.15, 0.26, 0.24);
        vec3 sky = vec3(0.72, 0.82, 0.85);
        vec3 tint = vec3(0.34, 0.45, 0.3);
        vec3 col = mix(deep, sky, smoothstep(0.38, 0.72, wave) * 0.78);
        col = mix(col, tint, smoothstep(0.55, 0.95, r) * 0.5);
        float glint = pow(max(0.0, wave * 1.7 - 0.6), 3.0) * 4.5;
        col += vec3(1.0, 0.95, 0.8) * glint * 0.55;
        col += vec3(0.85, 0.9, 0.82) * smoothstep(0.88, 0.99, r) * 0.22;
        gl_FragColor = vec4(col, edge);
      }
    `,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.scale.set(POND.rx * 0.99, 1, POND.rz * 0.99);
  mesh.position.set(POND.x, POND.y, POND.z);
  return { mesh, mat };
}

function curvedCulm(points: T.Vector3[], radius: number, style: number) {
  const curve = new T.CatmullRomCurve3(points);
  const length = curve.getLength();
  const gb = new GeoBuilder();
  const sides = 8;
  const rows = 34;
  const palettes = [
    { base: [0.09, 0.2, 0.04], tip: [0.2, 0.31, 0.08], node: [0.34, 0.4, 0.22] },
  ];
  const pal = palettes[style % palettes.length];
  let prevRow = -1;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const ref = new T.Vector3(0, 1, 0);
    const u = new T.Vector3().crossVectors(tan, ref).normalize();
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    const v = new T.Vector3().crossVectors(tan, u).normalize();
    const s = t * length;
    const nf = (s / 0.17) % 1;
    const ridge = 1 + 0.2 * Math.exp(-Math.pow((nf - 0.5) / 0.055, 2));
    const r = radius * (1 - 0.42 * t) * ridge;
    const start = gb.pos.length / 3;
    for (let k = 0; k < sides; k++) {
      const ang = (k / sides) * Math.PI * 2;
      const q = p
        .clone()
        .addScaledVector(u, Math.cos(ang) * r)
        .addScaledVector(v, Math.sin(ang) * r);
      let c = [
        lerp(pal.base[0], pal.tip[0], t),
        lerp(pal.base[1], pal.tip[1], t),
        lerp(pal.base[2], pal.tip[2], t),
      ];
      if (ridge > 1.08) c = [lerp(c[0], pal.node[0], 0.55), lerp(c[1], pal.node[1], 0.55), lerp(c[2], pal.node[2], 0.55)];
      gb.vertex(q, [(k / sides) * 2, s * 0.55], c, 0, 0);
    }
    if (prevRow >= 0) {
      for (let k = 0; k < sides; k++) {
        const j = (k + 1) % sides;
        gb.idx.push(prevRow + k, prevRow + j, start + j, prevRow + k, start + j, start + k);
      }
    }
    prevRow = start;
  }
  const tipIdx = gb.vertex(
    curve.getPointAt(1).add(curve.getTangentAt(1).multiplyScalar(0.02)),
    [0.5, length * 0.55],
    pal.tip,
    0,
    0,
  );
  for (let k = 0; k < sides; k++) gb.idx.push(prevRow + k, prevRow + ((k + 1) % sides), tipIdx);
  return { geo: gb.build(), curve, length };
}

function buildHeldBamboo(culmMat: T.Material, leafMat: T.Material) {
  const path = [
    new T.Vector3(0.66, 0.04, 1.3),
    new T.Vector3(0.48, 0.36, 1.22),
    new T.Vector3(0.27, 0.68, 1.08),
    new T.Vector3(0.11, 0.93, 1.12),
    MOUTH.clone(),
    new T.Vector3(-0.12, 1.08, 1.24),
    new T.Vector3(-0.36, 1.26, 1.34),
    new T.Vector3(-0.6, 1.48, 1.28),
    new T.Vector3(-0.86, 1.76, 1.1),
  ];
  const { geo } = curvedCulm(path, 0.027, 0);
  const leafGb = new GeoBuilder();
  const rand = rng(414);
  const spots: [number, number, number, number][] = [
    // x, y, z, size — kept beside the shoulder, clear of the panda's face
    [-0.34, 1.24, 1.34, 0.46],
    [-0.58, 1.4, 1.3, 0.56],
    [-0.82, 1.6, 1.16, 0.62],
    [-0.62, 1.5, 1.2, 0.5],
    [-1.0, 1.74, 1.05, 0.48],
  ];
  for (const [x, y, z, size] of spots) {
    const az = rand() * Math.PI * 2;
    addLeafCard(
      leafGb,
      new T.Vector3(x, y, z),
      Math.cos(az),
      Math.sin(az),
      size,
      0.25 + rand() * 0.65,
      2.6,
      [1.0 + rand() * 0.12, 1.0, 0.8 + rand() * 0.1],
      0.05,
      0.4 + rand() * 0.4,
      rand,
    );
  }
  const leafGeo = leafGb.build();
  const pivot = new T.Group();
  pivot.position.copy(MOUTH);
  const inner = new T.Group();
  inner.position.copy(MOUTH).multiplyScalar(-1);
  const culm = new T.Mesh(geo, culmMat);
  culm.castShadow = true;
  culm.receiveShadow = true;
  const leaves = new T.Mesh(leafGeo, leafMat);
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  inner.add(culm, leaves);
  pivot.add(inner);
  return { pivot, leaves };
}

function buildSign(woodTex: T.Texture) {
  const group = new T.Group();
  const postTex = woodTex.clone();
  postTex.center.set(0.5, 0.5);
  postTex.rotation = Math.PI / 2;
  postTex.needsUpdate = true;
  const postMat = new T.MeshStandardMaterial({
    map: postTex,
    bumpMap: postTex,
    bumpScale: 0.4,
    color: 0x8a6844,
    roughness: 0.86,
  });
  const boardWood = new T.MeshStandardMaterial({
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.4,
    color: 0x94714a,
    roughness: 0.84,
  });
  const face = new T.MeshStandardMaterial({
    map: paint.signBoard(),
    roughness: 0.68,
    metalness: 0,
  });
  for (const x of [-0.5, 0.5]) {
    const post = new T.Mesh(new T.CylinderGeometry(0.055, 0.068, 1.62, 10), postMat);
    post.position.set(x, 0.79, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    group.add(post);
  }
  const board = new T.Mesh(new T.BoxGeometry(1.34, 0.84, 0.06), [
    boardWood,
    boardWood,
    boardWood,
    boardWood,
    face,
    boardWood,
  ]);
  board.position.set(0, 1.07, 0.055);
  board.castShadow = true;
  board.receiveShadow = true;
  group.add(board);
  const cap = new T.Mesh(new T.BoxGeometry(1.46, 0.065, 0.16), boardWood);
  cap.position.set(0, 1.54, 0.045);
  cap.castShadow = true;
  group.add(cap);
  group.position.set(4.42, terrainHeight(4.42, 2.25), 2.25);
  group.rotation.y = -0.42;
  return group;
}

function disposeScene(root: T.Object3D) {
  const textures = new Set<T.Texture>();
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.geometry.dispose();
    for (const mat of [obj.material].flat()) {
      for (const value of Object.values(mat)) {
        if (value instanceof T.Texture) textures.add(value);
      }
      mat.dispose();
    }
  });
  textures.forEach((t) => t.dispose());
}

export async function buildPandaHabitat(renderer: T.WebGLRenderer): Promise<Habitat> {
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xd6e4dc, 0.011);
  const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 700);
  const time: WindUniform = { value: 0 };

  // ---- Sky, mountains ----
  // The visible glow sits a little lower than the shadow-casting light so it
// peeks over the grove in the upper-left corner of the default composition.
  const sky = buildSky(time, new T.Vector3(-0.78, 0.23, -0.58));
  scene.add(sky.mesh);
  const ridges = [
    ridgeRing(48, 2.4, 4.2, 3.1, [[Math.PI + 0.31, 0.13, 5.6], [Math.PI + 0.06, 0.11, 4.2], [Math.PI - 0.22, 0.12, 4.8], [Math.PI - 0.43, 0.1, 3.2]], "#4f7d6c", "#9db8ab"),
    ridgeRing(76, 5.5, 6.5, 7.7, [[Math.PI + 0.36, 0.15, 7.2], [Math.PI + 0.02, 0.13, 6.2], [Math.PI - 0.36, 0.14, 6.8]], "#7d9aa4", "#c2d1d2"),
    ridgeRing(114, 10, 10, 12.4, [[Math.PI + 0.28, 0.17, 8.5], [Math.PI - 0.14, 0.18, 9.5]], "#a8bcc6", "#dde5e6"),
  ];
  for (const r of ridges) scene.add(r);
  scene.add(treeLine());

  // ---- Lights ----
  scene.add(new T.HemisphereLight(0xdcebff, 0x6c7a4f, 1.12));
  const sun = new T.DirectionalLight(0xffe7bd, 3.35);
  sun.position.set(-7, 10.5, -5);
  sun.target.position.set(0.2, 0, -0.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 32;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const fill = new T.DirectionalLight(0xfff3df, 1.2);
  fill.position.set(2, 4.5, 9);
  scene.add(fill);

  // ---- Textures & static props ----
  const groundTex = paint.groundDetail();
  const rockTex = paint.rockDetail();
  const woodTex = paint.woodDetail();
  const culmTex = paint.bambooDetail();
  const leafTex = paint.leafCluster();
  const singleLeaf = paint.leafSingle();
  const dotTex = paint.softDot();

  const gltfLoader = new GLTFLoader();
  const enclosure = await gltfLoader.loadAsync(enclosureUrl);
  const rockMat = new T.MeshStandardMaterial({
    map: rockTex,
    bumpMap: rockTex,
    bumpScale: 0.55,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  const woodMat = new T.MeshStandardMaterial({
    map: woodTex,
    bumpMap: woodTex,
    bumpScale: 0.45,
    vertexColors: true,
    roughness: 0.86,
    metalness: 0,
  });
  enclosure.scene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.material = obj.name.toLowerCase().includes("wood") ? woodMat : rockMat;
    obj.castShadow = true;
    obj.receiveShadow = true;
  });
  scene.add(enclosure.scene);

  const terrain = buildTerrain(groundTex);
  scene.add(terrain);

  // ---- Water & pond dressing ----
  const water = buildWater(time);
  scene.add(water.mesh);
  const lilyMat = new T.MeshStandardMaterial({
    color: 0x3f7a3a,
    roughness: 0.55,
    metalness: 0,
    side: T.DoubleSide,
  });
  const lilyGeo = new T.CircleGeometry(1, 20);
  lilyGeo.rotateX(-Math.PI / 2);
  const lilies: [number, number, number, number][] = [
    [3.02, 1.48, 0.2, 0.16],
    [2.37, 0.5, 0.15, 0.12],
    [1.72, 1.3, 0.13, 0.11],
    [3.3, 0.95, 0.12, 0.1],
    [2.05, 0.78, 0.1, 0.085],
  ];
  for (const [x, z, sx, sz] of lilies) {
    const pad = new T.Mesh(lilyGeo, lilyMat);
    pad.position.set(x, POND.y + 0.012, z);
    pad.scale.set(sx, 1, sz);
    pad.rotation.y = (x * 3.1 + z) % 3;
    pad.receiveShadow = true;
    scene.add(pad);
  }
  const budMat = new T.MeshStandardMaterial({ color: 0xf7e9ef, roughness: 0.6 });
  for (const [x, z, s] of [
    [2.86, 1.42, 0.07],
    [3.26, 0.98, 0.055],
  ] as const) {
    const bud = new T.Mesh(new T.ConeGeometry(s, s * 1.7, 6), budMat);
    bud.position.set(x, POND.y + s * 0.85 + 0.012, z);
    bud.rotation.z = 0.12;
    bud.castShadow = true;
    scene.add(bud);
  }

  // ---- Bamboo, grass, leaf litter ----
  const rand = rng(4207);
  const culms = makeCulms();
  const bamboo = buildBamboo({
    culmTex,
    leafTex,
    time,
    heightAt: terrainHeight,
    culms,
    stumps: [
      [0.92, 1.42, 0.42, 0.036],
      [-0.72, 1.28, 0.34, 0.032],
      [1.48, 0.86, 0.58, 0.042],
      [-1.22, 0.42, 0.3, 0.03],
      [0.62, 2.1, 0.46, 0.036],
      [1.9, 1.62, 0.36, 0.032],
      [-0.35, 1.95, 0.28, 0.028],
    ],
    pieces: [
      [0.35, 1.85, 0.045, 1.1, 1.55, 0.05, 0.032],
      [-1.4, 1.25, 0.045, -0.4, 1.95, 0.04, 0.03],
      [1.42, 2.3, 0.045, 2.15, 2.05, 0.05, 0.034],
      [-0.95, 2.45, 0.04, -1.75, 2.0, 0.045, 0.028],
    ],
    shoots: [
      [0.35, 2.35, 0.26, 0.06],
      [-1.15, 1.72, 0.21, 0.05],
      [1.35, 2.55, 0.3, 0.068],
      [-1.85, 2.35, 0.24, 0.058],
      [2.18, 1.92, 0.22, 0.05],
      [0.95, 3.0, 0.19, 0.048],
    ],
    undergrowth: [
      [-3.25, -1.65, 0.52],
      [-2.15, -2.35, 0.54],
      [-1.5, -1.45, 0.48],
      [1.25, -2.65, 0.48],
      [3.0, -2.05, 0.5],
      [4.65, -2.3, 0.54],
      [3.95, 1.45, 0.42],
      [-4.55, 0.1, 0.54],
      [-4.4, 1.55, 0.52],
      [4.75, 1.95, 0.5],
      [-2.7, 2.6, 0.44],
      [3.2, 2.15, 0.42],
      [-0.3, -3.0, 0.52],
      [-2.2, -3.4, 0.58],
      [-1.2, -3.9, 0.54],
      [0.9, -3.8, 0.56],
      [2.0, -3.3, 0.58],
      [-3.9, -3.5, 0.6],
      [3.7, -3.7, 0.6],
      [-4.9, -2.2, 0.56],
      [5.0, -2.0, 0.56],
      // Leafy shrubs along the foot of the hill and between the boulders.
      [-4.1, -4.7, 0.78],
      [-2.7, -5.0, 0.74],
      [-0.9, -5.2, 0.7],
      [1.1, -5.05, 0.74],
      [2.8, -4.9, 0.72],
      [4.25, -4.5, 0.76],
      [-5.2, -3.2, 0.72],
      [5.15, -3.0, 0.72],
      [-3.2, -2.7, 0.62],
      [3.65, -2.95, 0.62],
      [-1.95, -2.9, 0.6],
      [1.95, -2.45, 0.58],
      [-0.1, -3.75, 0.6],
      [-1.05, -2.0, 0.5],
      [0.45, -2.2, 0.46],
      [2.35, -3.35, 0.58],
      [-2.7, -1.1, 0.46],
      [5.1, -1.1, 0.56],
      [-5.0, -0.5, 0.56],
    ],
  });
  scene.add(bamboo.group);

  const grass = buildGrass({
    time,
    count: 12500,
    heightAt: terrainHeight,
    keepOut: (x, z) => {
      if (pondDistance(x, z) < 1.12) return true;
      if (Math.hypot(x - PANDA.x, z - PANDA.z) < 1.18) return true;
      if (Math.hypot(x - 0.2, z - 1.2) < 0.95) return true;
      for (const [rx, rz, rr] of ROCKS) if (Math.hypot(x - rx, z - rz) < rr * 0.78) return true;
      return false;
    },
  });
  scene.add(grass.mesh);

  const litter = buildLeafLitter({ count: 280, leafTex: singleLeaf, heightAt: terrainHeight });
  scene.add(litter.mesh);

  const sign = buildSign(woodTex);
  sign.position.set(3.35, terrainHeight(3.35, 0.2), 0.2);
  sign.rotation.y = -0.42;
  scene.add(sign);

  // Pale shavings and stripped leaf bits around the panda's snacking spot.
  const shavingGeo = new T.PlaneGeometry(0.085, 0.026);
  shavingGeo.rotateX(-Math.PI / 2);
  const shavingMat = new T.MeshStandardMaterial({
    map: singleLeaf,
    alphaTest: 0.3,
    side: T.DoubleSide,
    roughness: 0.75,
    color: 0xcfe08f,
  });
  const shavingCount = 80;
  const shavings = new T.InstancedMesh(shavingGeo, shavingMat, shavingCount);
  const shaveRand = rng(6601);
  const shaveDummy = new T.Object3D();
  const shaveColor = new T.Color();
  for (let i = 0; i < shavingCount; i++) {
    const a = shaveRand() * Math.PI * 2;
    const r = Math.pow(shaveRand(), 0.7) * 1.5;
    const x = 0.35 + Math.cos(a) * r * 1.15;
    const z = 1.35 + Math.sin(a) * r * 0.72;
    shaveDummy.position.set(x, terrainHeight(x, z) + 0.018, z);
    shaveDummy.rotation.set((shaveRand() - 0.5) * 0.25, shaveRand() * Math.PI * 2, (shaveRand() - 0.5) * 0.25);
    const s = 0.6 + shaveRand() * 1.15;
    shaveDummy.scale.set(s, 1, s);
    shaveDummy.updateMatrix();
    shavings.setMatrixAt(i, shaveDummy.matrix);
    const k = 0.8 + shaveRand() * 0.4;
    shaveColor.setRGB(k * 0.95, k, k * 0.72);
    shavings.setColorAt(i, shaveColor);
  }
  shavings.receiveShadow = true;
  scene.add(shavings);

  // ---- Butterflies ----
  const butterflyWing = new T.PlaneGeometry(0.085, 0.1);
  butterflyWing.rotateX(-Math.PI / 2);
  butterflyWing.translate(-0.046, 0, 0);
  const wingMat = new T.MeshBasicMaterial({
    color: 0xf7b24a,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const wingEdgeMat = new T.MeshBasicMaterial({
    color: 0x5a3a1c,
    toneMapped: false,
  });
  const butterflies = [
    { cx: 2.75, cy: 0.92, cz: 1.25, rx: 0.75, rz: 0.55, speed: 0.62, phase: 0.4, scale: 1.05 },
    { cx: -2.4, cy: 0.78, cz: 2.05, rx: 0.6, rz: 0.45, speed: 0.78, phase: 2.6, scale: 0.9 },
  ].map((b) => {
    const g = new T.Group();
    const body = new T.Mesh(new T.CapsuleGeometry(0.011, 0.05, 3, 6), wingEdgeMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const wings: T.Group[] = [];
    for (const side of [1, -1]) {
      const pivot = new T.Group();
      const wing = new T.Mesh(butterflyWing, wingMat);
      if (side === 1) wing.scale.x = -1;
      pivot.add(wing);
      g.add(pivot);
      wings.push(pivot);
    }
    g.scale.setScalar(b.scale);
    scene.add(g);
    return { ...b, group: g, wings };
  });

  // ---- Giant panda ----
  const pandaGltf = await gltfLoader.loadAsync(pandaUrl);
  const modelScene = pandaGltf.scene;
  const bounds = new T.Box3().setFromObject(modelScene);
  const size = bounds.getSize(new T.Vector3());
  const center = bounds.getCenter(new T.Vector3());
  const pandaMotion = bindMotion("giant-panda-gnaw", modelScene, pandaGltf.animations);
  modelScene.position.set(-center.x, -bounds.min.y, -center.z);
  modelScene.traverse((obj) => {
    if (!(obj instanceof T.Mesh)) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;
  });
  const pandaScale = PANDA.height / size.y;
  const panda = new T.Group();
  panda.position.set(PANDA.x, terrainHeight(PANDA.x, PANDA.z) + 0.015, PANDA.z);
  panda.rotation.y = PANDA.yaw;
  const pandaBody = new T.Group();
  pandaBody.add(modelScene);
  pandaBody.scale.setScalar(pandaScale);
  panda.add(pandaBody);
  scene.add(panda);

  const held = buildHeldBamboo(bamboo.culmMat, bamboo.leafMat);
  scene.add(held.pivot);

  // ---- Chewed slivers, drifting leaves, sun dust ----
  const sliverMat = new T.MeshStandardMaterial({
    map: singleLeaf,
    alphaTest: 0.3,
    side: T.DoubleSide,
    roughness: 0.7,
    color: 0xc8e08a,
  });
  const sliverGeo = new T.PlaneGeometry(0.085, 0.036);
  const slivers = new T.InstancedMesh(sliverGeo, sliverMat, 7);
  slivers.frustumCulled = false;
  slivers.castShadow = false;
  scene.add(slivers);

  const driftMat = new T.MeshStandardMaterial({
    map: singleLeaf,
    alphaTest: 0.36,
    side: T.DoubleSide,
    roughness: 0.85,
    color: 0xd9cf98,
  });
  const driftGeo = new T.PlaneGeometry(0.15, 0.062);
  const driftRand = rng(771);
  const drifters = Array.from({ length: 10 }, () => ({
    x: lerp(-4.6, 4.6, driftRand()),
    z: lerp(-4.2, 1.8, driftRand()),
    y: lerp(2.4, 4.4, driftRand()),
    period: lerp(8.5, 14.5, driftRand()),
    offset: driftRand() * 14,
    spin: lerp(6, 13, driftRand()),
    sway: lerp(5, 10, driftRand()),
    phase: driftRand() * 6.28,
    scale: lerp(0.8, 1.25, driftRand()),
  }));
  const drifts = new T.InstancedMesh(driftGeo, driftMat, drifters.length);
  drifts.frustumCulled = false;
  scene.add(drifts);

  const dustCount = 64;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase: number[] = [];
  const dustRand = rng(913);
  for (let i = 0; i < dustCount; i++) {
    dustBase.push(
      lerp(-4.2, 3.4, dustRand()),
      lerp(0.35, 3.0, dustRand()),
      lerp(-3.2, 2.6, dustRand()),
      dustRand() * 6.28,
    );
  }
  const dustGeo = new T.BufferGeometry();
  dustGeo.setAttribute("position", new T.BufferAttribute(dustPos, 3));
  const dustMat = new T.PointsMaterial({
    map: dotTex,
    size: 0.055,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: T.AdditiveBlending,
    color: 0xffedb8,
    sizeAttenuation: true,
    toneMapped: false,
  });
  const dust = new T.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  scene.add(dust);

  // ---- Orbit state ----
  let orbitYaw = 0,
    orbitPitch = 0,
    distanceFactor = 1;
  let lastW = 1,
    lastH = 1;
  const raycaster = new T.Raycaster();
  const ndc = new T.Vector2();
  const torso = new T.Vector3();
  const dummy = new T.Object3D();
  const tmp = new T.Vector3();

  function update(t: number) {
    time.value = t;
    sky.mesh.position.copy(camera.position);
    pandaMotion?.update(t);
    const breath = Math.sin(t * 1.55) * 0.006 + Math.sin(t * 0.71 + 1) * 0.002;
    pandaBody.scale.set(pandaScale * (1 + breath * 0.4), pandaScale * (1 + breath), pandaScale * (1 + breath * 0.5));

    const cycle = t % 8.4;
    const busy = 1 - T.MathUtils.smoothstep(Math.abs(cycle - 2.9), 2.1, 3.2);
    const nibble = Math.sin(t * 7.1) * busy;
    held.pivot.rotation.set(0.006 * nibble, 0.008 * Math.sin(t * 1.7), 0.012 * nibble + 0.004 * Math.sin(t * 1.1));
    held.leaves.rotation.y = 0.03 * Math.sin(t * 1.6) + 0.02 * Math.sin(t * 3.3);

    for (let i = 0; i < slivers.count; i++) {
      const u = ((t * 0.52 + i * 0.143) % 1 + 1) % 1;
      const seed = i * 2.71;
      dummy.position.set(
        MOUTH.x + Math.sin(u * 5 + seed) * 0.035 + u * 0.1,
        MOUTH.y - 0.03 - u * u * 0.98 - Math.sin(u * 9 + seed) * 0.02,
        MOUTH.z + 0.05 + Math.cos(u * 6 + seed) * 0.04 + u * 0.14,
      );
      if (dummy.position.y < terrainHeight(dummy.position.x, dummy.position.z) + 0.02) {
        dummy.position.y = terrainHeight(dummy.position.x, dummy.position.z) + 0.02;
      }
      dummy.rotation.set(u * 7 + seed, u * 4 + seed, u * 5);
      const s = Math.sin(Math.min(1, u * 6) * Math.PI * 0.5) * 0.9 + 0.1;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      slivers.setMatrixAt(i, dummy.matrix);
    }
    slivers.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < drifters.length; i++) {
      const d = drifters[i];
      const u = (((t + d.offset) % d.period) / d.period + 1) % 1;
      dummy.position.set(
        d.x + u * 2.4 + Math.sin(u * d.sway + d.phase) * 0.38,
        lerp(d.y, 0.12, u * u * 0.6 + u * 0.4) + Math.sin(u * d.sway * 1.6 + d.phase) * 0.1 * (1 - u * 0.4),
        d.z + u * 1.5 + Math.cos(u * d.sway * 0.8 + d.phase) * 0.3,
      );
      dummy.rotation.set(
        Math.sin(u * d.spin + d.phase) * 1.2,
        d.phase + u * d.spin,
        Math.cos(u * d.spin * 0.8 + d.phase) * 0.9,
      );
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      drifts.setMatrixAt(i, dummy.matrix);
    }
    drifts.instanceMatrix.needsUpdate = true;

    const pa = dustGeo.attributes.position as T.BufferAttribute;
    for (let i = 0; i < dustCount; i++) {
      const [bx, by, bz, ph] = dustBase.slice(i * 4, i * 4 + 4);
      const px = bx + Math.sin(t * 0.2 + ph) * 0.45 + Math.sin(t * 0.07 + ph * 2) * 0.4;
      const py = by + Math.sin(t * 0.32 + ph * 1.7) * 0.22;
      const pz = bz + Math.cos(t * 0.17 + ph) * 0.35;
      pa.setXYZ(i, px, py, pz);
    }
    pa.needsUpdate = true;

    for (const b of butterflies) {
      const t2 = t * b.speed + b.phase;
      const x = b.cx + Math.cos(t2) * b.rx + Math.sin(t * 1.9 + b.phase) * 0.22;
      const z = b.cz + Math.sin(t2 * 0.83) * b.rz + Math.cos(t * 1.5 + b.phase) * 0.18;
      const y = b.cy + Math.sin(t * 2.2 + b.phase) * 0.2 + Math.sin(t * 5.1) * 0.04;
      b.group.position.set(x, y, z);
      b.group.rotation.y = -t2 + Math.PI / 2;
      b.group.rotation.z = Math.sin(t * 2.2 + b.phase) * 0.16;
      const flap = Math.sin(t * 26 + b.phase) * 0.85;
      b.wings[0].rotation.z = flap;
      b.wings[1].rotation.z = -flap;
    }
  }

  function render(w: number, h: number, panelOpen: boolean) {
    lastW = w;
    lastH = h;
    const aspect = w / h;
    const tanV = Math.tan((FOV * Math.PI) / 360);
    const widePanel = panelOpen && w >= 961 && h >= 600;
    const shortPanel = panelOpen && h < 600 && w >= 700;
    const sheet = panelOpen && !widePanel && !shortPanel;
    const needH = 4.25;
    const needW = aspect < 0.95 ? 5.3 : widePanel ? 7.65 : 7.4;
    const base = Math.max(needH / (2 * tanV), needW / (2 * tanV * aspect));
    const dist = base * distanceFactor;
    const yaw = BASE_YAW - orbitYaw;
    const pitch = clamp(BASE_PITCH + orbitPitch, 0.015, 0.6);
    const r = Math.cos(pitch) * dist;
    const pos = new T.Vector3(
      FOCUS.x + r * Math.sin(yaw),
      FOCUS.y + Math.sin(pitch) * dist,
      FOCUS.z + r * Math.cos(yaw),
    );
    const target = FOCUS.clone();
    const worldPerPx = (2 * dist * tanV) / h;
    const right = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    let sx = 0,
      sy = 0;
    if (widePanel) sx = (Math.min(w * 0.28, 338) + 42) / 2;
    else if (shortPanel) sx = Math.min(370, w * 0.78) / 2;
    else if (sheet) sy = h * 0.145;
    if (sx) {
      pos.addScaledVector(right, -sx * worldPerPx);
      target.addScaledVector(right, -sx * worldPerPx);
    }
    if (sy) {
      pos.y -= sy * worldPerPx;
      target.y -= sy * worldPerPx;
    }
    camera.aspect = aspect;
    camera.fov = FOV;
    camera.position.copy(pos);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
  }

  function hit(clientX: number, clientY: number) {
    const nx = (clientX / lastW) * 2 - 1;
    const ny = 1 - (clientY / lastH) * 2;
    ndc.set(nx, ny);
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.intersectObject(panda, true).length) return true;
    // Generous screen-space check around the torso keeps taps reliable on phones.
    torso.copy(panda.position).add(tmp.set(0, 0.86, 0.05));
    const p = torso.clone().project(camera);
    const q = torso.clone().add(tmp.set(0.8, 0, 0)).project(camera);
    const cx = (p.x * 0.5 + 0.5) * lastW;
    const cy = (-p.y * 0.5 + 0.5) * lastH;
    const rad = Math.abs((q.x - p.x) * 0.5 * lastW);
    return Math.hypot(clientX - cx, clientY - cy) < rad * 0.95;
  }

  function dispose() {
    disposeScene(scene);
    sky.mat.dispose();
    water.mat.dispose();
    bamboo.dispose();
    grass.dispose();
    litter.dispose();
    pandaMotion?.dispose();
    sliverGeo.dispose();
    sliverMat.dispose();
    shavingGeo.dispose();
    shavingMat.dispose();
    butterflyWing.dispose();
    wingMat.dispose();
    wingEdgeMat.dispose();
    driftGeo.dispose();
    driftMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    dotTex.dispose();
    singleLeaf.dispose();
    leafTex.dispose();
    culmTex.dispose();
    woodTex.dispose();
    rockTex.dispose();
    groundTex.dispose();
  }

  update(0);
  return {
    scene,
    camera,
    setOrbit(yaw, pitch) {
      orbitYaw = yaw;
      orbitPitch = pitch;
    },
    update,
    render,
    dolly(factor) {
      distanceFactor = clamp(distanceFactor / factor, 0.52, 1.75);
    },
    resetZoom() {
      distanceFactor = 1;
    },
    hit,
    dispose,
  };
}