import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const assets = new URL("../../prototype/park-3d/assets/", import.meta.url);
const config = JSON.parse(readFileSync(new URL("facilities.json", assets), "utf8"));
let bytes = 0,
  triangles = 0;
for (const [id, venue] of Object.entries(config.interiors)) {
  const data = readFileSync(new URL(venue.glb, assets));
  assert.equal(data.toString("ascii", 0, 4), "glTF", id);
  assert.equal(data.readUInt32LE(8), data.length, id);
  const gltf = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
  const names = new Set(gltf.nodes.map((n) => n.name));
  const nodes = [...Object.values(venue.cameras), ...(venue.hotspots ?? []).filter((h) => !h.at).map((h) => "HOTSPOT__" + h.id)];
  for (const key of nodes) assert(names.has(key), id + " missing " + key);
  for (const mesh of gltf.meshes) {
    for (const prim of mesh.primitives) {
      const position = gltf.accessors[prim.attributes.POSITION];
      assert([...position.min, ...position.max].every(Number.isFinite), id);
      const count = prim.indices === undefined ? position.count : gltf.accessors[prim.indices].count;
      assert(count > 0 && count % 3 === 0, id);
      triangles += count / 3;
    }
  }
  bytes += data.length;
}
console.log({ venues: Object.keys(config.interiors).length, bytes, triangles });
