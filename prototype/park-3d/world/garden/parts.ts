import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
// Bake each rigid assembly into one draw call.
export class Parts {
  pieces: T.BufferGeometry[] = [];
  add(g: T.BufferGeometry, c: number, x: number, y: number, z: number) {
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute("uv");
    const color = new T.Color(c),
      data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    this.pieces.push(g.translate(x, y, z));
  }
  box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    this.add(new T.BoxGeometry(w, h, d).rotateX(tilt), c, x, y, z);
  }
  drum(
    c: number,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
    n = 24,
  ) {
    this.add(new T.CylinderGeometry(top, bottom, h, n), c, x, y, z);
  }
  rod(c: number, a: T.Vector3, b: T.Vector3, r: number) {
    const d = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    this.add(
      new T.CylinderGeometry(r, r, d.length(), 6).applyQuaternion(
        new T.Quaternion().setFromUnitVectors(v(0, 1, 0), d.normalize()),
      ),
      c,
      mid.x,
      mid.y,
      mid.z,
    );
  }
  mesh(mat: T.Material) {
    const mesh = new T.Mesh(mergeGeometries(this.pieces), mat);
    mesh.castShadow = mesh.receiveShadow = true;
    this.pieces = [];
    return mesh;
  }
}

