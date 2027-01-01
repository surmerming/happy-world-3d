import * as T from "three";
import { bindJoints } from "./rig";
import { bout, variation } from "./behavior";

// Local coordinates of the neck root and head on each source mesh.
// Keep the bill, eyes and crest on the same bone.
const necks: Record<string, [number, number, number, number, number]> = {
  hornbill: [-0.2, 0.53, 0, 0.53, 0.64],
  "great-white-pelican": [0.14, 0.13, 0.02, 0.1, 0.24],
  "black-swan": [-0.23, -0.06, 0.1, -0.06, 0.12],
};

export function neckMotion(ob: T.Object3D, species: string, index: number) {
  const root = ob.children[0];
  const original = root.children[0];
  if (!(original instanceof T.Mesh)) return;
  const [px, py, pz, low, high] = necks[species];
  const swan = species === "black-swan";
  const pelican = species === "great-white-pelican";
  original.geometry.computeBoundingSphere();
  const subject = bindJoints(original, [
    {
      name: "neck",
      pivot: [px, py, pz],
      weight(x, y) {
        const neck = T.MathUtils.smoothstep(y, low, high);
        if (swan) return neck * (1 - T.MathUtils.smoothstep(x, -0.19, -0.055));
        // The end of a pelican's bill hangs below the neck.
        return pelican ? Math.max(neck, T.MathUtils.smoothstep(x, 0.19, 0.27)) : neck;
      },
    },
  ]);
  root.remove(original);
  root.add(subject);
  const joint = subject.skeleton.bones[1];
  const seed = index * 1.37 + species.length;
  return (time: number) => {
    const t = time + seed;
    const cycle = Math.floor(t / 8);
    const look = bout(t % 8, 0.15, 3.9, 0.83);
    const dip = bout(t % 8, 4.2, 7.8, 1.15) * (0.55 + 0.45 * variation(seed, cycle + 2));
    joint.rotation.y = (variation(seed, cycle) - 0.5) * look * 0.94 + 0.054 * Math.sin(t * 2.5);
    joint.rotation.z = dip * (swan ? 0.64 : pelican ? -0.34 : -0.19) + 0.022 * Math.sin(3.3 * t);
    joint.rotation.x = swan ? 0.26 * dip : 0.045 * look;
  };
}
