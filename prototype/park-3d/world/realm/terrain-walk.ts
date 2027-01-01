import * as T from "three";
import { v } from "./kit";

// Height and obstruction grids are built once on the first walk. Rasterise
// in world space so a terrace, vertical wall or stream is not a flat disc.
export function terrainWalk(root: T.Group) {
  const width = 460,
    size = width * 360;
  const ground = new Float32Array(size).fill(-99),
    block = new Uint8Array(size);
  const a = v(0, 0, 0),
    b = a.clone(),
    c = a.clone();
  const at = (x: number, z: number) =>
    (Math.round(z) + 180) * width + Math.round(x) + 230;
  root.updateWorldMatrix(true, true);
  root.traverseVisible((o) => {
    if (
      !(o instanceof T.Mesh) ||
      o instanceof T.InstancedMesh ||
      !/^ENV__|^POI__|^TRACK__|^Estuary |^LAKE__/.test(o.name) ||
      /roads|guests|promenade|spray|districtLights/.test(o.name)
    )
      return;
    const land = o.name === "ENV__terrain";
    const wet = /Estuary|LAKE__|meltwater|rapids/.test(o.name);
    const g = o.geometry,
      p = g.attributes.position,
      idx = g.index;
    const read = (out: T.Vector3, i: number) =>
      out
        .fromBufferAttribute(p, idx ? idx.getX(i) : i)
        .applyMatrix4(o.matrixWorld);
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      read(a, i);
      read(b, i + 1);
      read(c, i + 2);
      if (
        !land &&
        !wet &&
        (Math.min(a.y, b.y, c.y) > 2.7 || Math.max(a.y, b.y, c.y) < 0.44)
      )
        continue;
      const x0 = Math.max(-218, Math.floor(Math.min(a.x, b.x, c.x))),
        x1 = Math.min(218, Math.ceil(Math.max(a.x, b.x, c.x)));
      const z0 = Math.max(-166, Math.floor(Math.min(a.z, b.z, c.z))),
        z1 = Math.min(166, Math.ceil(Math.max(a.z, b.z, c.z)));
      const dx = b.x - a.x,
        dz = b.z - a.z,
        ex = c.x - a.x,
        ez = c.z - a.z,
        det = dx * ez - dz * ex;
      for (let z = z0; z <= z1; z++)
        for (let x = x0; x <= x1; x++) {
          const key = at(x, z);
          if (!land && (x1 - x0 <= 2 || z1 - z0 <= 2)) {
            block[key] = 1;
            continue;
          }
          if (Math.abs(det) < 1e-6) continue;
          const u = ((x - a.x) * ez - (z - a.z) * ex) / det,
            w = ((z - a.z) * dx - (x - a.x) * dz) / det;
          if (u < 0 || w < 0 || u + w > 1) continue;
          const h = a.y + u * (b.y - a.y) + w * (c.y - a.y);
          if (land) ground[key] = Math.max(ground[key], h);
          else if (wet || (h > 0.4 && h < 2.7)) block[key] = 1;
        }
    }
  });
  return (x: number, z: number) => {
    const k = at(x, z),
      h = ground[k];
    if (
      Math.abs(x) > 212 ||
      Math.abs(z) > 165 ||
      h < -0.05 ||
      block[k] ||
      block[k - 1] ||
      block[k + 1] ||
      block[k - width] ||
      block[k + width]
    )
      return null;
    return h + 0.16;
  };
}
