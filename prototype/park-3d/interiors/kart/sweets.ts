import * as T from "three";
import { Parts } from "../../world/garden/parts";
import { quality } from "../../core/quality";

// A shared infield landmark for the map and the driving camera.
export function sweets(root: T.Group) {
  const m = new Parts(),
    cream = 0xffefcc,
    berry = 0xf64a79,
    mint = 0x36c2aa;
  const low = quality === "low";
  const n = low ? 12 : 24;
  for (const [x, z, size, layers] of [
    [-10, 5, 3.1, 2],
    [5, 6, 2.75, 1],
    [0, -1, 3.75, 3],
  ]) {
    let r = size;
    for (let i = 0; i < layers; i++) {
      const y = i * 1.58;
      const c = [berry, mint, 0xffae31][(layers + i) % 3];
      m.drum(c, x, y + 0.33, z, r, r - 0.26, 0.72, n);
      m.drum(cream, x, y + 0.79, z, r - 0.14, r - 0.14, 0.26, n);
      m.drum(c, x, y + 1.25, z, r - 0.26, r, 0.68, n);
      for (const dy of [0.62, 0.96])
        m.add(
          new T.TorusGeometry(r - 0.12, 0.13, 5, n).rotateX(Math.PI / 2),
          c,
          x,
          y + dy,
          z,
        );
      r *= 0.85;
    }
    const y = layers * 1.58;
    const wheel = new Parts();
    wheel.drum(cream, 0, 1.15, 0, 0.14, 0.14, 2.4, 8);
    wheel.add(
      new T.CylinderGeometry(1.44, 1.44, 0.49, n).rotateX(Math.PI / 2),
      cream,
      0,
      3,
      0,
    );
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const spiral = new T.Shape();
        for (let j = 0; j <= 12; j++) {
          const u = (j <= 6 ? j : 12 - j) / 6,
            a = (k * Math.PI) / 3 + u * 0.92 + (j > 6 ? 0.55 : 0);
          const x = u * 1.4 * Math.cos(a),
            y = u * 1.4 * Math.sin(a);
          if (!j) spiral.moveTo(x, y);
          else spiral.lineTo(x, y);
        }
        wheel.add(
          new T.ShapeGeometry(spiral).rotateY(s < 0 ? Math.PI : 0),
          layers === 2 ? mint : berry,
          0,
          3,
          s * 0.253,
        );
      }
    }
    for (const g of wheel.pieces)
      m.pieces.push(g.rotateY(x * 0.08).translate(x, y, z));
  }
  const mesh = m.mesh(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.63 }),
  );
  mesh.name = "Kart macarons";
  root.add(mesh);
}
