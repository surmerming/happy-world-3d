import * as T from "three";
import { quality } from "../../core/quality";
import { Model, v, ivory, gold, mint, ink, sin, cos, PI } from "./kit";

// Rooftop sculpture aligned with garden_detail.picture_house.
export function starship(root: T.Group) {
  const hull = new Model(),
    lights = new Model();
  const n = quality === "low" ? 24 : 48;
  hull.drum(ink, 0, 0.2, 0, 8.5, 9, 0.55, n);
  hull.drum(0x287794, 0, 0.65, 0, 7.8, 8.5, 0.44, n);
  hull.ring(gold, 0, 0.85, 0, 7.75, 0.12);
  for (let i = 0; i < 3; i++) {
    const a = (2 * PI * i) / 3;
    hull.rod(
      ink,
      v(4 * sin(a), 0.82, 4 * cos(a)),
      v(3 * sin(a), 2.45, 3 * cos(a)),
      0.32,
    );
    hull.drum(gold, 4 * sin(a), 1, 4 * cos(a), 0.65, 0.83, 0.35, 10);
  }
  hull.drum(0x34456b, 0, 2.5, 0, 7.1, 3, 1.25, n);
  hull.drum(0xe75a49, 0, 3.45, 0, 7.3, 7.1, 0.66, n);
  hull.drum(ivory, 0, 4.55, 0, 4.2, 7.3, 1.55, n);
  hull.drum(gold, 0, 5.46, 0, 4, 4.28, 0.35, n);
  hull.oval(0x195181, 0, 5.5, 0, 3.97, 3.28, 3.97, quality === "low" ? 2 : 3);
  hull.oval(0x71cfee, -1.53, 7.2, 2.79, 1.08, 0.41, 0.33, 1);
  for (let i = 0; i < 18; i++) {
    const a = (i * PI) / 9;
    lights.oval(
      i % 3 ? mint : gold,
      7.21 * sin(a),
      3.46,
      7.21 * cos(a),
      0.3,
      0.23,
      0.3,
      1,
    );
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const z = i * 3.55 - 7;
      hull.box(ink, s * 12, 0.1, z, 1.3, 0.32, 2.3);
      lights.box(mint, s * 12, 0.29, z, 0.68, 0.08, 1.64);
    }
  }
  const ship = hull.finish(root, "Cinema starship");
  ship.position.set(59, 13.88, 65);
  ship.rotation.y = -0.39;
  lights.finish(ship, "Starship lights", true);
}
