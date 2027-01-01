import * as T from "three";
import { quality } from "../../core/quality";
import { Model, ivory, gold, teal, sin, cos, PI, v } from "./kit";

export function farm(root: T.Group) {
  const plot = new Model(),
    mill = new Model(),
    sails = new Model(),
    windows = new Model();
  const low = quality === "low",
    red = 0xcb4134,
    oak = 0x844526;
  // Two staggered beds on the pond side of the boardwalk.
  for (let j = 0; j < 2; j++) {
    const z = j * 1.42;
    plot.oval(0x935430, 0, 0.015, z, 2.42, 0.13, 0.7, 1);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.44 + 0.24 * (j - 0.5),
        r = 0.49 + 0.09 * cos(i * 4 + j);
      for (let k = 0; k < 6; k++) {
        const a = (k * PI) / 3;
        plot.oval(
          k % 2 ? 0xff9620 : 0xf87912,
          x + r * 0.4 * cos(a),
          0.12 + r * 0.7,
          z + r * 0.4 * sin(a),
          r * 0.62,
          r * 0.76,
          r * 0.62,
          low ? 0 : 1,
        );
      }
      plot.rod(
        0x517533,
        v(x, 0.1 + r, z),
        v(x + 0.09, 0.32 + 1.4 * r, z),
        0.07,
      );
      for (const s of [-1, 1]) {
        plot.oval(0x529337, x + s * 0.48, 0.2, z + 0.34, 0.28, 0.09, 0.21);
        if (!low)
          plot.oval(0x86b433, x + s * 0.36, 0.17, z - 0.42, 0.32, 0.085, 0.18);
      }
    }
  }
  const beds = plot.finish(root, "Pumpkin beds");
  beds.position.set(111.55, 0.23, -14.1);
  beds.scale.setScalar(0.91);
  mill.drum(ivory, 0, 2.9, 0, 1.25, 2.05, 5.8, 12);
  mill.drum(red, 0, 0.38, 0, 2.01, 2.1, 0.76, 12);
  mill.drum(oak, 0, 5.79, 0, 1.74, 1.74, 0.26, 12);
  mill.drum(red, 0, 6.72, 0, 0.14, 1.86, 1.7, 12);
  mill.oval(gold, 0, 7.65, 0, 0.23);
  mill.box(teal, 0, 1, 1.94, 1.05, 2, 0.42);
  mill.oval(teal, 0, 1.96, 1.91, 0.53, 0.47, 0.24, 1);
  mill.oval(gold, 0.32, 1.1, 2.18, 0.08);
  for (const s of [-1, 1]) {
    const pane = (
      model: Model,
      c: number,
      r: number,
      w: number,
      h: number,
      d: number,
    ) => {
      const angle = (s * PI) / 6;
      model.add(
        new T.BoxGeometry(w, h, d).rotateY(angle),
        c,
        r * sin(angle),
        3.24,
        r * cos(angle),
      );
    };
    pane(mill, oak, 1.58, 0.6, 0.94, 0.28);
    pane(windows, gold, 1.73, 0.46, 0.76, 0.035);
    pane(mill, ivory, 1.76, 0.065, 0.78, 0.055);
    pane(mill, ivory, 1.76, 0.48, 0.065, 0.055);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2;
    const plank = (
      c: number,
      x: number,
      y: number,
      w: number,
      h: number,
      z: number,
    ) =>
      sails.add(
        new T.BoxGeometry(w, h, 0.09).rotateZ(a),
        c,
        x * cos(a) - y * sin(a),
        y * cos(a) + x * sin(a),
        z,
      );
    plank(oak, 0, 1.62, 0.14, 3.24, 0);
    plank(ivory, 0.37, 2.05, 0.64, 2.29, 0);
    plank(red, 0.37, 2.94, 0.65, 0.28, 0.055);
    for (let j = 0; j < (low ? 2 : 5); j++)
      plank(oak, 0.37, 1 + j * 0.41, 0.66, 0.042, 0.06);
  }
  sails.oval(red, 0, 0, 0.06, 0.39, 0.39, 0.26, 1);
  sails.oval(gold, 0, 0, 0.28, 0.16);
  mill.rod(oak, v(0, 5.45, 1), v(0, 5.45, 2.42), 0.17);
  const tower = mill.finish(root, "Farm mill");
  tower.position.set(99, 0.23, -31);
  const rotor = sails.finish(tower, "Mill sails");
  rotor.position.set(0, 5.45, 2.42);
  const lights = windows.finish(tower, "Mill windows", true);
  return (time: number, night: boolean) => {
    rotor.rotation.z = 0.62 - time * 0.28;
    lights.visible = night;
  };
}
