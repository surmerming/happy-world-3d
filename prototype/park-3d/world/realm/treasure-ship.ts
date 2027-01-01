import { Model, rose, ivory, gold, ink } from "./kit";

export function treasureShip() {
  const ship = new Model();
  ship.oval(0x844026, 0, 1, 0, 10, 3, 3, 2);
  for (const s of [-1, 1]) {
    ship.drum(0x8e5134, s * 4, 9, 0, 0.15, 0.28, 16);
    for (let k = 0; k < 2; k++)
      ship.box(k ? rose : ivory, s * 4, 7.5 + k * 5, 0, 7 - k * 2, 4.5, 0.23);
    for (let k = 0; k < 5; k++)
      ship.oval(gold, s * (1 + k * 1.52), 1.9, 2.9 - k * 0.19, 0.29);
  }
  ship.oval(ink, 4, 12.4, 0.24, 1, 1, 0.1, 1);
  ship.oval(ivory, 4, 12.45, 0.4, 0.68, 0.64, 0.14, 1);
  for (const s of [-1, 1]) ship.oval(ink, 4 + 0.23 * s, 12.48, 0.55, 0.15);
  ship.box(0x633321, 0, 3.42, 0, 16, 0.8, 4.4);
  ship.box(0xbd783f, -5.8, 4.8, 0, 4, 2.3, 4);
  ship.box(0x8f3e34, -5.8, 6, 0, 4.7, 0.38, 4.6);
  for (let k = -8; k <= 8; k++) {
    ship.box(gold, k, 4.2, 2.12, 0.1, 1.3, 0.12);
    if (k < -4) ship.box(0xffdfa0, k, 4.9, 2.03, 0.65, 0.71, 0.1);
  }
  ship.box(gold, 0, 4.78, 2.12, 16, 0.14, 0.14);
  for (const s of [-1, 1]) {
    ship.line(0x854428, 0.086, [0, 4, 2], [s * 4, 15, 1], [s * 8, 4, 2]);
    ship.line(gold, 0.076, [s * 4, 15, 0], [0, 13, 0], [-s * 4, 15, 0]);
    for (let k = 0; k < 2; k++)
      ship.box(0x75432a, s * 4, 10 + k * 5, 0.28, 7.8 - k * 2, 0.21, 0.21);
  }
  return ship;
}
