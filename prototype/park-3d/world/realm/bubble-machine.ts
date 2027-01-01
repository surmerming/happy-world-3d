import { soapBubbles } from "../water/bubbles";
import * as T from "three";
import { quality } from "../../core/quality";
import { Model, ivory, ink, teal, rose, mint, gold, v, sin, cos } from "./kit";

export function bubbleMachine(scene: T.Scene) {
  const bot = new Model(),
    eyes = new Model();
  bot.drum(teal, 0, -0.09, 0, 0.91, 0.98, 0.22, 16);
  bot.drum(gold, 0, -0.01, 0, 0.94, 0.94, 0.055, 16);
  for (const s of [-1, 1]) {
    bot.oval(teal, s * 0.39, 0.24, 0, 0.36, 0.24, 0.46, 1);
    bot.drum(ink, s * 0.39, 0.51, 0, 0.14, 0.15, 0.5, 8);
    bot.oval(rose, s * 0.85, 2.12, 0, 0.18, 0.34, 0.27, 1);
    bot.rod(teal, v(s * 0.57, 1.23, 0), v(s * 1.02, 1.4, -0.18), 0.12);
    bot.oval(gold, s * 1.02, 1.4, -0.18, 0.22, 0.22, 0.22, 1);
  }
  bot.drum(mint, 0, 1, 0, 0.68, 0.56, 0.93, 12);
  bot.drum(ivory, 0, 1.41, 0, 0.73, 0.73, 0.16, 12);
  bot.oval(ivory, 0, 2.08, 0, 0.94, 0.77, 0.76, 2);
  bot.oval(ink, 0, 2.16, -0.42, 0.79, 0.51, 0.41, 2);
  for (const s of [-1, 1])
    eyes.oval(mint, s * 0.31, 2.23, -0.8, 0.09, 0.15, 0.064, 1);
  bot.rod(teal, v(0, 2.7, 0), v(0, 3.13, 0), 0.065);
  bot.oval(rose, 0, 3.18, 0, 0.19, 0.19, 0.19, 1);
  bot.oval(ink, 0, 1.8, -0.79, 0.3, 0.3, 0.14, 1);
  bot.ring(gold, 0, 1.8, -0.9, 0.265, 0.07, false);
  const toy = bot.finish(scene, "Bubble robot");
  eyes.finish(toy, "Robot eyes", true);
  toy.position.set(113, 0.12, 45.2);
  const count = { high: 32, medium: 22, low: 12 }[quality];
  const bubbles=soapBubbles(count);
  bubbles.name = "Candy bubbles";
  bubbles.position.copy(toy.position);
  bubbles.boundingSphere = new T.Sphere(v(-2, 5, -2), 7);
  scene.add(bubbles);
  const matrix = new T.Matrix4();
  let last = -1;
  return (time: number) => {
    if (time === last) return;
    last = time;
    for (let i = 0; i < count; i++) {
      const f = (i / count + time / (5.5 + 1.3 * cos(i * 17))) % 1;
      const r =
        (0.18 + 0.16 * sin(i * 5) ** 2) *
        Math.max(0.0001, Math.min(1, (f - 0.012) * 14, (0.988 - f) * 12));
      matrix
        .makeScale(r, r, r)
        .setPosition(
          f * (-3.8 + 2 * sin(i * 2.4) + sin(time + i)),
          1.8 + f * (5.7 + 1.55 * cos(i * 2.4)),
          -0.94 -
            1.55 * (1 - Math.exp(-6 * f)) +
            f * 1.6 * cos(i + time * 0.67),
        );
      bubbles.setMatrixAt(i, matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  };
}
