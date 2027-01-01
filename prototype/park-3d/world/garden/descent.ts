import { RIDGE_RISE } from "../garden/elevation";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

export type DescentId = "zipline" | "alpine_slide";
export const isDescent = (id: string): id is DescentId =>
  id === "zipline" || id === "alpine_slide";
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const wood = 0x80422c,
  oak = 0xe6a963,
  ivory = 0xfff0c9,
  steel = 0x244358,
  gold = 0xffb528,
  teal = 0x068889,
  coral = 0xe64d32;
const sides = [-1, 1],
  up = v(0, 1, 0);

// Coordinates follow the trolley axle or the centre of the twin rails.
function route(zip: boolean) {
  if (zip)
    return new T.QuadraticBezierCurve3(
      v(56.1, 24.45+RIDGE_RISE, -111.4),
      v(40.3, 8.1+RIDGE_RISE*.5, -97.7),
      v(24.5, 5.35, -84),
    );
  const track = new T.CatmullRomCurve3([
    v(86, 20.35, -124),
    v(86.8, 20, -121),
    v(92, 19, -118.2),
    v(104, 17.3, -119),
    v(115, 15, -118),
    v(120, 13.8, -113),
    v(118, 12.5, -107),
    v(110, 11.5, -102),
    v(96, 10, -103),
    v(87, 8.7, -100),
    v(84, 7.7, -94),
    v(87, 6.4, -89),
    v(88, 4.5, -83),
    v(85, 2.5, -78),
    v(83, 1.25, -73),
    v(83, 1.16, -70),
  ]);
  // Blend into the original runout without raising the valley platform.
  track.points.forEach((point,i)=>{
    point.y += RIDGE_RISE * (1 - T.MathUtils.smoothstep(i, 0, track.points.length-2));
  });
  track.arcLengthDivisions = 600;
  return track;
}
function platform(
  p: Parts,
  x: number,
  y: number,
  z: number,
  zip: boolean,
  top: boolean,
) {
  const c = zip ? teal : coral;
  p.box(wood, x, y - 0.41, z, 5, 0.75, 5);
  for (let i = -4; i <= 4; i++)
    p.box(i % 2 ? oak : 0xd3975a, x + i * 0.55, y - 0.04, z, 0.54, 0.09, 5);
  p.box(gold, x, y - 0.26, z, 5.04, 0.1, 5.04);
  for (const s of sides) {
    for (const d of sides) {
      const a = x + 2.15 * s,
        b = z + 2.14 * d;
      if (!top) p.box(wood, a, y / 2 - 0.3, b, 0.32, y, 0.32);
      if (zip && ((top && s < 0 && d > 0) || (!top && s > 0 && d < 0)))
        continue;
      p.box(wood, a, y + 0.56, b, 0.18, 1.12, 0.18);
      p.add(new T.IcosahedronGeometry(0.19, 1), gold, a, y + 1.18, b);
    }
    if (top ? !zip || s > 0 : !zip && s > 0)
      p.box(ivory, x + s * 2.15, y + 1, z, 0.12, 0.14, 4.3);
    const a = x + s * 1.93,
      b = z + (top ? -1.45 : 1.85);
    p.box(wood, a, y + 2, b, 0.31, 4, 0.31);
    p.box(gold, a, y + 3.35, b, 0.4, 0.24, 0.4);
    p.rod(wood, v(a, y + 2.7, b), v(x + s * 0.75, y + 3.85, b), 0.11);
  }
  const b = z + (top ? -1.45 : 1.85);
  p.box(wood, x, y + 3.88, b, 4.75, 0.41, 0.5);
  for (const s of sides)
    p.box(c, x, y + 4.3, b + 0.53 * s, 5.3, 0.22, 1.3, s * 0.44);
  p.box(gold, x, y + 4.6, b, 5.45, 0.14, 0.18);
  if (zip) {
    const attach = top ? v(56.1, 24.45+RIDGE_RISE, -111.4) : v(24.5, 5.35, -84);
    p.rod(steel, v(x, y + 3.8, b), attach, 0.11);
    if (top) p.rod(steel, v(x - 1.93, y + 3.8, b), attach, 0.11);
  }
  if (!top) {
    for (let i = 0; i < 9; i++) {
      const h = ((9 - i) * y) / 9;
      p.box(
        i % 2 ? oak : 0xcd864a,
        x + (zip ? 2.7 + i * 0.38 : -2.7 - i * 0.38),
        h / 2,
        z,
        0.4,
        h,
        2.5,
      );
    }
  }
}

function vehicle(zip: boolean, mat: T.Material) {
  const p = new Parts();
  if (zip) {
    p.box(gold, 0, 0, 0, 0.32, 0.24, 0.68);
    for (const s of sides) {
      p.add(
        new T.CylinderGeometry(0.15, 0.15, 0.36, 12).rotateZ(Math.PI / 2),
        steel,
        0,
        0.13,
        s * 0.19,
      );
      p.rod(steel, v(0, -0.12, 0), v(s * 0.53, -0.87, 0.66), 0.033);
      p.rod(teal, v(s * 0.53, -0.87, 0.66), v(s * 0.35, -2.22, -0.13), 0.056);
      p.rod(steel, v(s * 0.35, -2.22, -0.13), v(0, -0.2, -0.25), 0.035);
    }
    p.rod(gold, v(-0.61, -0.87, 0.66), v(0.61, -0.87, 0.66), 0.052);
    p.box(coral, 0, -2.26, 0, 0.85, 0.17, 0.74);
  } else {
    p.add(new RoundedBoxGeometry(1.37, 0.35, 2.35, 2, 0.17), coral, 0, 0.34, 0);
    p.box(steel, 0, 0.57, -0.32, 1.04, 0.2, 1.15);
    p.box(teal, 0, 1, -0.88, 1.12, 1, 0.25, -0.14);
    p.add(
      new RoundedBoxGeometry(1.4, 0.61, 0.53, 2, 0.17),
      gold,
      0,
      0.69,
      1.04,
    );
    p.box(ivory, 0, 0.82, 1.31, 0.82, 0.11, 0.02);
    for (const s of sides) {
      p.box(coral, s * 0.63, 0.63, 0, 0.17, 0.48, 2);
      p.rod(steel, v(s * 0.52, 0.5, 0.2), v(s * 0.52, 1, 0.55), 0.055);
      p.rod(teal, v(s * 0.52, 1, 0.42), v(s * 0.52, 1, 0.81), 0.078);
      for (const d of sides)
        p.add(
          new T.CylinderGeometry(0.19, 0.19, 0.22, 12).rotateZ(Math.PI / 2),
          steel,
          0.53 * s,
          0.16,
          d * 0.78,
        );
    }
  }
  const car = p.mesh(mat);
  const seat = zip ? -2.16 : 0.68;
  for (const s of sides) {
    p.rod(0x354867, v(0.18 * s, seat, 0), v(0.21 * s, seat + 0.06, 0.48), 0.13);
    p.rod(
      0x354867,
      v(0.21 * s, seat + 0.06, 0.48),
      v(0.22 * s, seat - (zip ? 0.41 : 0.14), 0.72),
      0.11,
    );
    p.add(
      new RoundedBoxGeometry(0.23, 0.17, 0.36, 1, 0.07),
      ivory,
      0.22 * s,
      seat - (zip ? 0.47 : 0.16),
      0.81,
    );
  }
  car.add(p.mesh(mat));
  p.drum(teal, 0, seat + 0.36, -0.04, 0.32, 0.26, 0.68, 8);
  p.add(new T.IcosahedronGeometry(0.26, 1), 0xffc298, 0, seat + 0.9, 0.03);
  p.add(
    new T.SphereGeometry(0.31, 12, 6, 0, Math.PI * 2, 0, 1.75),
    gold,
    0,
    seat + 0.92,
    0.03,
  );
  for (const s of sides) {
    p.rod(
      teal,
      v(s * 0.24, seat + 0.59, 0),
      v(s * 0.36, seat + 0.42, 0.26),
      0.107,
    );
    p.rod(
      0xffc298,
      v(s * 0.36, seat + 0.42, 0.26),
      v(s * (zip ? 0.43 : 0.52), zip ? -0.88 : 1, 0.66),
      0.079,
    );
  }
  const rider = p.mesh(mat);
  car.add(rider);
  return { car, rider };
}

export function buildDescent(id: DescentId, parsed: ExteriorParse) {
  const zip = id === "zipline",
    curve = route(zip),
    length = curve.getLength(),
    p = new Parts();
  const group = new T.Group(),
    mat = new T.MeshStandardMaterial({ vertexColors: true });
  group.userData.poiId = id;
  const lights: T.Vector3[] = [];
  const end = curve.getPointAt(1);
  const launch = zip ? v(58, 21, -113.5) : v(86, 20, -124);
  launch.y+=RIDGE_RISE;
  platform(p, launch.x, launch.y, launch.z, zip, true);
  platform(p, end.x, zip ? 1.9 : 0.8, end.z, zip, false);
  for (const s of sides) {
    p.rod(
      wood,
      v(launch.x + 2 * s, (zip ? 14 : 15)+RIDGE_RISE, zip ? -122 : -128),
      v(launch.x + 2 * s, launch.y - 0.55, launch.z + 2),
      0.27,
    );
    lights.push(
      v(launch.x + 1.93 * s, launch.y + 3.36, launch.z - 1.45),
      v(end.x + 1.93 * s, (zip ? 1.9 : 0.8) + 3.36, end.z + 1.85),
    );
  }
  const count = Math.ceil(length / 0.65);
  const samples = curve.getSpacedPoints(count);
  // The bank comes from the local change of heading, shared by track and sled.
  function frame(t: number) {
    const tangent = curve.getTangentAt(t);
    const a = curve.getTangentAt(Math.max(0, t - 0.025)),
      b = curve.getTangentAt(Math.min(1, t + 0.025));
    const bank = zip ? 0 : T.MathUtils.clamp(a.cross(b).y * -0.32, -0.22, 0.22);
    const right = up
      .clone()
      .cross(tangent)
      .normalize()
      .applyAxisAngle(tangent, bank);
    return { tangent, right, bank };
  }
  for (let i = 0; i <= count; i++) {
    const a = samples[i],
      b = samples[i + 1];
    if (zip) {
      if (b) p.rod(steel, a, b, 0.049);
      continue;
    }
    const { right } = frame(i / count);
    if (b) {
      const next = frame((i + 1) / count).right;
      p.rod(
        teal,
        a.clone().addScaledVector(up, -0.28),
        b.clone().addScaledVector(up, -0.28),
        0.19,
      );
      for (const s of sides) {
        p.rod(
          ivory,
          a.clone().addScaledVector(right, 0.53 * s),
          b.clone().addScaledVector(next, 0.53 * s),
          0.083,
        );
      }
    }
    if (i % 2 === 0)
      p.rod(
        steel,
        a.clone().addScaledVector(right, -0.72),
        a.clone().addScaledVector(right, 0.72),
        0.088,
      );
    if (i % 6 === 0) {
      for (const s of sides) {
        const lamp = a.clone().addScaledVector(right, s * 0.73);
        p.add(new T.IcosahedronGeometry(0.123), gold, lamp.x, lamp.y, lamp.z);
        lights.push(lamp);
      }
    }
    if (
      i % 12 === 4 &&
      a.y > 1.8 &&
      Math.abs(a.z + 111) > 4 &&
      !(a.z > -105 && a.z < -92 && a.x < 99)
    ) {
      p.drum(0x276263, a.x, a.y / 2 - 0.21, a.z, 0.22, 0.43, a.y - 0.4, 8);
      p.drum(gold, a.x, a.y - 0.68, a.z, 0.32, 0.32, 0.22, 8);
      for (const s of sides)
        p.rod(
          steel,
          a.clone().addScaledVector(up, -1.5),
          a.clone().addScaledVector(right, s * 0.58),
          0.081,
        );
    }
  }
  parsed.treeItems = parsed.treeItems.filter(
    ([, x, y, z]) =>
      !samples.some((a) => a.y - y < 15 && Math.hypot(x - a.x, z - a.z) < 4.8),
  );
  const { car, rider } = vehicle(zip, mat);
  group.add(p.mesh(mat), car);
  let elapsed = 0,
    speed = 1,
    onboard = false,
    hold = 0;
  const duration = zip ? 9 : 16;
  const ride = {
    id,
    group,
    lights,
    anchor: curve.getPointAt(zip ? 0.55 : 0.43),
    paused: false,
    braking: false,
    finished: false,
    progress: 0,
    board() {
      onboard = true;
      rider.visible = false;
      elapsed = hold = 0;
      speed = 1;
      ride.finished = ride.paused = ride.braking = false;
      ride.update(0);
    },
    leave() {
      onboard = false;
      rider.visible = true;
      ride.paused = ride.braking = false;
    },
    update(dt: number) {
      if (!ride.paused) {
        speed = T.MathUtils.damp(speed, ride.braking ? 0.35 : 1, 7, dt);
        if (elapsed >= duration) {
          if (!onboard && (hold += dt) > 2) {
            elapsed = hold = 0;
            speed = 1;
          }
        } else elapsed = Math.min(duration, elapsed + dt * speed);
      }
      const t = elapsed / duration;
      ride.finished = t >= 1;
      // Ease out of the gate and brake smoothly on the runout.
      const u = t * t * (3 - 2 * t);
      ride.progress = u;
      curve.getPointAt(u, car.position);
      const { tangent, bank } = frame(u);
      car.rotation.set(
        zip ? 0 : -Math.asin(tangent.y),
        Math.atan2(tangent.x, tangent.z) +
          (zip ? 0.72 * T.MathUtils.smoothstep(u, 0.85, 1) : 0),
        zip ? 0.034 * Math.sin(t * 18) * Math.sin(t * Math.PI) : bank,
        "YXZ",
      );
    },
    seat(out: T.Vector3) {
      out
        .set(0, zip ? -1.27 : 1.74, zip ? 0.02 : -0.35)
        .applyQuaternion(car.quaternion)
        .add(car.position);
    },
    view() {
      const { tangent, bank } = frame(ride.progress);
      return {
        pitch: Math.asin(tangent.y) * (zip ? 0.74 : 1) - (zip ? 0.065 : 0.16),
        yaw:
          Math.atan2(-tangent.x, -tangent.z) +
          (zip ? 0.72 * T.MathUtils.smoothstep(ride.progress, 0.85, 1) : 0),
        roll: zip ? -car.rotation.z : -bank * 0.74,
      };
    },
  };
  ride.update(0);
  return ride;
}
