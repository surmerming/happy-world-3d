import * as T from "three";
import { bindJoints, type Joint } from "./rig";

const smooth = T.MathUtils.smoothstep;
const { sin, cos, PI } = Math;

// Both source meshes face +Z, with their feet on y=0. Keep the skeleton in
// scan coordinates so the resident's scale and camera anchor stay independent.
const fox: Joint[] = [
  {
    name: "neck",
    pivot: [0, 0.37, 0.17],
    weight: (_, y, z) => smooth(y, 0.31, 0.47) * smooth(z, 0.08, 0.23),
  },
  {
    name: "tail",
    pivot: [0, 0.31, -0.22],
    weight: (_, y, z) => smooth(-z, 0.22, 0.34) * smooth(y - z, 0.29, 0.4),
  },
  ...[1, -1].flatMap((front) =>
    [-1, 1].map((side): Joint => ({
      name: (front > 0 ? "fore" : "hind") + side,
      pivot: [side * 0.08, 0.29, front * 0.18],
      weight: (x, y, z) =>
        smooth(x * side, 0, 0.035) *
        smooth(z * front, 0.01, 0.1) *
        (1 - smooth(y, 0.14, 0.34)),
    })),
  ),
];
const walrus: Joint[] = [
  {
    name: "neck",
    pivot: [0, 0.16, 0.16],
    weight: (x, y, z) =>
      smooth(z, 0.12, 0.29) * (1 - smooth(Math.abs(x), 0.14, 0.23)),
  },
  {
    name: "hindFlippers",
    pivot: [0.07, 0.06, -0.3],
    weight: (_, y, z) => smooth(-z, 0.27, 0.48),
  },
  ...[-1, 1].map((side): Joint => ({
    name: "foreFlipper" + side,
    pivot: [side * 0.15, 0.075, 0.15],
    weight: (x, y, z) =>
      smooth(side * x, 0.14, 0.23) *
      smooth(z, -0.07, 0.12) *
      (1 - smooth(y, 0.06, 0.15)),
  })),
];

export function animatePolar(model: T.Group, anchor: T.Group, isFox: boolean) {
  const mesh = model.children[0];
  if (!(mesh instanceof T.Mesh)) return () => {};
  const animal = bindJoints(mesh, isFox ? fox : walrus);
  model.remove(mesh);
  model.add(animal);
  const [, head, tail, ...legs] = animal.skeleton.bones;
  const home = anchor.position.clone();
  if (isFox)
    return (t: number) => {
      // Two short strides, sniff, then turn in place and retrace the trail.
      const u = t % 7,
        dir = Math.floor(t / 7) % 2 ? -1 : 1;
      const walk = smooth(u, 0, 2.8),
        turn = smooth(u, 5.15, 7);
      const stride = 4 * PI * walk;
      const steps = sin(PI * walk) ** 0.45 + 0.45 * sin(PI * turn);
      anchor.position.x = home.x + dir * (walk - 0.5) * 0.96;
      anchor.rotation.y = dir * 1.48 * (1 - 2 * turn);
      const sniff = smooth(u, 2.8, 3.65) * (1 - smooth(u, 4.5, 5.15));
      head.rotation.set(
        0.055 * sin(2 * stride) + sniff * (0.82 + 0.075 * sin(t * 9)),
        0.28 * sin(t * 1.87),
        0.09 * cos(t * 2.5),
      );
      tail.rotation.set(0.28 + 0.13 * sin(t * 3), 0.48 * sin(t * 3.6), 0);
      legs.forEach((leg, i) => {
        const phase =
          stride +
          (i === 0 || i === 3 ? 0 : PI) +
          (i >= 2 ? 0.48 : 0) +
          turn * 4 * PI;
        leg.rotation.x = -0.34 * sin(phase) * steps;
        leg.position.y = 0.29 + 0.057 * Math.max(0, cos(phase)) * steps;
      });
    };
  return (t: number) => {
    const phase = t * 2.1,
      push = 0.5 - 0.5 * cos(phase);
    const look = 0.5 + 0.5 * sin(0.82 * t);
    head.rotation.set(
      -0.12 - 0.37 * look - 0.06 * sin(phase),
      0.38 * sin(t * 0.93),
      0.09 * cos(phase),
    );
    tail.rotation.set(
      0.12 + 0.1 * cos(phase - 0.8),
      0.18 * sin(phase - 0.6),
      0,
    );
    legs.forEach((leg, i) => {
      const side = i === 0 ? -1 : 1;
      const lift = Math.max(0, sin(phase + side * 0.65));
      leg.rotation.set(
        -0.12 * lift,
        side * 0.26 * cos(phase + side * 0.65),
        side * 0.46 * lift,
      );
    });
    anchor.position.z = home.z + 0.15 * push;
    anchor.rotation.y = 0.09 * sin(phase - 0.4);
    anchor.scale.y = 1 + 0.045 * push;
    anchor.position.y = home.y + (home.y - 0.01) * 0.045 * push;
  };
}
