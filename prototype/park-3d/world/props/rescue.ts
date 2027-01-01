import * as T from "three";
import { Model, PI } from "../realm/kit";

const navy = 0x112958,
  white = 0xfffbeb,
  yellow = 0xffc322;
export const team = [0xf32c33, 0xffab00, 0x00b69d, 0x1264ef];

// Build in local +Z, then bake the orientation into each rigid assembly.
function badge(
  m: Model,
  x: number,
  y: number,
  z: number,
  r: number,
  yaw = 0,
  pitch = 0,
) {
  const disc = (
    color: number,
    u: number,
    v: number,
    d: number,
    w: number,
    h: number,
  ) => {
    const rotate = new T.Euler(pitch, yaw, 0, "YXZ");
    const p = new T.Vector3(u, v, d).multiplyScalar(r).applyEuler(rotate);
    m.add(
      new T.CylinderGeometry(1, 1, 0.09 * r, 20)
        .rotateX(PI / 2)
        .scale(w * r, h * r, 1)
        .applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotate)),
      color,
      x + p.x,
      y + p.y,
      z + p.z,
    );
  };
  disc(yellow, 0, 0, 0, 1, 1);
  disc(navy, 0, 0, 0.08, 0.87, 0.87);
  disc(white, 0, -0.23, 0.16, 0.44, 0.31);
  for (const s of [-1, 1]) {
    disc(white, s * 0.2, 0.42, 0.16, 0.155, 0.219);
    disc(white, s * 0.55, 0.15, 0.16, 0.14, 0.19);
  }
}

export function puppy(
  parent: T.Object3D,
  color: number,
  size: number,
  y: number,
  z: number,
  yaw = 0,
) {
  const m = new Model();
  const fur =
    [0xed9746, 0x8296ab, 0xffeac7, 0xbc6542][team.indexOf(color)] ?? 0xed9746;
  const ear = color === team[1] ? 0x35435a : 0x683633;
  m.oval(fur, 0, 0, 0, 0.96, 0.91, 0.87, 3);
  for (const s of [-1, 1]) {
    m.add(
      new T.SphereGeometry(1, 12, 10).scale(0.32, 0.72, 0.38).rotateZ(s * 0.33),
      ear,
      s * 0.95,
      -0.08,
      0,
    );
    m.oval(navy, s * 0.36, 0.04, 0.808, 0.115, 0.155, 0.09, 2);
    m.oval(white, s * 0.36 - 0.025, 0.09, 0.89, 0.038, 0.038, 0.025, 1);
  }
  m.oval(0xff6076, 0, -0.58, 0.88, 0.155, 0.21, 0.09, 2);
  for (const s of [-1, 1])
    m.oval(white, s * 0.187, -0.34, 0.823, 0.33, 0.25, 0.23, 2);
  m.oval(0x201d2d, 0, -0.207, 1.04, 0.195, 0.14, 0.112, 2);
  m.add(
    new T.SphereGeometry(1, 24, 10, 0, 2 * PI, 0, PI / 2).scale(
      1.03,
      0.76,
      0.97,
    ),
    color,
    0,
    0.37,
    0,
  );
  m.oval(color, 0, 0.38, 0.38, 1.05, 0.104, 0.86, 2);
  m.drum(white, 0, 0.407, 0, 1.04, 1.04, 0.105);
  badge(m, 0, 0.699, 0.91, 0.325);
  badge(m, 0, 0.31, -0.95, 0.52, PI);
  const dog = m.finish(parent, "Rescue pup");
  dog.scale.setScalar(size);
  dog.position.set(0, y, z);
  dog.rotation.y = yaw;
}

export function rescueEngine(parent: T.Object3D) {
  puppy(parent, team[3], 0.85, 2, 2.8);
  const m = new Model();
  for (const s of [-1, 1]) {
    m.box(white, s * 0.859, 1.98, 0.85, 0.07, 0.22, 2.88);
    badge(m, s * 0.93, 2, 0.8, 0.59, (s * PI) / 2);
    m.oval(
      s > 0 ? team[0] : team[3],
      s * 0.55,
      3.63,
      -1.55,
      0.39,
      0.24,
      0.31,
      2,
    );
  }
  m.box(navy, 0, 3.49, -1.55, 1.88, 0.1, 0.64);
  m.finish(parent, "Rescue engine trim");
}

export function rescueCarriage(parent: T.Object3D) {
  const m = new Model();
  for (const s of [-1, 1]) {
    m.box(yellow, s * 1.03, 1.505, 0, 0.04, 0.115, 3.42);
    badge(m, s * 1.067, 1.52, 0, 0.398, (s * PI) / 2);
  }
  badge(m, 0, 3.54, 0, 0.6, 0, -PI / 2);
  m.finish(parent, "Patrol carriage trim");
}

export function rescueCoaster(car: T.Object3D, i: number, outdoor: boolean) {
  const m = new Model(),
    color = team[(i + 3) % team.length];
  const x = outdoor ? 1.31 : 0.91,
    y = outdoor ? 1.14 : 0.65;
  for (const s of [-1, 1]) {
    m.box(
      color,
      s * x,
      y,
      0,
      0.085,
      outdoor ? 0.75 : 0.54,
      outdoor ? 2.64 : 2.16,
    );
    m.box(white, s * (x + 0.046), y, 0, 0.02, 0.114, outdoor ? 2.63 : 2.15);
    badge(m, s * (x + 0.09), y, 0, outdoor ? 0.49 : 0.35, (s * PI) / 2);
  }
  m.finish(car, "Sky patrol trim");
  if (!i)
    puppy(
      car,
      color,
      outdoor ? 0.66 : 0.42,
      outdoor ? 1.24 : 1.02,
      outdoor ? 1.39 : -1.89,
      outdoor ? 0 : PI,
    );
}

export function patrolGates(root: T.Object3D, path: T.CatmullRomCurve3) {
  for (const [i, t] of [0.075, 0.38, 0.69].entries()) {
    const m = new Model();
    m.add(new T.TorusGeometry(4, 0.34, 8, 36, PI), team[i], 0, 1, 0);
    m.box(navy, 0, -0.59, 0, 8.66, 0.37, 0.66);
    for (const s of [-1, 1]) {
      m.rod(
        navy,
        new T.Vector3(s * 3.94, 0.48, 0),
        new T.Vector3(s * 2.4, -0.59, 0),
        0.16,
      );
      m.box(navy, s * 4, 0.2, 0, 0.66, 1.8, 0.66);
      m.box(yellow, s * 4, 0.86, 0, 0.74, 0.38, 0.74);
    }
    badge(m, 0, 5, -0.37, 1.19, PI);
    const gate = m.finish(root, "Sky patrol gate");
    path.getPointAt(t, gate.position);
    gate.lookAt(gate.position.clone().add(path.getTangentAt(t)));
  }
}

export function rescueKart(car: T.Object3D, color: number) {
  puppy(car, color, 0.231, 0.925, -0.13, PI);
  const m = new Model();
  badge(m, 0, 0.405, -0.695, 0.208, 0, -PI / 2);
  for (const s of [-1, 1]) {
    m.box(white, s * 0.42, 0.822, 0.685, 0.108, 0.014, 0.304);
    m.oval(
      s > 0 ? team[0] : team[3],
      s * 0.245,
      0.85,
      0.69,
      0.129,
      0.076,
      0.093,
      2,
    );
  }
  badge(m, 0, 0.785, 0.853, 0.185);
  m.finish(car, "Rescue spoiler");
}
