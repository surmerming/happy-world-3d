import * as T from "three";
import { Model, gold, ivory, teal, PI, sin, cos } from "../realm/kit";

// A miniature gallery above the existing canopy. Share the ten horse meshes.
export function upperCarousel(rotor: T.Object3D, ponies: T.Object3D[]) {
  const deck = new Model(),
    bulbs = new Model();
  const red = 0xb43136;
  // Cover the original sloped roof up to its junction with the centre drum.
  deck.drum(red, 0, 11.58, 0, 9.3, 9.3, 1.42, 48);
  deck.ring(gold, 0, 10.97, 0, 9.29, 0.12);
  deck.drum(gold, 0, 12.54, 0, 9.7, 9.3, 0.55, 48);
  deck.drum(teal, 0, 15.1, 0, 4.6, 4.6, 4.65, 32);
  deck.drum(red, 0, 17.82, 0, 10, 10, 0.88, 48);
  deck.ring(gold, 0, 17.37, 0, 10, 0.16);
  deck.ring(ivory, 0, 18.28, 0, 10, 0.19);
  for (let i = 0; i < 20; i++) {
    const a = (i * PI) / 10;
    deck.add(
      new T.CylinderGeometry(1.6, 10, 4.35, 3, 1, true, a, PI / 10),
      i % 2 ? ivory : teal,
      0,
      20.45,
      0,
    );
    if (i % 2 === 0)
      deck.drum(
        gold,
        6.94 * cos(a),
        15.13,
        6.94 * sin(a),
        0.095,
        0.095,
        4.95,
        6,
      );
    for (const t of [a, a + PI / 20])
      bulbs.oval(0xffe4a6, 10 * cos(t), 17.82, 10 * sin(t), 0.18);
  }
  deck.drum(gold, 0, 22.96, 0, 1.75, 1.65, 0.75);
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4,
      x = 1.6 * cos(a),
      z = 1.6 * sin(a);
    deck.drum(gold, x, 23.78, z, 0.09, 0.66, 1.18, 5);
    bulbs.oval(ivory, x, 24.36, z, 0.18);
  }
  deck.oval(red, 0, 23.38, 0, 1.38, 1.2, 1.38, 2);
  deck.oval(gold, 0, 24.68, 0, 0.39, 0.39, 0.39, 1);
  const upper = deck.finish(rotor, "Crown gallery");
  upper.position.y = 1.45;
  bulbs.finish(upper, "Crown lamps", true);
  const mounts = ponies.map((source, i) => {
    const pony = source.clone();
    pony.name = "Gallery mount " + i;
    pony.scale.multiplyScalar(0.68);
    upper.add(pony);
    return pony;
  });
  return () => {
    mounts.forEach(
      (mount, i) => (mount.position.y = 12.28 - 0.4 * ponies[i].position.y),
    );
  };
}
