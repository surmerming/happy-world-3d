/* 程序化几何拼装：顶点色着色、单部件变换与多部件合并。 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type Piece = {
  geo: THREE.BufferGeometry;
  color: string;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
};

export function colorize(geo: THREE.BufferGeometry, color: string): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  const c = new THREE.Color(color);
  const count = g.getAttribute("position").count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return g;
}

export function compose(piece: Piece): THREE.BufferGeometry {
  const g = colorize(piece.geo, piece.color);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...(piece.rot ?? [0, 0, 0])));
  const s = piece.scale ? new THREE.Vector3(...piece.scale) : new THREE.Vector3(1, 1, 1);
  const p = piece.pos ? new THREE.Vector3(...piece.pos) : new THREE.Vector3();
  m.compose(p, q, s);
  g.applyMatrix4(m);
  return g;
}

export function mergePieces(pieces: Piece[]): THREE.BufferGeometry {
  const merged = mergeGeometries(pieces.map(compose), false);
  if (!merged) throw new Error("geometry merge failed");
  merged.computeBoundingSphere();
  return merged;
}