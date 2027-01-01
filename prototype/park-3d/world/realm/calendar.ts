import * as T from "three";
import { Model, ivory, rose, teal, gold, mint, cos, sin, PI, v } from "./kit";

export const months = [
  ["冰晶节", "Ice crystals", 0x80dcff],
  ["灯笼节", "Lanterns", 0xff5343],
  ["风筝节", "Kites", mint],
  ["樱花节", "Cherry blossom", 0xff9dbd],
  ["花园节", "Garden", 0xa482ff],
  ["泡泡节", "Bubbles", 0x64eced],
  ["海星节", "Starfish", gold],
  ["星河节", "Starlight", 0x8787ff],
  ["月光节", "Moonlight", 0xffd176],
  ["南瓜节", "Pumpkins", 0xff8422],
  ["红叶节", "Maple", 0xdf5930],
  ["冬青节", "Holly", teal],
] as const;

export function calendar(scene: T.Scene) {
  let previous = -1,
    decoration: T.Mesh<T.BufferGeometry, T.Material> | undefined;
  return (choice: number, t: number) => {
    const month = choice === 1 ? new Date().getMonth() : choice - 2;
    if (month !== previous) {
      previous = month;
      if (decoration) {
        decoration.removeFromParent();
        decoration.geometry.dispose();
        decoration.material.dispose();
        decoration = undefined;
      }
      scene.userData.month = month;
      if (month < 0) return;
      const m = new Model(),
        c = months[month][2];
      for (let j = 0; j < 10; j++) {
        const z = 32 + 7 * j;
        for (let k = -2; k <= 2; k++) {
          const x = k * 4,
            y = 9.3 + 0.12 * k * k;
          if (k < 2)
            m.rod(
              gold,
              v(x, y + 0.96, z),
              v(x + 4, 10.26 + 0.12 * (k + 1) ** 2, z),
              0.037,
            );
          m.rod(gold, v(x, y + 0.95, z), v(x, y + 0.38, z), 0.04);
          if (month === 0 || month === 6 || month === 7) {
            const n = month === 0 ? 6 : 5;
            for (let i = 0; i < n; i++) {
              const a = (2 * PI * i) / n;
              m.rod(
                c,
                v(x, y, z),
                v(x + 0.7 * sin(a), y + 0.7 * cos(a), z),
                month === 0 ? 0.06 : 0.14,
              );
            }
            m.oval(ivory, x, y, z, 0.21);
          } else if (month === 2 || month === 10) {
            m.add(
              new T.OctahedronGeometry(0.64).scale(0.72, 1, 0.21),
              c,
              x,
              y,
              z,
            );
            m.line(
              ivory,
              0.034,
              [x, y - 0.55, z],
              [x + 0.18, y - 0.88, z],
              [x - 0.14, y - 1.35, z],
            );
          } else if (month === 3 || month === 4) {
            for (let i = 0; i < 5; i++)
              m.oval(
                c,
                x + 0.45 * cos(i * PI * 0.4),
                y + 0.45 * sin(i * PI * 0.4),
                z,
                0.32,
                0.32,
                0.19,
                1,
              );
            m.oval(gold, x, y, z, 0.28);
          } else if (month === 11) {
            for (let i = 0; i < 3; i++)
              m.drum(
                c,
                x,
                y - 0.36 + i * 0.35,
                z,
                0.04,
                0.68 - i * 0.14,
                0.72,
                8,
              );
            m.oval(rose, x, y + 0.79, z, 0.13);
          } else {
            m.oval(c, x, y, z, 0.56, month === 1 ? 0.73 : 0.54, 0.52, 2);
            m.oval(ivory, x + 0.19, y + 0.19, z + 0.45, 0.098);
            if (month === 9) m.drum(teal, x, y + 0.56, z, 0.08, 0.12, 0.38, 6);
            if (month === 8) m.ring(gold, x, y, z, 0.78, 0.045, false);
          }
        }
      }
      decoration = m.finish(scene, "Monthly garland", true);
    }
    if (decoration) decoration.position.y = sin(t * 1.6) * 0.13;
  };
}
