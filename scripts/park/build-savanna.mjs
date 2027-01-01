// node scripts/park/build-savanna.mjs — Y up, +Z south, metres.
import * as T from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { writeFileSync } from "node:fs";
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};
let seed = 173;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const V = (...args) => new T.Vector3(...args);
const parts = [];
function add(g, c, x, y, z, rotation = 0) {
  const color = new T.Color(c);
  const attr = new T.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true);
  for (let i = 0; i < attr.count; i++) attr.setXYZ(i, color.r, color.g, color.b);
  g.setAttribute("color", attr);
  g.deleteAttribute("uv");
  g.rotateY(rotation);
  g.translate(x, y, z);
  parts.push(g);
}
function batch(root, name) {
  const m = new T.Mesh(
    mergeGeometries(parts.splice(0)),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
  );
  m.name = name;
  root.add(m);
}
function box(c, x, y, z, w, h, d, a) {
  add(new T.BoxGeometry(w, h, d), c, x, y, z, a);
}
function disc(c, x, y, z, r, h, top = r, n = 12) {
  add(new T.CylinderGeometry(top, r, h, n), c, x, y, z);
}
function ball(c, x, y, z, w, h, d) {
  const g = new T.SphereGeometry(1, 8, 5).scale(w, h, d);
  add(g, c, x, y, z, rnd() * 0.32);
}
function rod(c, a, b, r, tip = r) {
  const axis = V(...b).sub(V(...a)),
    mid = V(...a).lerp(V(...b), 0.5);
  const g = new T.CylinderGeometry(tip, r, axis.length(), 7);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize()));
  add(g, c, ...mid.toArray());
}
const bark = 0x67432c,
  wood = 0x996038,
  gold = 0xe4a344,
  cream = 0xffe5a2;
function acacia(x, z, h) {
  const dx = 0.09 * h;
  rod(bark, [x, 0, z], [x + dx, 0.54 * h, z], 0.062 * h, 0.036 * h);
  for (let j = 0; j < 5; j++) {
    const a = j * 2.4,
      xx = x + h * 0.49 * cos(a),
      zz = z + h * 0.49 * sin(a),
      y = h * (0.77 + 0.2 * rnd());
    rod(bark, [x + dx, 0.51 * h, z], [xx, y, zz], 0.038 * h, 0.013 * h);
    ball([0x7b902c, 0x809834, 0x627b30, 0xa1aa35, 0x899d37][j], xx, y, zz, 0.44 * h, 0.145 * h, 0.38 * h);
  }
  ball(0x9caa39, x, h, z, 0.55 * h, 0.15 * h, 0.51 * h);
}
async function exportScene(scene, file) {
  const buf = await new GLTFExporter().parseAsync(scene, { binary: true });
  writeFileSync("prototype/park-3d/assets/" + file, Buffer.from(buf));
}
const scene = new T.Group();
const gate = new T.Group();
gate.position.set(-0.5, 0, 17);
gate.rotation.y = PI;
scene.add(gate);
for (const x of [-2.4, 1.4]) {
  disc(wood, x, 2.15, -3.8, 0.43, 4.3, 0.32);
  for (const y of [0.6, 3.5, 4]) disc(cream, x, y, -3.8, 0.46, 0.22);
}
box(bark, -0.5, 4.25, -3.8, 6.3, 1.15, 0.69);
for (let i = -4; i <= 4; i++) {
  const x = i * 0.68 - 0.5;
  rod(i % 2 ? cream : gold, [x - 0.27, 4.53, -4.18], [x, 3.99, -4.18], 0.075);
  rod(i % 2 ? cream : gold, [x + 0.27, 4.53, -4.18], [x, 3.99, -4.18], 0.075);
}
// Thatched lookout with a winding stair and striped pennant.
const tx = 2.85,
  tz = 2.05;
for (let i = 0; i < 8; i++) {
  const a = (tau * i) / 8,
    x = tx + 1.58 * sin(a),
    z = tz + 1.58 * cos(a);
  disc(bark, x, 3.3, z, 0.16, 6.6);
  rod(wood, [x, 1.1, z], [tx + 1.58 * sin(a + PI / 4), 3.9, tz + 1.58 * cos(a + PI / 4)], 0.095);
}
for (let i = 0; i < 24; i++)
  box(wood, tx + 0.8 * sin(i * 0.35), i * 0.18 + 0.13, tz + 0.8 * cos(i * 0.35), 0.41, 0.16, 1.56, i * 0.35);
disc(wood, tx, 4.43, tz, 2.27, 0.34);
disc(gold, tx, 6.96, tz, 2.86, 1.17, 1.61);
disc(0xb57732, tx, 7.96, tz, 1.95, 1.13, 0.08);
disc(bark, tx, 8.73, tz, 0.06, 2);
box(0xf45c28, tx + 0.64, 9.33, tz, 1.26, 0.66, 0.09);

// Spotted giraffe landmark beside the gate.
ball(gold, -4.3, 2.55, -1.5, 1, 1.16, 1.69);
for (const x of [-4.78, -3.84]) for (const z of [-2.23, -0.74]) disc(gold, x, 1.15, z, 0.15, 2.3, 0.25);
rod(gold, [-4.3, 2.52, -2.4], [-4.3, 7.23, -3.6], 0.65, 0.34);
for (let i = 0; i < 6; i++)
  ball(0x995126, -4.3 + (i % 2 ? 0.19 : -0.19), 3.38 + i * 0.61, -3.18 - i * 0.12, 0.29, 0.29, 0.23);
ball(gold, -4.3, 7.25, -3.75, 0.67, 0.64, 0.96);
ball(cream, -4.3, 7.06, -4.42, 0.58, 0.38, 0.56);
for (const d of [-1, 1]) {
  const x = -4.3 + d * 0.32;
  disc(bark, x, 7.98, -3.5, 0.08, 0.71);
  ball(wood, x, 8.36, -3.5, 0.15, 0.15, 0.15);
  ball(0x302318, -4.3 + d * 0.46, 7.47, -4.27, 0.105, 0.13, 0.12);
  ball(gold, -4.3 + d * 0.69, 7.67, -3.42, 0.37, 0.16, 0.2);
}
batch(gate, "SavannaGate");
// Both views use this gate and path. The station connects at local +Z.
box(0xe2b978, 0, 0.047, 18, 3.6, 0.11, 14);
function rail(x, z, endX, endZ, n) {
  for (let i = 0; i <= n; i++) {
    const px = x + ((endX - x) * i) / n,
      pz = z + ((endZ - z) * i) / n;
    disc(bark, px, 0.7, pz, 0.13, 1.4);
    disc(cream, px, 1.36, pz, 0.15, 0.12);
  }
  for (const h of [0.56, 1.14]) rod(wood, [x, h, z], [endX, h, endZ], 0.1);
}
rail(-25, -21, 25, -21, 20);
for (const x of [-25, 25]) rail(x, -21, x, 21, 17);
rail(-25, 21, -2, 21, 10);
rail(2, 21, 25, 21, 10);
batch(scene, "SavannaBoundary");

const entry = new T.Group();
entry.name = "CAM__savanna__entry";
entry.position.set(0, 1.79, 10);
scene.add(entry);
disc(0xc7a858, 0, -0.23, 0, 110, 0.43, 110, 96);
for (let i = 0; i < 50; i++) {
  const a = i * 2.4,
    r = 42 + rnd() * 30;
  ball(i % 2 ? 0xb97947 : 0xb69558, r * sin(a), -1, r * cos(a), 10 + rnd() * 11, 4 + rnd() * 8, 13);
}
// Keep interior-only vegetation beyond the shared fence and entrance.
function outsideRange(a, r, margin) {
  const edge = Math.min((26 + margin) / Math.abs(sin(a)), (21.5 + margin) / Math.abs(cos(a)));
  return Math.max(r, edge, cos(a) > 0.95 ? 26 + margin : 0);
}
for (let i = 0; i < 40; i++) {
  const a = i * 2.4,
    r = outsideRange(a, 23 + rnd() * 22, 4);
  acacia(r * sin(a), r * cos(a), 4 + rnd() * 5);
}
for (let i = 0; i < 170; i++) {
  const a = i * 2.4,
    r = outsideRange(a, 19 + rnd() * 16, 2);
  ball(i % 3 ? 0x989736 : 0x748334, r * sin(a), 0.32, r * cos(a), 0.8 + rnd(), 0.45 + rnd(), 1);
}
batch(scene, "SavannaBackdrop");
// Dusty trails around the pool give way to yellow-green pasture.
const grass = new T.PlaneGeometry(52, 43, 80, 66).rotateX(-PI / 2);
add(grass, 0xcfaa5a, 0, -0.002, 0);
const { position, color } = grass.attributes;
const tint = new T.Color(),
  olive = new T.Color(0xa8a849),
  sand = new T.Color(0xedc876);
for (let i = 0; i < position.count; i++) {
  const x = position.getX(i),
    z = position.getZ(i);
  const patch = sin(x * 0.91 + cos(z * 1.52)) + cos(z * 1.6 + sin(x * 0.6)) + 0.5 * sin(5 * x + 3 * z);
  const green = T.MathUtils.smoothstep(Math.hypot(x, z) + patch * 1.35, 6, 21);
  tint
    .copy(sand)
    .lerp(olive, green)
    .multiplyScalar(0.9 + 0.085 * patch + 0.09 * sin(i * 117));
  color.setXYZ(i, tint.r, tint.g, tint.b);
}
for (const [x, z, h] of [
  [-9, -17, 5.6],
  [12, -17, 5.7],
  [19, 5, 6],
  [-20, 9, 5.7],
  [10, 17, 5.2],
])
  acacia(x, z, h);
for (let i = 0; i < 800; i++) {
  const a = i * 2.4,
    r = 12.4 + rnd() * 10,
    x = r * sin(a),
    z = r * cos(a);
  if (Math.abs(z) > 21 || (z > 11 && Math.abs(x) < 2)) continue;
  for (let j = -1; j < 2; j++) {
    const g = new T.CylinderGeometry(0, 0.074, 0.18 + rnd() * 0.39, 3, 1, true).rotateZ(j * 0.54);
    add(g, [0xb8a239, 0xe6c15b, 0x9d9b37][j + 1], x + j * 0.095, 0.12, z);
  }
}
batch(scene, "SavannaHills");
// 3.3 metre circular timber walkway with an opening to the entrance path.
for (let i = 0; i < 160; i++) {
  const a = (i * tau) / 160;
  box([0xc78a52, 0xd49a62, 0xd7a46c, 0xbf874f][i % 4], 10 * sin(a), 0.08, 10 * cos(a), 0.455, 0.16, 3.32, a);
  if (i % 4) continue;
  for (const r of [8.4, 11.6]) {
    const at = (b, h) => [r * sin(b), h, r * cos(b)];
    if (r > 10 && i === 0) continue;
    disc(bark, ...at(a, 0.62), 0.088, 1.24);
    disc(cream, ...at(a, 1.17), 0.098, 0.09);
    if (r > 10 && i === 156) continue;
    for (const h of [0.54, 1.04])
      rod(h === 0.54 ? 0xdaac6b : wood, at(a, h), at(a + tau / 40, h), h === 0.54 ? 0.034 : 0.062);
  }
}
// Lion ledge, moat-side boulders and the central watering hole.
disc(0xbb7748, -10, 0.245, 13, 3.5, 0.55, 3, 9);
for (let i = 0; i < 12; i++) {
  const a = (i * PI) / 12 + 0.56;
  ball(i % 2 ? 0xac6b42 : 0xc98350, -10 + 3.2 * cos(a), 0.39, 13 + 2.8 * sin(a), 1, 1 + rnd() * 1.6, 1.2);
}
for (let i = 0; i < 24; i++) {
  const a = (i * tau) / 24;
  const at = (b, h) => [-10 + 4 * cos(b), h, 13 + 4 * sin(b)];
  disc(bark, ...at(a, 0.67), 0.085, 1.34);
  for (const y of [0.5, 1.18]) rod(wood, at(a, y), at(a + tau / 24, y), 0.053);
}
for (let i = 0; i < 40; i++) {
  const a = i * 2.4,
    r = 5.1 + rnd() * 0.55;
  if (sin(a) < -0.44) continue;
  const x = 0.95 + r * sin(a),
    z = 0.85 * r * cos(a);
  ball(i % 2 ? 0xaf7547 : 0xe0b476, x, 0.09, z, 0.26 + rnd() * 0.44, 0.12 + rnd() * 0.4, 0.48);
  if (i % 2)
    for (let j = 0; j < 6; j++)
      rod(0x889039, [x, 0, z], [x + rnd() - 0.5, 0.5 + rnd() * 0.7, z + rnd() - 0.5], 0.062, 0.01);
}
batch(scene, "SavannaBoardwalk");
disc(0x328d98, 0.95, 0.012, 0, 5.3, 0.05, 5.3, 64);
batch(scene, "WATER__watering_hole");
scene.children.at(-1).scale.z = 0.85;
await exportScene(scene, "interiors/savanna.glb");
