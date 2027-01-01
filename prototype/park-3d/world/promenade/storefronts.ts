import * as T from "three";
import { shops } from "../../interiors/walk/shops";
import { Parts } from "../garden/parts";

const cream = 0xffe4ae,
  brass = 0xe9a342,
  walnut = 0x814535;

// Sample the actual facade because the twelve buildings have different setbacks.
export function storefronts(root: T.Group) {
  const market = root.getObjectByName("ENV__market");
  if (!market) return;
  market.updateWorldMatrix(true, true);
  const ray = new T.Raycaster(),
    windows = new Parts(),
    seating = new Parts();
  for (const { side, center, color, kind, door } of shops) {
    const z = 132 + center;
    ray.set(new T.Vector3(0, 2.2, z + 2), new T.Vector3(side, 0, 0));
    const hit = ray.intersectObject(market, true)[0];
    if (!hit) continue;
    const wall = hit.point.x;
    for (const dz of [-4, 0, 4]) {
      const x = wall - side * 0.23;
      const entry = Math.abs(z + dz - 132 - door) < 1.6;
      windows.box(entry ? color : 0x315962, x, 2.42, z + dz, 0.14, 3.45, 2.82);
      for (const offset of [-1.43, 1.43])
        windows.box(
          cream,
          x - side * 0.12,
          2.3,
          z + dz + offset,
          0.19,
          3.95,
          0.13,
        );
      windows.box(color, x - side * 0.16, 3.88, z + dz, 0.22, 0.61, 3);
      windows.box(brass, x - side * 0.19, 3.51, z + dz, 0.22, 0.1, 3);
      if (entry) {
        windows.box(cream, x - side * 0.15, 1.91, z + dz, 0.12, 3.1, 0.08);
        for (const k of [-1, 1])
          windows.box(
            brass,
            x - side * 0.28,
            1.65,
            z + dz + k * 0.23,
            0.12,
            0.6,
            0.08,
          );
        continue;
      }
      windows.box(walnut, x - side * 0.25, 1.17, z + dz, 0.56, 0.44, 2.94);
      for (let k = -3; k <= 3; k++) {
        const u = z + dz + k * 0.37;
        windows.add(
          new T.IcosahedronGeometry(0.28),
          k % 2 ? 0x64914e : 0x96b84d,
          x - side * 0.4,
          1.44,
          u,
        );
        windows.add(
          new T.IcosahedronGeometry(0.155),
          [0xff8579, cream, brass][(k + 3) % 3],
          x - side * 0.48,
          1.63,
          u,
        );
      }
      for (const k of [-1, 0, 1]) {
        const a = x - side * 0.125,
          b = z + dz + k * 0.78,
          c = [brass, 0xfa9c98, 0x6ed3bf][k + 1];
        if (kind === "book")
          windows.box(c, a, 2.26, b, 0.24, 0.86 + 0.22 * k, 0.62);
        else if (kind === "post" || kind === "gift") {
          windows.box(
            kind === "post" ? cream : c,
            a,
            2.26,
            b,
            0.22,
            0.54,
            0.67,
          );
          windows.box(brass, a - side * 0.13, 2.26, b, 0.04, 0.49, 0.11);
        } else if (kind === "bread")
          windows.add(
            new T.IcosahedronGeometry(0.33, 1).scale(1, 0.62, 1.16),
            brass,
            a,
            2.22,
            b,
          );
        else if (kind === "balloon" || kind === "candy") {
          windows.drum(cream, a, 2.19, b, 0.024, 0.024, 0.74);
          windows.add(new T.IcosahedronGeometry(0.34, 1), c, a, 2.72, b);
        } else if (kind === "coffee")
          windows.drum(c, a, 2.18, b, 0.31, 0.24, 0.58);
        else if (kind === "cake" || kind === "ice") {
          windows.drum(c, a, 2.1, b, 0.38, 0.29, 0.53, 8);
          windows.add(new T.IcosahedronGeometry(0.32, 1), cream, a, 2.44, b);
          windows.add(new T.IcosahedronGeometry(0.12), 0xe5484c, a, 2.78, b);
        } else {
          windows.add(new T.IcosahedronGeometry(0.38, 1), c, a, 2.38, b);
          for (const s of [-1, 1])
            windows.add(
              new T.IcosahedronGeometry(0.15),
              cream,
              a,
              2.69,
              b + s * 0.23,
            );
        }
      }
    }
  }
  // Leave the middle of the avenue and the sliding door approaches open.
  for (const side of [-1, 1])
    for (const z of [34, 58, 84]) {
      const x = side * 6.9;
      for (const s of [-1, 1]) {
        seating.box(0x264e50, x, 0.53, z + 1.1 * s, 0.66, 0.78, 0.16);
        seating.box(0x264e50, x + side * 0.35, 1, z + 1.1 * s, 0.1, 1.45, 0.14);
        seating.drum(0xb75138, x, 0.59, z + s * 2.12, 0.55, 0.39, 0.92, 9);
        seating.add(
          new T.DodecahedronGeometry(0.72),
          0x80ac50,
          x,
          1.39,
          z + s * 2.12,
        );
      }
      for (let i = 0; i < 3; i++) {
        seating.box(walnut, x + (i - 1) * 0.29, 0.93, z, 0.26, 0.12, 3);
        seating.box(walnut, x + side * 0.39, 1.2 + i * 0.21, z, 0.12, 0.17, 3);
      }
    }
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.77,
  });
  if (windows.pieces.length) {
    const front = windows.mesh(mat);
    front.name = "ENV__displayWindows";
    front.userData.gateProp = true; // Walk mode supplies its own moving doors and merchandise.
    root.add(front);
  }
  const benches = seating.mesh(mat);
  benches.name = "ENV__avenueSeats";
  root.add(benches);
}
