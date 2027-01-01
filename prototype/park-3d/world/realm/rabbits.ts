import * as T from "three";
import { Model, ivory, ink, sin, cos } from "./kit";

// The two rabbits share a trail. The follower lands two bounds behind.
export function rabbits(scene: T.Scene) {
  const pair = [ivory, 0xd7975d].map((coat, i) => {
    const m = new Model();
    m.oval(coat, 0, 0.34, 0, 0.28, 0.29, 0.48, 1);
    m.oval(coat, 0, 0.54, 0.33, 0.25, 0.25, 0.24, 1);
    m.oval(ivory, 0, 0.35, -0.45, 0.13, 0.13, 0.13, 1);
    m.oval(0xee857e, 0, 0.51, 0.57, 0.043);
    for (const s of [-1, 1]) {
      m.oval(coat, s * 0.115, 0.84, 0.25, 0.08, 0.26, 0.08, 1);
      m.oval(0xf6ab99, s * 0.115, 0.85, 0.305, 0.044, 0.185, 0.026, 1);
      m.oval(ink, s * 0.14, 0.58, 0.51, 0.04);
      for (const z of [-0.23, 0.25])
        m.oval(ivory, s * 0.15, 0.08, z, 0.115, 0.084, 0.17, 1);
    }
    const bunny = m.finish(scene, i ? "Meadow companion" : "Meadow rabbit");
    bunny.scale.setScalar(i ? 0.83 : 1);
    return bunny;
  });
  let explorer: T.Object3D | undefined,
    previous = 0,
    clock = 0;
  const offset = new T.Vector2();
  return (time: number, still: boolean) => {
    explorer ??= scene.getObjectByName("Explorer");
    const dt = T.MathUtils.clamp(time - previous, 0, 0.1);
    previous = time;
    const near =
      !still &&
      explorer?.visible &&
      Math.hypot(explorer.position.x - 103.2, explorer.position.z + 7.3) < 8;
    const sleeping = scene.userData.lightMode === "night" && !near;
    const dx = near ? explorer!.position.x - 103.2 : 0,
      dz = near ? explorer!.position.z + 7.3 : 0;
    const scale = Math.max(1, Math.hypot(dx, dz) / 0.85);
    offset.x = T.MathUtils.damp(offset.x, dx / scale, 2, dt);
    offset.y = T.MathUtils.damp(offset.y, dz / scale, 2, dt);
    if (!still && !sleeping && !near) clock += dt;
    pair.forEach((b, i) => {
      const phase = (clock - i * 0.09 + 7) % 7;
      const step = Math.min(11, Math.floor(phase / 0.42));
      const flight = T.MathUtils.clamp((phase - step * 0.42) / 0.33, 0, 1);
      const angle = ((step + flight - i * 2) * Math.PI) / 6;
      const hop = 4 * flight * (1 - flight);
      b.position.x = 103.2 + 2 * cos(angle) + offset.x;
      b.position.z = -7.3 + 1.18 * sin(angle) + offset.y;
      const yaw = near
        ? Math.atan2(
            explorer!.position.x - b.position.x,
            explorer!.position.z - b.position.z,
          )
        : Math.atan2(-2 * sin(angle), 1.18 * cos(angle));
      b.rotation.y +=
        Math.atan2(sin(yaw - b.rotation.y), cos(yaw - b.rotation.y)) *
        (still ? 1 : 1 - Math.exp(-10 * dt));
      b.scale.y = (i ? 0.83 : 1) * (sleeping ? 0.64 : 1);
      b.position.y = 0.23 + (sleeping || still || near ? 0 : 0.29 * hop);
      b.rotation.x = sleeping
        ? 0.1
        : near || still
          ? 0
          : phase > 5.04
            ? 0.23 + 0.07 * sin(time * 5)
            : 0.28 * hop * (1 - 2 * flight);
      b.userData.behaviour = sleeping
        ? "sleep"
        : near
          ? "greet"
          : still
            ? "idle"
            : phase > 5.04
              ? "graze"
              : i
                ? "chase"
                : "run";
    });
  };
}
