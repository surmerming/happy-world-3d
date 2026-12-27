// Run from the repository root with node scripts/park/check_garden.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";

const assets = new URL("../../prototype/park-3d/assets/", import.meta.url);
const config = JSON.parse(
  readFileSync(new URL("facilities.json", assets), "utf8"),
);
const data = readFileSync(new URL("garden.glb", assets));
assert.equal(data.readUInt32LE(8), data.length);
const gltf = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
const nodes = new Map(gltf.nodes.map((n) => [n.name, n]));
for (const { id } of config.facilities) {
  assert(nodes.has("anchor_" + id), id);
  assert(nodes.has("POI__" + id), id);
}
for (const { id } of config.stations) assert(nodes.has("STATION__" + id), id);
assert(nodes.has("RIDE__car"));
assert(nodes.has("ENV__glazing"));
assert(nodes.has("ENV__bamboo"));
const trees = JSON.parse(nodes.get("SCATTER__trees").extras.items);
assert(trees.length > 0);
for (const [, x, , z] of trees) {
  assert(
    !(x > 42 && x < 70 && z > 72 && z < 86),
    "Tree inside cinema entrance",
  );
}
assert(nodes.has("RIDE__roundabout"));
for (const [prefix, count] of [
  ["PONY__", 10],
  ["CUP__", 6],
  ["MINI__", 4],
]) {
  assert.equal(
    [...nodes.keys()].filter((name) => name.startsWith(prefix)).length,
    count,
    prefix,
  );
}
assert.equal(
  [...nodes.keys()].filter((name) => name.startsWith("RAFT__")).length,
  5,
);
function route(name, key) {
  const points = JSON.parse(nodes.get(name).extras[key]).map(
    (p) => new THREE.Vector3(...p),
  );
  assert(points.length > 12);
  const path = new THREE.CatmullRomCurve3(points, true);
  path.arcLengthDivisions = 1500;
  return path;
}
const rail = route("TRACK__train_loop", "track_points");
const coaster = route("POI__jungle_coaster", "route");
const circuit = route("POI__kids_driving_school", "circuit");
assert(circuit.getLength() > 70);
const samples = rail.getSpacedPoints(3000);
for (const p of samples) {
  if (Math.abs(p.x) < 34 && p.z > 0)
    assert(
      p.z > 107 && p.z < 120,
      "Rail intersects the entrance or a storefront",
    );
}
for (const { id } of config.stations) {
  const anchor = new THREE.Vector3(...nodes.get("STATION__" + id).translation);
  assert(
    samples.some((p) => p.distanceTo(anchor) < 0.5),
    id + " is off the rail loop",
  );
}
for (let k = 0; k < 1000; k++) {
  const u = k / 1000;
  const direction = coaster.getTangentAt(u);
  assert(Math.abs(direction.y) < 0.9999);
  assert(coaster.getPointAt(u).y > 2);
}
const triangles = gltf.meshes
  .flatMap((m) => m.primitives)
  .reduce((total, p) => total + gltf.accessors[p.indices].count / 3, 0);
console.log({
  facilities: config.facilities.length,
  stations: config.stations.length,
  triangles,
  bytes: data.length,
});

// Road centerlines use Blender XY. The lake promenade connects all four
// districts and the main avenue connects the entrance forecourt to the lake.
assert(nodes.has("ENV__snow_tunnel"));
assert(nodes.has("ENV__polar_entry"));
const lanes = JSON.parse(nodes.get("ENV__roads").extras.paths);
const circle = Array.from({ length: 181 }, (_, i) => [
  49 * Math.cos((Math.PI * i) / 90),
  12 + 33 * Math.sin((Math.PI * i) / 90),
]);
const avenue = Array.from({ length: 95 }, (_, i) => [0, -106 + i]);
const connected = new Set([circle, avenue]);
const touches = (a, b, d) =>
  a.some(([x, y]) => b.some(([u, v]) => Math.hypot(x - u, y - v) < d));
for (let i = 0; i < lanes.length; i++) {
  for (const line of lanes) {
    if (connected.has(line)) continue;
    if (
      line.some(([x, y]) => Math.abs(x) < 14 && y >= -110 && y <= -18) ||
      [...connected].some((other) =>
        touches(line, other, other === circle ? 8 : 3.8),
      )
    )
      connected.add(line);
  }
}
for (const [i, path] of lanes.entries())
  assert(connected.has(path), "Detached walkway " + i);
for (const { id } of config.stations) {
  const [x, , z] = nodes.get("STATION__" + id).translation;
  const k = samples.reduce(
    (best, p, i) =>
      Math.hypot(x - p.x, z - p.z) <
      Math.hypot(x - samples[best].x, z - samples[best].z)
        ? i
        : best,
    0,
  );
  const t = (k / 3000 - 11.4 / rail.getLength() + 1) % 1;
  const center = rail.getPointAt(t);
  const dir = rail.getTangentAt(t);
  const exit = [center.x + dir.z * 5.12, -center.z + dir.x * 5.12];
  assert(
    lanes.some((line) => touches([exit], line, 1.1)),
    id + " has no platform path",
  );
}
console.log("Connected paths:", lanes.length);
