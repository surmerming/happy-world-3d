import * as T from "three";
import { Parts } from "../garden/parts";
export const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const { cos, sin, PI } = Math;
export const gold = 0xffc462,
  ivory = 0xfff3d5,
  mint = 0x51d8bd,
  rose = 0xff708b,
  teal = 0x167a86,
  ink = 0x292440;
export class Model extends Parts {
  oval(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    detail = 0,
  ) {
    this.add(new T.IcosahedronGeometry(1, detail).scale(w, h, d), c, x, y, z);
  }
  ring(
    c: number,
    x: number,
    y: number,
    z: number,
    r: number,
    b: number,
    flat = true,
  ) {
    this.add(
      new T.TorusGeometry(r, b, 6, 36).rotateX(flat ? PI / 2 : 0),
      c,
      x,
      y,
      z,
    );
  }
  line(c: number, r: number, ...points: number[][]) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => v(p[0], p[1], p[2]))),
        points.length * 4,
        r,
        6,
      ),
      c,
      0,
      0,
      0,
    );
  }
  finish(parent: T.Object3D, name: string, lit = false) {
    const m = this.mesh(
      lit
        ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
    );
    m.name = name;
    m.castShadow = !lit;
    parent.add(m);
    return m;
  }
}
export function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
export function pathData(root: T.Group): number[][][] {
  return JSON.parse(root.getObjectByName("ENV__roads")!.userData.paths);
}
