import * as T from "three";
import { Model, v, sin, cos, PI } from "../realm/kit";
import { quality } from "../../core/quality";

// Local coordinates on the preview's sand bed, outside the tool stations.
export function digCamp(site: T.Group) {
  const m = new Model();
  for (const side of [-1, 1]) {
    const start = m.pieces.length;
    const x = side * 10.2,
      z = 12.9;
    m.oval(0xc0824b, x, 0.18, z, 2.45, 0.3, 1.66, 1);
    for (let i = 0; i < 16; i++) {
      const a = (i * PI) / 8;
      m.oval(
        i % 2 ? 0xc69655 : 0xa97744,
        x + 2 * cos(a),
        0.4,
        z + 1.25 * sin(a),
        0.46,
        0.32,
        0.4,
      );
    }
    for (const [dx, dz, r] of [
      [-0.87, 0.03, 0.63],
      [0.35, -0.43, 0.8],
      [0.72, 0.59, 0.51],
    ]) {
      const y = 0.36 + r;
      m.oval(
        0xffedbe,
        x + dx,
        y,
        z + dz,
        r,
        r * 1.29,
        r,
        quality === "low" ? 1 : 2,
      );
      for (let k = 0; k < 9; k++) {
        const a = k * 2.4,
          h = 0.75 * cos(k * 7),
          w = r * Math.sqrt(1 - (h / 1.29) ** 2);
        m.oval(
          side < 0 ? 0x578e78 : 0xbf6738,
          x + dx + w * cos(a),
          y + h * r,
          z + dz + w * sin(a),
          r * 0.135,
        );
      }
    }
    for (const [u, b] of [
      [13.7, 11.5],
      [12.6, 12.7],
      [8, 12.6],
    ]) {
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4,
          h = 1.65 + 0.55 * cos(k * 13),
          base = v(u * side, 0.15, b);
        const frond = new T.OctahedronGeometry(1)
          .scale(0.33, h * 0.7, 0.09)
          .rotateX(0.8)
          .rotateY(a);
        m.add(
          frond,
          k % 2 ? 0x39855a : 0x79b53c,
          base.x + 0.45 * h * sin(a),
          base.y + 0.42 * h,
          base.z + 0.45 * h * cos(a),
        );
      }
    }
    // The east–west walk runs across the front of the sand bed.
    for (const g of m.pieces.slice(start))
      g.translate(-x, -0.14, -z)
        .scale(0.68, 0.68, 0.68)
        .translate(side * 8.35, 0.14, 7.95);
  }
  m.finish(site, "Excavation nests");
}
