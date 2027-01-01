import * as T from "three";
import { Model, v, ivory, ink, gold, sin, cos, PI } from "./kit";

export function neighbours(root: T.Group, ducks?: T.Vector4[]) {
  let explorer: T.Object3D | undefined;
  const actions: ((t: number) => void)[] = [];
  for (const [kind, x, y, z] of [
    ["pig", 93.5, 0.23, -9.9],
    ["deer", 63, 0.18, -72],
    ["squirrel", 54, 0.21, -71],
  ] as const) {
    const m = new Model(),
      pig = kind === "pig",
      deer = kind === "deer",
      fur = pig ? 0xff958c : deer ? 0xc67939 : 0xb15327;
    const h = pig ? 0.68 : deer ? 1.24 : 0.52;
    m.oval(fur, 0, h, 0, 0.56, 0.55, 0.93, 2);
    m.oval(fur, 0, h + 0.33, 0.68, 0.41, 0.48, 0.42, 1);
    if (deer)
      for (const s of [-1, 1])
        for (let j = 0; j < 6; j++)
          m.oval(
            ivory,
            0.49 * s,
            h + 0.17 * sin(j * 3),
            -0.48 + j * 0.18,
            0.078,
          );
    const body = m.finish(root, "Meadow " + kind);
    const head = new Model();
    head.oval(fur, 0, 0, 0, 0.51, 0.48, 0.54, 2);
    head.oval(pig ? 0xff647f : ivory, 0, -0.14, 0.43, 0.32, 0.21, 0.26, 1);
    for (const s of [-1, 1]) {
      head.oval(ink, 0.28 * s, 0.08, 0.41, 0.066, 0.085, 0.064, 1);
      head.oval(pig ? ink : 0x593028, s * 0.11, -0.12, 0.67, 0.047);
      head.oval(fur, 0.32 * s, 0.42, 0, 0.15, 0.27, 0.11, 1);
      if (deer) {
        head.rod(
          0x66381c,
          v(0.25 * s, 0.4, -0.14),
          v(0.47 * s, 0.95, -0.13),
          0.058,
        );
        head.rod(
          0x66381c,
          v(0.36 * s, 0.65, -0.14),
          v(0.68 * s, 0.84, -0.12),
          0.046,
        );
      }
    }
    const face = head.finish(body, "Nose");
    face.position.set(0, h + (deer ? 0.85 : 0.36), 0.86);
    const legs: T.Mesh[] = [];
    for (const s of [-1, 1])
      for (const a of [-1, 1]) {
        const limb = new Model();
        limb.drum(fur, 0, -h * 0.46, 0, 0.15, 0.093, h * 0.93, 7);
        limb.oval(ink, 0, -h * 0.92, 0.035, 0.13, 0.095, 0.155);
        const leg = limb.finish(body, "Hoof");
        leg.position.set(s * 0.32, h, a * 0.51);
        legs.push(leg);
      }
    const tail = new Model();
    if (kind === "squirrel")
      tail.line(
        fur,
        0.31,
        [0, 0, 0],
        [0, 0.43, -0.62],
        [0, 1.55, -0.69],
        [0, 1.72, -0.14],
      );
    else tail.oval(pig ? fur : ivory, 0, 0.08, -0.08, 0.13, 0.21, 0.22);
    const brush = tail.finish(body, "Tail");
    brush.position.set(0, h, -0.84);
    body.scale.setScalar(deer ? 1.03 : pig ? 0.75 : 0.46);
    let previous = 0,
      angle = 0,
      stride = 0;
    const radius = pig ? 1.25 : 1.8;
    const home = v(x, y, z),
      goal = home.clone();
    body.position.copy(home);
    actions.push((t) => {
      const dt = T.MathUtils.clamp(t - previous, 0, 0.1);
      previous = t;
      const phase = (t + x) % 32;
      const nearby =
        explorer?.visible && explorer.position.distanceToSquared(home) < 36;
      const resting =
        !nearby &&
        (phase < 4 ||
          (root.parent?.userData.lightMode === "night" && phase < 17));
      const grazing = !nearby && !resting && phase < 13;
      const fast = !nearby && phase > 26;
      const pace =
        resting || grazing
          ? 0
          : (pig ? 0.43 : deer ? 0.28 : 1.1) * (fast ? 2.6 : 1);
      angle += dt * pace;
      goal.set(x + radius * cos(angle), y, z + (pig ? 0.92 : 1.3) * sin(angle));
      if (nearby) {
        goal.copy(explorer!.position).setY(y).sub(home);
        goal
          .setLength(Math.min(radius, Math.max(0, goal.length() - 1.4)))
          .add(home);
      }
      if (resting || grazing) goal.copy(body.position);
      const dx = goal.x - body.position.x,
        dz = goal.z - body.position.z;
      const step = Math.min(1, dt * (nearby ? 2 : 5));
      const moving = Math.hypot(dx, dz) * step;
      stride += moving * (deer ? 4 : 7);
      const gait =
        Math.min(1, (moving / Math.max(0.001, dt)) * 2) * sin(stride);
      body.position.x += dx * step;
      body.position.z += dz * step;
      const facing = nearby
        ? Math.atan2(
            explorer!.position.x - body.position.x,
            explorer!.position.z - body.position.z,
          )
        : Math.atan2(dx, dz);
      if (nearby || moving > 0.0001)
        body.rotation.y +=
          Math.atan2(
            sin(facing - body.rotation.y),
            cos(facing - body.rotation.y),
          ) * step;
      const fold = T.MathUtils.damp(
        legs[0].rotation.z,
        resting ? 1.35 : 0,
        6,
        dt,
      );
      body.position.y =
        y -
        h * body.scale.x * (1 - cos(fold)) * 0.6 +
        (kind === "squirrel" ? 0.23 : 0.055) * Math.abs(gait);
      body.userData.behaviour = nearby
        ? "greet"
        : resting
          ? "sleep"
          : grazing
            ? "graze"
            : fast
              ? "run"
              : "walk";
      face.rotation.x = T.MathUtils.damp(
        face.rotation.x,
        nearby
          ? -0.18
          : resting
            ? 0.68
            : grazing
              ? 0.94 + 0.12 * sin(4 * t)
              : 0.15 + 0.16 * sin(t),
        6,
        dt,
      );
      face.position.y = T.MathUtils.damp(
        face.position.y,
        h +
          (deer ? 0.85 : 0.36) -
          (grazing ? 0.63 * h : resting ? 0.24 * h : 0),
        7,
        dt,
      );
      brush.rotation.y = (nearby ? 0.68 : 0.24) * sin(5 * t);
      legs.forEach((leg, i) => {
        leg.rotation.x = gait * (i === 0 || i === 3 ? 0.42 : -0.42);
        leg.rotation.z = i < 2 ? fold : -fold;
      });
    });
  }
  for (let i = 0; i < 4; i++) {
    const duck = new Model();
    duck.oval(i ? gold : ivory, 0, 0, 0, 0.29, 0.27, 0.48, 1);
    duck.oval(i ? gold : 0x207765, 0, 0.32, 0.26, 0.24, 0.24, 0.24, 1);
    duck.oval(0xff912d, 0, 0.28, 0.51, 0.16, 0.057, 0.17, 1);
    for (const s of [-1, 1]) duck.oval(ink, s * 0.16, 0.38, 0.41, 0.04);
    const bird = duck.finish(root, "Lake duck");
    bird.scale.setScalar(i ? 0.64 : 1.23);
    actions.push((t) => {
      const a = t * 0.34 - i * 0.32;
      bird.position.set(
        -15 + 6 * cos(a),
        -0.29 + 0.05 * sin(t * 4 + i),
        -7 + 4 * sin(a),
      );
      bird.rotation.y = Math.atan2(-6 * sin(a), 4 * cos(a));
      ducks?.[i].set(
        bird.position.x,
        bird.position.z,
        sin(bird.rotation.y),
        cos(bird.rotation.y),
      );
    });
  }
  return (time: number) => {
    explorer ??= root.parent?.getObjectByName("Explorer");
    actions.forEach((fn) => fn(time));
  };
}
