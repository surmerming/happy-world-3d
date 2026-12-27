import { quality } from "../../core/quality";
/* 植被低模几何：garden 园区的多喷簇树冠与经典园区树形。 */
import * as THREE from "three";
import { garden } from "../garden";
import { mergePieces, type Piece } from "./builder";

/** 植被（顶点色 + 低模）：0 圆冠阔叶 / 1 针叶 / 2 花树 / 3 灌木 */
export function buildTreeGeometries(distant = false): THREE.BufferGeometry[] {
  const trunk = (h: number, r0: number, r1: number): THREE.BufferGeometry =>
    new THREE.CylinderGeometry(r1, r0, h, 7).translate(0, h / 2, 0);

  if (garden) {
    const sprays = distant || quality === "low" ? 0 : quality === "medium" ? 1 : 3;
    // Overlapping sprays break up silhouettes without alpha-tested leaf cards.
    function crown(colors: string[], habit: "pine" | "oak" | "acacia" | "shrub") {
      const pine = habit === "pine",
        flat = habit === "acacia",
        bush = habit === "shrub";
      const parts: Piece[] = bush ? [] : [{ geo: trunk(pine ? 11 : 6, 0.43, 0.11), color: "#604329" }];
      const count = Math.ceil((bush ? 8 : pine ? 24 : 17) * (quality === "low" ? 0.48 : quality === "medium" ? 0.75 : 1));
      for (let i = 0; i < count; i++) {
        const a = 2.4 * i,
          t = i / (count - 1);
        const r = (bush ? 1.5 : flat ? 3.5 : 2.65) * (1 - t) * (0.87 + 0.13 * Math.sin(i * 13));
        const x = Math.sin(a) * r,
          z = Math.cos(a) * r;
        const y = (bush ? 0.52 : flat ? 5.6 : 3.3) + t * (bush ? 1.1 : pine ? 8 : flat ? 2.6 : 5) + 0.29 * Math.sin(3.7 * i);
        if (!bush && !pine && i < 6) {
          const start = new THREE.Vector3(0, flat ? 3.4 : 1.9, 0),
            end = new THREE.Vector3(x, y, z);
          const branch = new THREE.CylinderGeometry(0.09, 0.23, start.distanceTo(end), 5, 1, true);
          branch.applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize()),
          );
          parts.push({ geo: branch, color: "#765337", pos: start.lerp(end, 0.5).toArray() });
        }
        const canopy = new THREE.IcosahedronGeometry(1, 0);
        const { position, normal } = canopy.attributes;
        for (let n = 0; n < position.count; n++) {
          const v = new THREE.Vector3().fromBufferAttribute(position, n);
          const soft = new THREE.Vector3().fromBufferAttribute(normal, n).lerp(v, 0.72).normalize();
          normal.setXYZ(n, soft.x, soft.y, soft.z);
          v.multiplyScalar(1 + 0.19 * Math.sin(v.x * 17 + v.y * 29 + v.z * 13 + i * 7));
          position.setXYZ(n, v.x, v.y, v.z);
        }
        const w = (bush ? 0.84 : pine ? 1.92 - t : flat ? 1.81 : 1.51) * (1 + 0.18 * Math.cos(i * 7));
        const color = colors[Math.floor(t * (colors.length - 0.01))];
        parts.push({
          geo: canopy,
          pos: [x, y, z],
          color,
          rot: [0, a, pine ? -0.39 : 0.15 * Math.sin(i)],
          scale: [w * (flat ? 1.22 : 1), pine ? 0.86 : flat ? 0.9 : w * 0.82, w * 0.91],
        });
        if (!pine) {
          for (let k = 0; k < sprays; k++) {
            const u = a + k * 2.09;
            parts.push({
              geo: new THREE.OctahedronGeometry(1),
              color: colors[Math.min(3, Math.floor(t * 3) + (k % 2))],
              pos: [x + w * 0.78 * Math.sin(u), y + w * 0.29, z + w * 0.77 * Math.cos(u)],
              rot: [0.45, u, 0.14],
              scale: [w * 0.35, w * 0.31, w * 0.57],
            });
          }
        }
      }
      return mergePieces(parts);
    }
    return [
      crown(["#264029", "#3f5e2c", "#6b813a", "#9ca747"], "oak"),
      crown(["#14392d", "#235037", "#386840", "#698847"], "pine"),
      crown(["#465525", "#64762b", "#859742", "#b2af56"], "acacia"),
      crown(["#354921", "#5b712e", "#889635", "#a5ae49"], "shrub"),
    ];
  }
  const round = mergePieces([
    { geo: trunk(3.4, 0.52, 0.36), color: "#9b7a55" },
    { geo: new THREE.IcosahedronGeometry(2.5, 1), color: "#62c06d", pos: [0, 5.3, 0], scale: [1, 0.92, 1] },
    { geo: new THREE.IcosahedronGeometry(1.8, 1), color: "#7ad282", pos: [1.55, 3.95, 0.6] },
    { geo: new THREE.IcosahedronGeometry(1.5, 1), color: "#56b264", pos: [-1.35, 4.25, -0.7] },
  ]);

  const pine = mergePieces([
    { geo: trunk(2.6, 0.44, 0.3), color: "#8d6c4b" },
    { geo: new THREE.ConeGeometry(2.25, 3.4, 9), color: "#3fa47a", pos: [0, 3.4, 0] },
    { geo: new THREE.ConeGeometry(1.75, 3.0, 9), color: "#4bb48a", pos: [0, 5.3, 0] },
    { geo: new THREE.ConeGeometry(1.22, 2.5, 9), color: "#59c39b", pos: [0, 7.05, 0] },
  ]);

  const blossom = mergePieces([
    { geo: trunk(3.2, 0.48, 0.34), color: "#a28063" },
    { geo: new THREE.IcosahedronGeometry(2.35, 1), color: "#ffa8cc", pos: [0, 5.0, 0], scale: [1, 0.9, 1] },
    { geo: new THREE.IcosahedronGeometry(1.65, 1), color: "#ffc0dc", pos: [1.45, 3.85, 0.5] },
    { geo: new THREE.IcosahedronGeometry(1.35, 1), color: "#ff92be", pos: [-1.25, 4.05, -0.55] },
  ]);

  const bush = mergePieces([
    { geo: new THREE.IcosahedronGeometry(1.15, 1), color: "#6ac878", pos: [0, 0.88, 0], scale: [1.12, 0.86, 1.05] },
    { geo: new THREE.IcosahedronGeometry(0.84, 1), color: "#82d98a", pos: [0.92, 0.66, 0.32] },
    { geo: new THREE.IcosahedronGeometry(0.72, 1), color: "#5cbb6b", pos: [-0.86, 0.56, -0.28] },
  ]);

  return [round, pine, blossom, bush];
}
