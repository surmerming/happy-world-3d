import { clearing } from "./treehouse";
import * as T from "three";

// Extra height above the original garden.glb station datum, in park metres.
export const RIDGE_RISE = 12;
const smooth = T.MathUtils.smoothstep;

function rise(name: string, x: number, y: number, z: number) {
  if ((name === "ENV__terrain" || name === "ENV__crags") && x < -180 && y >= 0) {
    const shore = Math.hypot((x + 196) / 7, (z + 34) / 10);
    return -y * (1 - smooth(shore, .88, 1.34));
  }
  if (name === "ENV__terrain" && y > 0 && x > 165) return -y * clearing(x,z);
  if (name === "POI__polar_world") {
    // Keep the waterfall lips, whale pedestal and river channel in place.
    return 7 * smooth(y, 21, 46) * smooth(-x, 24, 39) * smooth(-z, 77, 94);
  }
  if (name === "ENV__snow_ridge") return RIDGE_RISE * smooth(y, 8, 25);
  // Fade down to the level track bed and the cutaway edge of the island.
  const ridge = smooth(-z, 116, 138) * (1 - smooth(Math.abs(x), 108, 159));
  const peaks =
    1 + 0.12 * Math.sin(x * 0.13) + 0.07 * Math.sin(x * 0.28 + z * 0.22);
  return RIDGE_RISE * ridge * smooth(y, 0.5, 16) * peaks;
}

export function raiseMountains(root: T.Group, trees: number[][]) {
  const pt = new T.Vector3();
  for (const name of [
    "ENV__terrain",
    "ENV__crags",
    "ENV__snow_ridge",
    "POI__polar_world",
  ]) {
    root.getObjectByName(name)?.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const geometry = obj.geometry as T.BufferGeometry;
      const positions = geometry.getAttribute("position");
      const inverse = obj.matrixWorld.clone().invert();
      for (let i = 0; i < positions.count; i++) {
        pt.fromBufferAttribute(positions, i).applyMatrix4(obj.matrixWorld);
        // The estuary cut left one isolated crag suspended above the ferry.
        // Move its entire vertex cluster back onto the north bank.
        if (name === "ENV__crags" && Math.abs(pt.x + 193) < 4 &&
            Math.abs(pt.z - 41) < 4 && pt.y > 4) {
          pt.add(new T.Vector3(2, -4.8, -11)).applyMatrix4(inverse);
          positions.setXYZ(i, pt.x, pt.y, pt.z);
          continue;
        }
        const dy = rise(name, pt.x, pt.y, pt.z);
        // Recess the cliff toe beside the western approach, leaving the peak intact.
        const inset = name === "POI__polar_world" && pt.x < -65
          ? (-65 - pt.x) * (1 - smooth(Math.abs(pt.z + 78), 4, 12)) * (1 - smooth(pt.y, 4, 12))
          : 0;
        if (!dy && !inset) continue;
        pt.x += inset;
        pt.y += dy;
        pt.applyMatrix4(inverse);
        positions.setXYZ(i, pt.x, pt.y, pt.z);
      }
      positions.needsUpdate = true;
      geometry.computeVertexNormals();
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
    });
  }
  for (const tree of trees)
    tree[2] += rise("ENV__terrain", tree[1], tree[2], tree[3]);
}
