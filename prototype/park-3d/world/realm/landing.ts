import * as T from "three";
import { Model, gold, ivory, teal, v } from "./kit";

const plank = [0xd69760, 0xe6a76a, 0xda985c, 0xe3a063];
const timber = 0x794732;
const top = -3.52;
const span = 2.42; // From the quay edge to the edge of the pontoon.
export const freeboard = 0.39;
const deck = 0.22;

export function boardwalk(scene: T.Scene) {
  const shore = new Model(),
    lights = new Model(),
    link = new Model();
  for (const s of [-1, 1]) {
    const z = 45 + s * 7.5;
    for (let i = 0; i < 20; i++)
      shore.box(
        plank[i % 4],
        -200.1 + i * 0.42,
        top - 0.12,
        z,
        0.405,
        0.24,
        2.4,
      );
    for (const edge of [-1, 1]) {
      const row = z + edge;
      shore.box(timber, -196.11, top - 0.35, row, 8.4, 0.28, 0.21);
      for (const x of [-200, -198, -196.48, -194.52, -192.2]) {
        shore.drum(teal, x, top - 1.13, row, 0.115, 0.14, 4.2, 10);
        if (edge === -s) {
          lights.drum(0xffe5a0, x, top + 1.13, row, 0.103, 0.103, 0.23, 8);
          shore.drum(teal, x, top + 1.29, row, 0.05, 0.16, 0.1, 8);
          shore.drum(ivory, x, top + 1.13, row, 0.094, 0.094, 0.23, 8);
        }
        shore.drum(gold, x, top + 0.98, row, 0.14, 0.14, 0.1, 10);
      }
      for (const [a, b] of [
        [-200, -198],
        [-198, -196.48],
        [-194.52, -192.2],
      ])
        shore.line(
          ivory,
          0.046,
          [a, top + 0.79, row],
          [(a + b) / 2, top + 0.56, row],
          [b, top + 0.79, row],
        );
    }
    // Retaining stones below the quay hide the gap between the river
    // ribbon and the sloping terrain. Leave the stair opening clear.
    for (let i = 0; i < 16; i++) {
      const x = -200 + i * 0.53;
      const h = 0.74 + 0.21 * Math.cos(i * 3.7);
      shore.oval(
        i % 2 ? 0x8b9992 : 0xabb5a6,
        x,
        top - 1.18,
        z + s * 0.9,
        0.63,
        h,
        0.91,
      );
      if (Math.abs(x + 195.5) > 1.5 && i % 3 === 0) {
        for (const side of [-1, 1]) {
          const stem = x + side * 0.12;
          shore.drum(
            0x538965,
            stem,
            top - 0.45,
            z + s * 1.46,
            0.045,
            0.08,
            1.55,
            6,
          );
          shore.oval(gold, stem, top + 0.33, z + s * 1.46, 0.075, 0.2, 0.075);
        }
      }
    }
    // Short stair flights meet the differently sloped river banks.
    const steps = s < 0 ? 8 : 7;
    const run = s < 0 ? 0.18 : 0.405;
    for (let i = 1; i <= steps; i++)
      shore.box(
        plank[i % 4],
        -195.5,
        top + i * 0.205 - 0.16,
        z + s * (1.2 + (i - 0.5) * run),
        1.8,
        0.32,
        run,
      );
    for (const x of [-196.32, -194.68]) {
      const end = z + s * (1.2 + steps * run),
        y = top + steps * 0.205;
      shore.rod(
        timber,
        v(x, top - 0.25, z + s * 1.2),
        v(x, y - 0.25, end),
        0.14,
      );
      shore.rod(
        ivory,
        v(x, top + 0.83, z + s * 1.2),
        v(x + (x < -195.5 ? -0.16 : 0.16), top + 0.83, z + s),
        0.055,
      );
      shore.rod(
        ivory,
        v(x, top + 0.83, z + s * 1.2),
        v(x, y + 0.83, end),
        0.055,
      );
      shore.drum(teal, x, y - 0.18, end, 0.1, 0.11, 2, 10);
    }
  }
  const lamps = lights.finish(scene, "Quay lights", true);
  lamps.visible = false;
  shore.finish(scene, "Bay boardwalk");
  for (let i = 0; i < 8; i++)
    link.box(
      plank[i % 4],
      0,
      -0.075,
      ((i + 0.5) * span) / 8,
      1.68,
      0.15,
      span / 8 - 0.012,
    );
  for (const x of [-0.77, 0.77]) {
    link.box(timber, x, -0.17, span / 2, 0.14, 0.18, span);
    link.box(ivory, x, 0.07, span / 2, 0.09, 0.14, span);
  }
  const north = link.finish(scene, "Bay gangway");
  north.position.set(-195.5, top, 38.7);
  const south = north.clone();
  south.name = "Bay gangway south";
  south.position.z = 51.3;
  south.rotation.order = "YXZ";
  south.rotation.y = Math.PI;
  scene.add(south);
  return (height: number) => {
    const drop = top - height - deck;
    for (const bridge of [north, south]) {
      bridge.rotation.x = Math.atan2(drop, span);
      bridge.scale.z = Math.hypot(drop, span) / span;
    }
  };
}
