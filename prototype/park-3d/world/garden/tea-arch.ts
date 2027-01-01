import * as T from "three";
import { Model, gold, ivory, rose, mint, PI, sin, cos } from "../realm/kit";

export function teaArch(root: T.Group) {
  const biscuits = new Model();
  for (const side of [-1, 1]) {
    const x = side * 3.6;
    for (const [z, r, c] of [
      [0, 0.98, ivory],
      [-0.22, 1.06, 0xc27036],
      [0.22, 1.06, 0xe39245],
    ]) {
      biscuits.add(
        new T.CylinderGeometry(r, r, 0.24, 20).rotateX(PI / 2),
        c,
        x,
        5.63,
        z,
      );
    }
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5;
      biscuits.oval(
        0x70352b,
        x + 0.82 * cos(a),
        5.63 + 0.82 * sin(a),
        0.35,
        0.082,
      );
    }
    biscuits.oval(side > 0 ? mint : rose, x, 5.63, 0.39, 0.55, 0.55, 0.1, 1);
    for (const dx of [-0.19, 0.19])
      biscuits.oval(ivory, x + dx, 5.77, 0.48, 0.074, 0.13, 0.046, 1);
    biscuits.rod(
      gold,
      new T.Vector3(x, 4.3, 0),
      new T.Vector3(x, 5.1, 0),
      0.14,
    );
  }
  const arch = biscuits.finish(root, "Tea biscuits");
  arch.position.set(78, 0, 25.6);
}
