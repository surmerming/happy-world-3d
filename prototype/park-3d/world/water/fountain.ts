import { quality } from "../../core/quality";
import * as THREE from "three";
import { garden } from "../garden";
import { FountainFx, type FountainJet } from "../../interiors/common/fountain";
import { createSplashPadWater } from "./splash-pad";
import type { LakeInfo } from "./shader";

export function createFountain(
  lakeMesh: THREE.Mesh,
  lake: LakeInfo,
): (time: number, tide?: number, still?: boolean) => number {
  if (!lakeMesh.parent) return () => 0;
  const density =
    !garden || quality === "high" ? 1 : quality === "medium" ? 0.75 : 0.5;
  const jets: FountainJet[] = [];
  for (const [count, fraction, height, inward] of [
    [28, 0.75, 11.2, 1.65],
    [16, 0.42, 15.4, 0.85],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count;
      const x = Math.cos(a),
        z = Math.sin(a);
      jets.push({
        base: [
          lake.cx + lake.rx * fraction * x,
          -0.36,
          lake.cz + lake.rz * fraction * z,
        ],
        vy: height * (1 + 0.06 * Math.cos(4 * a)),
        vx: -inward * x,
        vz: -inward * z,
        count: garden ? 64 * density : 38,
        spread: 0.53,
        radius: 0.23,
      });
    }
  }
  jets.push({
    base: [lake.cx, -0.36, lake.cz],
    count: 320 * density,
    vy: 19.6,
    spread: 0.87,
    radius: 0.47,
  });
  const fountain = new FountainFx(
    lakeMesh.parent,
    jets,
    garden ? { centre: new THREE.Vector2(lake.cx, lake.cz) } : {},
  );
  const splashPad = garden ? createSplashPadWater(lakeMesh.parent) : undefined;
  return (time, tide = -1, still = false) => {
    // Keep the rise and fall legible even at the initial map scale.
    fountain.power = 0.93 + 0.11 * Math.sin(time * 2.1);
    if (tide >= 10) {
      const finale = Math.sin(((tide - 10) * Math.PI) / 2);
      fountain.power += 0.34 * finale * finale;
    }
    // The lagoon clears for two dolphin jumps unless a tide show is playing.
    const beat = (time + 12) % 38;
    if (garden && tide < 0)
      fountain.power *=
        THREE.MathUtils.smoothstep(beat, 10, 13) *
        (1 - THREE.MathUtils.smoothstep(beat, 35, 38));
    fountain.update(
      time,
      0,
      tide < 0 ? 0 : THREE.MathUtils.smoothstep(tide, 0, 2),
    );
    splashPad?.(still ? 0 : time);
    return fountain.power;
  };
}
