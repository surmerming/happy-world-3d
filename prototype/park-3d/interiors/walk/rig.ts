import * as T from "three";

// Pivot coordinates are measured in the centred, scaled mesh, facing -Z.
// Vertices blend into the trunk over a band around each limb attachment.
export interface Joint {
  name: string;
  pivot: [number, number, number];
  weight: (x: number, y: number, z: number) => number;
}
export function bindJoints(source: T.Mesh, joints: Joint[]) {
  const g = source.geometry,
    p = g.attributes.position;
  if (!g.attributes.skinWeight) {
    const indices = new T.Uint16BufferAttribute(new Uint16Array(p.count * 4), 4);
    const weights = new T.Float32BufferAttribute(new Float32Array(p.count * 4), 4);
    for (let i = 0; i < p.count; i++) {
      let best = 0,
        id = 0;
      for (let j = 0; j < joints.length; j++) {
        const w = joints[j].weight(p.getX(i), p.getY(i), p.getZ(i));
        if (w > best) {
          best = w;
          id = j + 1;
        }
      }
      indices.setXY(i, 0, id);
      weights.setXY(i, 1 - best, best);
    }
    g.setAttribute("skinIndex", indices);
    g.setAttribute("skinWeight", weights);
  }
  const mesh = new T.SkinnedMesh(g, source.material);
  mesh.castShadow = mesh.receiveShadow = true;
  const root = new T.Bone();
  root.name = "trunk";
  mesh.add(root);
  const bones = joints.map((j) => {
    const bone = new T.Bone();
    bone.name = j.name;
    bone.position.fromArray(j.pivot);
    root.add(bone);
    return bone;
  });
  mesh.bind(new T.Skeleton([root, ...bones]));
  mesh.boundingSphere = g.boundingSphere!.clone();
  mesh.boundingSphere.radius *= 1.25;
  return mesh;
}
const s = T.MathUtils.smoothstep;
export const bearRig: Joint[] = [
  { name: "neck", pivot: [0, 1.18, -0.46], weight: (_, y, z) => s(-z, 0.42, 0.94) * s(y, 0.79, 1.19) },
  ...[1, -1].flatMap((front) =>
    [-1, 1].map((side): Joint => ({
      name: (front === 1 ? "fore" : "hind") + (side === 1 ? "Right" : "Left"),
      pivot: [side * 0.28, 0.92, -front * 0.55],
      weight: (x, y, z) => s(side * x, 0, 0.16) * s(-front * z, 0, 0.28) * (1 - s(y, 0.42, 1.08)),
    })),
  ),
];
export const penguinRig: Joint[] = [
  { name: "neck", pivot: [0, 0.85, 0], weight: (_, y) => s(y, 0.77, 1.02) },
  ...[-1, 1].map((side): Joint => ({
    name: side < 0 ? "leftFlipper" : "rightFlipper",
    pivot: [side * 0.185, 0.74, 0],
    weight: (x, y) => s(side * x, 0.17, 0.245) * (1 - s(y, 0.66, 0.82)),
  })),
  ...[-1, 1].map((side): Joint => ({
    name: side < 0 ? "leftFoot" : "rightFoot",
    pivot: [side * 0.08, 0.12, 0],
    weight: (x, y, z) => s(x * side, 0, 0.045) * (1 - s(y, 0.06, 0.19)) * (1 - s(z, 0.1, 0.23)),
  })),
];
