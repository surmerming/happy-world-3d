import * as T from "three";
import { Model } from "../realm/kit";

// The blue observation coach has open windows. Keep the wrap below the sill
// and inside the existing cream skirting, clear of both patrol badges.
export function snowCoach(parent: T.Group) {
  const m = new Model();
  const ice = 0x85e3ff,
    snow = 0xf3fdff;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * 1.056;
      const z = end * 1.12;
      m.box(0x124ea3, x, 1.49, z, 0.014, 0.48, 1.33);
      for (const [offset, h, tint] of [
        [-0.36, 0.29, ice],
        [0.34, 0.24, ice],
        [0.04, 0.43, snow],
      ]) {
        const peak = new T.Shape();
        peak.moveTo(-0.31, 0);
        peak.lineTo(0.31, 0);
        peak.lineTo(0, h);
        m.add(
          new T.ShapeGeometry(peak).rotateY((side * Math.PI) / 2),
          tint,
          side * (tint === snow ? 1.067 : 1.064),
          1.25,
          z + offset,
        );
      }
      // Six-point snowflakes sit flat on the roof either side of the central hatch.
      for (let i = 0; i < 3; i++) {
        const g = new T.BoxGeometry(0.065, 0.018, 0.86).rotateY(
          (i * Math.PI) / 3,
        );
        m.add(g, 0x278bcc, side * 0.49, 3.336 + i * 0.001, end * 1.15);
      }
    }
  }
  m.finish(parent, "Snow coach");
}
