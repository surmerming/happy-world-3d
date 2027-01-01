import { boardwalk, freeboard } from "./landing";
import * as T from "three";
import { Model, gold, ivory, rose, teal, v, sin } from "./kit";
import { tr } from "../../locale";

// Model units per second. Both tributaries drain into a common wetland.
export function reservoirs() {
  const state = {
    snow: 60,
    lake: 80,
    marsh: 70,
    level: 0,
    input: 0,
    output: 0,
    flow: [2, 2, 4],
  };
  return {
    state,
    step(dt: number, rain: boolean) {
      const a = state.snow * (1 - Math.exp(-dt / 30)),
        b = state.lake * (1 - Math.exp(-dt / 40)),
        out = state.marsh * (1 - Math.exp(-dt / 17.5));
      const input = dt * (rain ? 7 : 4);
      state.input += input;
      state.output += out;
      state.snow += input * 0.5 - a;
      state.lake += input * 0.5 - b;
      state.marsh += a + b - out;
      // Stage above the dry-season datum, limited by the bridge soffit.
      state.level = 0.24 * T.MathUtils.smoothstep(state.marsh, 70, 122.5);
      if (dt > 0) state.flow = [a / dt, b / dt, out / dt];
    },
  };
}
// The two inlets meet south of the aviary. Keep a level pool below both decks.
export const pool = -4.65;
const marsh = [-152, 51];
export const reaches = [
  [[-147, 33], [-146, 39], [-147, 46], marsh],
  [[-122, 56], [-129, 57], [-136, 56], [-144, 53], marsh],
  [marsh, [-161, 51], [-174, 49], [-186, 46], [-196, 45], [-208, 45]],
].map((line) => new T.CatmullRomCurve3(line.map(([x, z]) => v(x, pool, z))));

export function boat(scene: T.Scene, camera: T.PerspectiveCamera) {
  const hull = new Model();
  hull.oval(teal, 0, 0.18, 0, 0.89, 0.46, 1.88, 2);
  hull.oval(ivory, 0, 0.38, 0, 0.83, 0.34, 1.77, 2);
  hull.oval(0x914e36, 0, 0.52, 0, 0.7, 0.24, 1.5, 2);
  hull.oval(ivory, 0, 0.73, 1.12, 0.42, 0.54, 0.47, 1);
  hull.line(
    ivory,
    0.19,
    [0, 0.65, 1.12],
    [0, 1.2, 1.65],
    [0, 1.76, 1.38],
    [0, 2, 1.67],
  );
  hull.oval(ivory, 0, 2, 1.7, 0.32, 0.3, 0.38, 1);
  hull.oval(gold, 0, 1.96, 2, 0.19, 0.11, 0.34);
  for (const s of [-1, 1]) {
    hull.oval(0x142832, s * 0.265, 2.05, 1.78, 0.055);
    hull.oval(ivory, s * 0.68, 0.51, -0.37, 0.3, 0.43, 0.91, 1);
    hull.oval(rose, s * 0.38, 0.82, -0.31, 0.29, 0.29, 0.23, 1);
  }
  const ship = hull.finish(scene, "Swan ferry");
  const dock = new Model();
  for (const sign of [-1, 1]) {
    const z = 33 + sign * 3;
    dock.box(0x184853, -203.38, -0.42, z, 7.12, 0.7, 1.54);
    dock.box(ivory, -203.38, -0.2, z, 7.14, 0.12, 1.56);
    for (let k = 0; k < 4; k++) {
      const x = -200.35 - k * 2;
      dock.drum(0x193749, x, -0.21, z - sign * 0.87, 0.13, 0.13, 0.68, 10);
      dock.drum(ivory, x, -0.06, z - sign * 0.87, 0.135, 0.135, 0.1, 10);
    }
    for (let i = 0; i < 14; i++)
      dock.box(
        i % 2 ? 0xc7834f : 0xdb9655,
        -200 - i * 0.52,
        0.06,
        33 + sign * 3.0,
        0.5,
        0.32,
        1.76,
      );
    for (let k = 0; k < 3; k++) {
      const x = -200 - 3 * k;
      dock.drum(teal, x, -0.44, 33 + sign * 3.3, 0.16, 0.18, 3);
      dock.oval(gold, x, 1.18, 33 + sign * 3.3, 0.24);
    }
    dock.drum(ivory, -206, 2.5, 33 + sign * 3.32, 0.055, 0.08, 4.9);
    dock.box(rose, -206.71, 4.42, 33 + sign * 3.32, 1.4, 0.89, 0.06);
  }
  const landing = dock.finish(scene, "Bay landing");
  landing.position.set(6, pool + freeboard, 12);
  landing.userData.align = boardwalk(scene);
  landing.userData.align(landing.position.y);
  const wake = new Model();
  for (const s of [-1, 1])
    for (let i = 0; i < 16; i++) {
      const u = i / 16;
      wake.oval(
        ivory,
        s * (0.74 + 0.92 * u),
        0.055,
        -0.6 - u * 2.9,
        0.13 + 0.06 * sin(i * 5),
        0.035,
        0.21,
      );
    }
  const foam = wake.finish(ship, "Swan wake", true);
  Object.assign(foam.material, {
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  ship.visible = false;
  let d = 0,
    offset = 0,
    speed = 1,
    branch = 1;
  const forward = v(0, 0, 0),
    side = v(0, 0, 0);
  return {
    ship,
    reset(i: number) {
      branch = i;
      d = 4.5;
      offset = 0;
      speed = 1;
      ship.visible = true;
    },
    toggle() {
      speed = speed ? 0 : 1;
      return !!speed;
    },
    update(dt: number, t: number, steer: number) {
      const route = reaches[branch],
        n = route.getLength(),
        length = n + reaches[2].getLength() - 9;
      const flows = scene.userData.hydro.flow;
      d = Math.min(
        length,
        d + dt * speed * (3.4 + (d < n ? flows[branch] : flows[2] / 2)),
      );
      const curve = d < n ? route : reaches[2],
        u = d < n ? d / n : (d - n) / curve.getLength();
      curve.getPointAt(u, ship.position);

      const ahead =
        d + 3 < n
          ? route.getPointAt((d + 3) / n)
          : reaches[2].getPointAt((d + 3 - n) / reaches[2].getLength());
      forward.subVectors(ahead, ship.position).normalize();
      side.set(-forward.z, 0, forward.x);
      offset = T.MathUtils.clamp(offset + steer * speed * dt * 2, -0.8, 0.8);
      ship.position.addScaledVector(
        side,
        offset * T.MathUtils.smoothstep(length - d, 0, 10),
      );
      const level = scene.userData.hydro.level ?? 0;
      ship.position.y += level + 0.06 * sin(3 * t);
      foam.visible = !!speed && d < length;
      foam.scale.x = 1 + 0.08 * sin(t * 7);
      foam.position.y = -0.06 * sin(3 * t);
      foam.material.opacity = 0.65 + 0.18 * sin(8 * t);
      ship.rotation.set(
        0.045 * sin(2 * t),
        Math.atan2(forward.x, forward.z),
        0.04 * sin(2.7 * t),
        "YXZ",
      );
      // Ease out on the final straight so both pontoons frame a portrait view.
      const approach =
        (1 - T.MathUtils.smoothstep(camera.aspect, 0.46, 1)) *
        (1 - T.MathUtils.smoothstep(length - d, 0, 14));
      const back = d - 3.85 - 5.6 * approach;
      if (back < n) route.getPointAt(back / n, camera.position);
      else
        reaches[2].getPointAt((back - n) / curve.getLength(), camera.position);
      camera.position.y = pool + 3.45 + 6.6 * approach;
      camera.lookAt(ahead.lerp(ship.position, 0.52).setY(pool + level + 0.52));
      return d >= length
        ? tr("抵达外湾", "At the bay")
        : tr("距外湾 ", "Bay · ") + Math.ceil(length - d) + " m";
    },
  };
}
