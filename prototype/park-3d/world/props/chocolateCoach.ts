import * as T from "three";
import { Model } from "../realm/kit";

// The cocoa panels leave the centre badge, cream sill and hatch exposed.
export function chocolateCoach(parent: T.Group) {
  const m = new Model(),
    dark = 0x542637,
    cocoa = 0x994b30,
    caramel = 0xd77a39;
  for (const end of [-1, 1]) {
    const z = end * 1.12;
    m.box(dark, 0, 3.341, z, 1.61, 0.04, 1.02);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.392;
      for (const row of [-1, 1]) {
        const tile = new T.CylinderGeometry(0.22, 0.26, 0.09, 4)
          .rotateY(Math.PI / 4)
          .scale(1, 1, 1.22);
        m.add(tile, cocoa, x, 3.402, z + row * 0.246);
      }
    }
    for (const side of [-1, 1]) {
      m.box(dark, side * 1.04, 1.56, z, 0.031, 0.52, 1.32);
      for (let j = -1; j <= 1; j++) {
        const tile = new T.CylinderGeometry(0.232, 0.27, 0.031, 4)
          .rotateY(Math.PI / 4)
          .scale(1.1, 1, 1)
          .rotateZ((-side * Math.PI) / 2);
        m.add(
          tile,
          j === 0 ? caramel : cocoa,
          side * 1.071,
          1.56,
          z + j * 0.422,
        );
      }
    }
  }
  m.finish(parent, "Chocolate coach");
}
