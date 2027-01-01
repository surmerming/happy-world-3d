import * as T from "three";
import { Model, ivory, cos, sin, v, seeded, PI } from "./kit";

export function spectacle(scene: T.Scene, flight: T.CatmullRomCurve3) {
  const rng = seeded(479),
    trail = new T.BufferGeometry(),
    count = 180;
  const position = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const seeds = Float32Array.from({ length: count }, rng);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++)
    new T.Color(i % 4 ? 0x93edff : 0xffd786)
      .multiplyScalar((1 - i / count) ** 1.4)
      .toArray(colors, 3 * i);
  trail.setAttribute("position", position);
  trail.setAttribute("color", new T.BufferAttribute(colors, 3));
  const stars = new T.Points(
    trail,
    new T.PointsMaterial({
      size: 1.27,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  stars.name = "Whale stardust";
  stars.frustumCulled = false;
  scene.add(stars);
  const comet = new Model();
  for (let i = 0; i < 24; i++)
    comet.oval(i < 3 ? ivory : 0x8dbafe, i * 1.28, i * 0.52, 0, 1 - i * 0.04);
  const meteor = comet.finish(scene, "Shooting star", true);
  const dolphin = new Model();
  dolphin.oval(0x418aa4, 0, 0, 0, 0.72, 0.74, 2, 2);
  dolphin.oval(0xc4ecec, 0, -0.32, 0.32, 0.65, 0.48, 1.67, 1);
  dolphin.oval(0x4a9db7, 0, -0.21, 1.9, 0.34, 0.21, 0.71, 1);
  dolphin.oval(0x367890, 0, 0, -1.76, 0.4, 0.37, 1.23, 1);
  dolphin.add(
    new T.ConeGeometry(0.49, 1.24, 6).rotateX(-0.44),
    0x30728c,
    0,
    0.92,
    -0.48,
  );
  for (const s of [-1, 1]) {
    dolphin.oval(0x182d47, 0.46 * s, 0.07, 1.38, 0.095);
    dolphin.oval(0x43849e, 0.48 * s, 0, -2.7, 0.75, 0.12, 0.45, 1);
    dolphin.add(
      new T.OctahedronGeometry(1).scale(0.72, 0.13, 0.43).rotateZ(-s * 0.52),
      0x3983a1,
      0.91 * s,
      -0.35,
      0.21,
    );
  }
  const jumper = dolphin.finish(scene, "Lagoon dolphin");
  const rings = new Model();
  for (const r of [1, 1.46, 1.82]) rings.ring(ivory, 0, 0, 0, r, 0.055);
  const ripple = rings.finish(scene, "Splash rings", true);
  Object.assign(ripple.material, { transparent: true, depthWrite: false });
  const sample = v(0, 0, 0);
  return (t: number, u: number, night: boolean, reduced: boolean) => {
    stars.visible = !reduced && u > 0.034 && u < 1.09;
    if (stars.visible) {
      for (let i = 0; i < count; i++) {
        const age = i / count,
          f = u - 0.034 - age * 0.06;
        flight.getPointAt(T.MathUtils.clamp(f, 0, 1), sample);
        const radius = (1 + age * 6) * seeds[i],
          a = seeds[(i + 1) % count] * PI * 2 + t * 0.55;
        position.setXYZ(
          i,
          sample.x + radius * sin(a),
          f < 0 || f > 1 ? -500 : sample.y + 7 + radius * cos(a) - age * 7,
          sample.z + radius * sin(2 * a),
        );
      }
      position.needsUpdate = true;
      stars.material.opacity = Math.min(1, (1.09 - u) * 10, (u - 0.034) * 45);
    }
    const flash = (t + 8) % 27;
    meteor.visible = !reduced && night && flash < 2.6;
    if (meteor.visible)
      meteor.position.set(92 - flash * 69, 180 - flash * 25, -148);
    const cycle = (t + 12) % 38,
      phase = cycle % 5;
    jumper.visible = !reduced && cycle < 10 && phase < 2.8;
    ripple.visible = !reduced && cycle < 10 && phase > 2.12;
    const dir = cycle < 5 ? 1 : -1;
    if (jumper.visible) {
      const f = phase / 2.8;
      jumper.position.set(
        13 + dir * (f - 0.5) * 14,
        -3.4 + 29 * f * (1 - f),
        10,
      );
      jumper.rotation.set(
        -Math.atan2(29 * (1 - 2 * f), 14),
        (dir * PI) / 2,
        0,
        "YXZ",
      );
    }
    if (ripple.visible) {
      ripple.position.set(13 + dir * 5, -0.28, 10);
      ripple.scale.setScalar(0.3 + phase - 2.12);
      ripple.material.opacity = (5 - phase) / 3;
    }
  };
}
