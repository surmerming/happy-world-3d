import { quality } from "../../core/quality";
import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const tau = 2 * Math.PI,
  sin = Math.sin,
  cos = Math.cos;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const polar = (a: number, r: number, y: number) => v(r * sin(a), y, r * cos(a));
const red = 0xe7452c,
  ivory = 0xfff5d8,
  navy = 0x143957,
  blue = 0x1177a0,
  gold = 0xffb630,
  teak = 0x854626;
const origin = v(-192, 0, -48);
const paint = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.72,
});
function oval(
  p: Parts,
  c: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h = w,
  d = w,
) {
  p.add(new T.SphereGeometry(1, 12, 8).scale(w, h, d), c, x, y, z);
}
function ring(p: Parts, c: number, r: number, y: number, t: number) {
  p.add(new T.TorusGeometry(r, t, 6, 40).rotateX(Math.PI / 2), c, 0, y, 0);
}
function railing(p: Parts, r: number, y: number, open = false) {
  const n = 32;
  for (let i = 0; i < n; i++) {
    if (open && i >= 6 && i < 10) continue;
    const a = (tau * i) / n,
      b = (tau * (i + 1)) / n;
    p.rod(ivory, polar(a, r, y), polar(a, r, y + 1.12), 0.064);
    for (const h of [0.48, 1.06])
      p.rod(
        h > 1 ? gold : ivory,
        polar(a, r, y + h),
        polar(b, r, y + h),
        0.056,
      );
  }
}
function lifebuoy(p: Parts, x: number, y: number, z: number) {
  for (let i = 0; i < 8; i++)
    p.add(
      new T.TorusGeometry(0.55, 0.125, 7, 6, tau / 8).rotateZ((i * tau) / 8),
      i % 2 ? red : ivory,
      x,
      y,
      z,
    );
}

function tower(p: Parts) {
  p.drum(navy, 0, 9.35, 0, 3.35, 3.65, 0.7);
  for (let i = 0; i < 6; i++) {
    const r = 3.18 - i * 0.18,
      y = 11.35 + 3.3 * i;
    p.drum(i % 2 ? ivory : red, 0, y, 0, r - 0.18, r, 3.3, 36);
    for (let j = 0; j < 6; j++) {
      if (!i && !j) continue;
      const a = (tau * j) / 6,
        pos = polar(a, r - 0.055, y);
      p.add(
        new T.TorusGeometry(0.39, 0.079, 6, 16).rotateY(a),
        gold,
        pos.x,
        y,
        pos.z,
      );
      p.add(
        new T.CylinderGeometry(0.38, 0.38, 0.07, 16)
          .rotateX(Math.PI / 2)
          .rotateY(a),
        navy,
        pos.x,
        y,
        pos.z,
      );
    }
  }
  p.box(navy, 0, 10.55, 3.14, 1.68, 2.1, 0.2);
  oval(p, navy, 0, 11.55, 3.14, 0.84, 0.84, 0.12);
  for (let i = -3; i <= 3; i++)
    p.box(i % 2 ? teak : 0xaf6431, i * 0.2, 10.32, 3.26, 0.19, 2.55, 0.12);
  oval(p, gold, 0.4, 10.37, 3.35, 0.105);
  lifebuoy(p, -1.95, 10.45, 2.66);
  // Admiralty anchor beside the door
  p.add(new T.TorusGeometry(0.24, 0.07, 6, 14), navy, 1.87, 11.54, 2.74);
  p.rod(navy, v(1.87, 11.35, 2.74), v(1.87, 9.8, 2.74), 0.1);
  p.box(navy, 1.87, 11, 2.74, 1.12, 0.15, 0.16);
  for (const s of [-1, 1])
    p.rod(navy, v(1.87, 9.8, 2.74), v(1.87 + s * 0.73, 10.33, 2.74), 0.1);
  p.drum(navy, 0, 29.9, 0, 3.6, 2.14, 1);
  ring(p, gold, 3.53, 30.4, 0.13);
  p.drum(ivory, 0, 30.57, 0, 3.56, 3.56, 0.3);
  railing(p, 3.44, 30.7);
  for (const y of [30.94, 34.4]) p.drum(navy, 0, y, 0, 2.32, 2.32, 0.48);
  for (let i = 0; i < 10; i++)
    p.rod(
      navy,
      polar((i * tau) / 10, 2.1, 31),
      polar((i * tau) / 10, 2.1, 34.4),
      0.11,
    );
  p.drum(blue, 0, 35.98, 0, 0.26, 3, 2.8);
  ring(p, gold, 2.96, 34.6, 0.11);
  for (let i = 0; i < 10; i++)
    p.rod(navy, polar((i * tau) / 10, 2.96, 34.6), v(0, 37.6, 0), 0.06);
  p.drum(gold, 0, 38.46, 0, 0.06, 0.11, 2.6);
  oval(p, gold, 0, 37.54, 0, 0.38);
  oval(p, gold, 0, 39.78, 0, 0.14);
  p.rod(gold, v(-1.22, 38.04, 0), v(1.24, 38.04, 0), 0.065);
  p.add(
    new T.ConeGeometry(0.28, 0.66, 4).rotateZ(-Math.PI / 2),
    gold,
    1.34,
    38.04,
    0,
  );
  p.box(gold, -1.07, 38.04, 0, 0.46, 0.55, 0.09);
}

function guest(
  p: Parts,
  x: number,
  y: number,
  z: number,
  c: number,
  photo = false,
) {
  for (const s of [-1, 1]) {
    p.box(navy, x + s * 0.14, y + 0.32, z, 0.2, 0.64, 0.24);
    p.rod(
      0xffbd86,
      v(x + s * 0.26, y + 1.14, z),
      v(x + s * 0.21, y + (photo ? 1.46 : 0.74), z + 0.33),
      0.095,
    );
  }
  p.drum(c, x, y + 0.94, z, 0.33, 0.27, 0.73, 9);
  oval(p, 0xffca95, x, y + 1.52, z, 0.28, 0.32, 0.27);
  oval(p, 0x4c3127, x, y + 1.68, z - 0.04, 0.31, 0.21, 0.3);
  if (photo) {
    p.box(navy, x, y + 1.46, z + 0.38, 0.43, 0.27, 0.22);
    oval(p, blue, x, y + 1.46, z + 0.49, 0.1);
  }
}

function coast(p: Parts) {
  const stone = [0x76828a, 0x989998, 0xb7b5a5, 0xd3cdb9];
  function rock(
    i: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    p.add(
      new T.DodecahedronGeometry(1).rotateY(i * 2.4).scale(w, h, d),
      stone[i % 4],
      x,
      y,
      z,
    );
  }
  p.drum(stone[0], 0, 4, 0, 8, 9, 8, 13);
  for (let i = 0; i < 19; i++) {
    const a = (i * tau) / 19;
    rock(i, 7.45 * sin(a), 2, 7.45 * cos(a), 2.5, 5.4 + sin(i * 8), 2.7);
  }
  // Arch follows the nearly straight segment of the west rail, datum y=.36.
  const axis = 14,
    arch = new T.Shape();
  arch.moveTo(-5, 0);
  arch.lineTo(-5, 8.64);
  arch.lineTo(5, 8.64);
  arch.lineTo(5, 0);
  arch.lineTo(3.65, 0);
  arch.absarc(0, 4, 3.65, 0, Math.PI, false);
  arch.lineTo(-3.65, 0);
  arch.closePath();
  p.add(
    new T.ExtrudeGeometry(arch, { depth: 12, bevelEnabled: false }),
    0x65656a,
    axis,
    0,
    -6,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const a = ((i + 0.5) * Math.PI) / 13;
      p.add(
        new T.BoxGeometry(0.95, 1.05, 1.04).rotateZ(a - Math.PI / 2),
        i === 6 ? ivory : stone[2 + (i % 2)],
        axis + 4.15 * cos(a),
        4 + 4.15 * sin(a),
        s * 6,
      );
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        p.box(
          stone[2 + (j % 2)],
          axis + side * 4.15,
          j + 0.5,
          s * 6,
          1.05,
          0.95,
          1.02,
        );
      for (let i = 0; i < 5; i++)
        rock(
          i,
          axis + side * 5.75,
          1.7,
          s * (1.38 * i),
          1.94,
          4 + 1.85 * cos(i),
          2.25,
        );
    }
  }
  for (let i = -4; i <= 4; i += 4) {
    p.box(navy, axis, 7.54, i, 1.34, 0.24, 0.64);
    p.box(0xffda74, axis, 7.37, i, 1.11, 0.17, 0.51);
  }
  // Planked bridge over the railway, then stairs to the aquarium path.
  p.drum(teak, 0, 8.45, 0, 8.7, 8.4, 0.94, 48);
  p.drum(0xe5ae65, 0, 8.96, 0, 8.65, 8.65, 0.12, 48);
  for (const r of [3.84, 4.04, 7.55, 8.46]) ring(p, ivory, r, 9.02, 0.056);
  railing(p, 8.43, 9, true);
  for (let i = 0; i < 33; i++)
    p.box(i % 3 ? 0xc88647 : 0xd49c5a, 8 + i * 0.46, 8.81, 0, 0.45, 0.4, 5.9);
  for (let i = 0; i < 32; i++) {
    const h = 8.99 - (i + 1) * 0.274;
    p.box(
      i % 2 ? 0xc88647 : 0xe3ac65,
      21,
      h - 0.19,
      3 + i * 0.48,
      3.98,
      0.39,
      0.5,
    );
  }
  for (const s of [-1, 1]) {
    const x = 21 + s * 1.94;
    for (let i = 0; i <= 8; i++) {
      const y = 8.99 - i * 1.096,
        z = 2.8 + i * 1.92;
      p.box(teak, x, (y + 1) / 2, z, 0.18, y + 1, 0.18);
    }
    for (const h of [9.48, 10])
      p.rod(teak, v(x, h, 2.8), v(x, h - 8.77, 18.16), 0.085);
    const end = s > 0 ? 19 : 23;
    for (let i = 8; i <= end; i++)
      p.box(teak, i, 9.5, s * 2.8, 0.15, 1.1, 0.15);
    for (const h of [9.48, 10])
      p.rod(teak, v(8, h, s * 2.8), v(end, h, s * 2.8), 0.08);
    lifebuoy(p, 13, 9.58, s * 2.94);
  }
  for (let i = 0; i < 5; i++)
    if (i !== 2)
      guest(
        p,
        10 + 1.57 * i,
        9.01,
        -0.81,
        [blue, gold, red, ivory, 0x36bfae][i],
      );
  // Landing and timber braces tie the steps into the park path.
  p.drum(0xe0c49b, 21, 0.07, 19.8, 3.48, 3.7, 0.24, 18);
  for (const x of [19.1, 22.9]) {
    p.rod(teak, v(x, 8.49, 2.84), v(x, 0.03, 17.8), 0.18);
    p.rod(teak, v(x, 0.03, 2.84), v(x, 5.25, 8.4), 0.13);
  }
  for (const s of [-1, 1]) {
    p.box(teak, 21, 8.44, s * 2.5, 4.2, 0.4, 0.38);
    p.box(teak, 22.55, 4.25, s * 2.5, 0.42, 8.5, 0.42);
    for (let j = 0; j < 5; j++)
      rock(
        j,
        axis + s * 5.5,
        4.75 - j * 0.65,
        6.32 + j * 0.52,
        1.5,
        2.66,
        1.54,
      );
  }
  // Pockets of coastal scrub, sea thrift and low junipers.
  for (const [x, y, z] of [
    [-8, 4.8, 5],
    [-5, 5.4, 6.3],
    [2, 5.5, 7],
    [8, 5.6, 6.9],
    [19.8, 5.7, 6.4],
    [19, 0, 14],
    [24, 0, 10],
    [18, 0, 17],
    [4, 0, 13],
    [1, 0, 21],
    [-8, 0, 23],
  ]) {
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4,
        r = 0.58 * Math.sqrt(j);
      const bx = x + r * sin(a),
        bz = z + r * cos(a),
        h = 1.28 - 0.34 * r;
      p.add(
        new T.DodecahedronGeometry(1).scale(0.84, h, 0.82),
        [0x527c32, 0x82a439, 0x9cb741][j % 3],
        bx,
        y,
        bz,
      );
      if (j % 2) oval(p, j % 3 ? ivory : gold, bx, y + h * 0.85, bz, 0.18);
    }
  }
  for (const x of [-7, -2]) {
    rock(2, x, 0.56, 18, 1.58, 1.42, 1.48);
  }
  // Tidal pool and broken breakwater.
  for (let i = 0; i < 32; i++) {
    const a = (i * tau) / 32;
    rock(
      i,
      -4 + 6.55 * sin(a),
      0.35,
      14 + 9.55 * cos(a),
      1.34 + 0.64 * cos(i),
      1.45 + sin(i * 8),
      1.66,
    );
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39;
    rock(i, -4 + 4 * sin(a), 0.43, 14 + 6 * cos(a), 0.84, 0.88, 0.8);
  }
}

// Seat faces along the tangent (+X). The cradle counter-rotates to keep its floor level.
function chair(kind: number) {
  const p = new Parts(),
    c = [0x139dd1, ivory, 0xff721e, 0x497caf][kind];
  oval(p, c, 0, 0, 0, 1.46, 0.76, 0.82);
  oval(p, ivory, 0.12, -0.29, 0, 1.26, 0.54, 0.79);
  oval(p, navy, -0.14, 0.56, 0, 0.84, 0.23, 0.58);
  p.box(navy, -0.77, 0.89, 0, 0.17, 0.85, 0.94);
  if (kind === 1) {
    oval(p, ivory, 1, 0.52, 0, 0.57, 0.67, 0.57);
    oval(p, gold, 1.54, 0.43, 0, 0.56, 0.16, 0.23);
  } else if (kind === 2) {
    for (const x of [-0.83, 0.47]) oval(p, ivory, x, 0, 0, 0.16, 0.74, 0.82);
    oval(p, c, -1.5, 0, 0, 0.45, 0.73, 0.23);
  } else {
    oval(p, c, -1.29, 0.19, 0, 0.56, 0.33, 0.33);
    if (kind === 3) oval(p, c, 1.4, -0.13, 0, 0.6, 0.18, 0.34);
  }
  for (const s of [-1, 1]) {
    if (kind !== 2) oval(p, c, -1.65, 0.42, s * 0.35, 0.4, 0.14, 0.49);
    oval(p, c, -0.27, 0.03, s * 0.83, 0.54, 0.17, kind === 1 ? 0.75 : 0.39);
    const y = kind === 1 ? 0.64 : 0.16,
      z = s * (kind === 1 ? 0.52 : 0.63);
    oval(p, navy, 1, y, z, 0.134);
    oval(p, ivory, 1.04, y + 0.045, z + s * 0.096, 0.043);
    p.rod(gold, v(-0.46, 0.34, s * 0.54), v(0.35, 1.04, s * 0.54), 0.058);
  }
  p.rod(gold, v(0.35, 1.04, -0.54), v(0.35, 1.04, 0.54), 0.058);
  return p.mesh(paint);
}
function swings(site: T.Group) {
  const p = new Parts(),
    rotor = new T.Group();
  site.add(rotor);
  // Open centre lets the canopy slide past the tower.
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24;
    p.add(
      new T.LatheGeometry(
        [
          new T.Vector2(7.18, -0.35),
          new T.Vector2(7.18, 0),
          new T.Vector2(3.18, 1.72),
        ],
        3,
        a,
        tau / 24,
      ),
      i % 2 ? ivory : blue,
      0,
      0,
      0,
    );
    p.rod(gold, polar(a, 3.18, 1.73), polar(a, 7.18, 0), 0.047);
    const pt = polar(a, 7.17, -0.35);
    oval(p, i % 2 ? red : gold, pt.x, pt.y, pt.z, 0.23);
  }
  ring(p, gold, 7.16, -0.34, 0.15);
  ring(p, red, 3.18, 1.74, 0.14);
  rotor.add(
    p.mesh(
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  for (const s of [-1, 1])
    for (const end of [-1, 1])
      p.rod(navy, v(0.48 * s, 0, 0), v(0.48 * s, -6.32, end * 0.51), 0.043);
  const chains = p.mesh(paint);
  // Keep the first whale free for the POV camera.
  p.drum(red, -0.19, 1.08, 0, 0.31, 0.27, 0.69, 9);
  oval(p, 0xffc58c, -0.14, 1.65, 0, 0.285, 0.32, 0.28);
  oval(p, 0x4a2f20, -0.21, 1.8, 0, 0.31, 0.24, 0.3);
  for (const side of [-1, 1]) {
    p.rod(
      0xfab57e,
      v(-0.15, 1.33, side * 0.27),
      v(0.35, 1.07, side * 0.32),
      0.092,
    );
    oval(p, navy, 0.11, 1.66, side * 0.12, 0.035);
  }
  const passenger = p.mesh(paint);
  const types = [0, 1, 2, 3].map(chair);
  const seats = Array.from({ length: 12 }, (_, i) => {
    const arm = new T.Group(),
      pivot = new T.Group(),
      seat = types[i % 4].clone();
    if (i % 3 !== 0) seat.add(passenger.clone());
    rotor.add(arm);
    arm.rotation.y = (i * tau) / 12;
    arm.add(pivot);
    pivot.position.set(0, -0.24, 6.52);
    pivot.add(chains.clone(), seat);
    seat.position.y = -6.32;
    return { pivot, seat };
  });
  return {
    seats,
    move(t: number) {
      // Integral of a smoothstep speed ramp. Three exact turns per 24 s.
      const edge = Math.min(t, 24 - t),
        u = T.MathUtils.clamp((edge - 2) / 5, 0, 1);
      const speed = u * u * (3 - 2 * u);
      const travel = edge < 7 ? 5 * u ** 3 * (1 - u / 2) : edge - 4.5;
      rotor.rotation.y = 1.32 + ((t < 12 ? travel : 15 - travel) * tau) / 5;
      rotor.position.y = 16.55 + 8.36 * T.MathUtils.smootherstep(edge, 0.6, 8);
      for (const [i, { pivot, seat }] of seats.entries()) {
        const tilt =
          Math.atan(1.53 * speed ** 2) + 0.024 * speed * sin(i * 3 + t * 2);
        pivot.rotation.x = -tilt;
        seat.rotation.x = tilt * 0.91;
      }
    },
  };
}

function wildlife(site: T.Group) {
  const p = new Parts();
  oval(p, ivory, 0, 0, 0, 0.22, 0.23, 0.76);
  oval(p, ivory, 0, 0.18, 0.54, 0.24);
  oval(p, gold, 0, 0.15, 0.81, 0.1, 0.08, 0.22);
  for (const s of [-1, 1]) oval(p, navy, 0.2 * s, 0.22, 0.62, 0.046);
  const bird = p.mesh(paint);
  const wings = [-1, 1].map((s) => {
    p.rod(ivory, v(0, 0, 0), v(s, 0.32, -0.12), 0.16);
    p.add(
      new T.ConeGeometry(0.23, 1.34, 5).rotateZ(-s * 1.84),
      ivory,
      s * 1.53,
      0.19,
      -0.24,
    );
    p.add(
      new T.ConeGeometry(0.11, 0.56, 5).rotateZ(-s * 1.84),
      navy,
      s * 2,
      -0.01,
      -0.24,
    );
    return p.mesh(paint);
  });
  const flock = Array.from({ length: 5 }, () => {
    const body = bird.clone(),
      pair = wings.map((w) => w.clone());
    body.add(...pair);
    site.add(body);
    return { body, pair };
  });
  return (time: number, alarm: number) => {
    flock.forEach(({ body, pair }, i) => {
      // Keep the two startled birds outside the swing envelope even during takeoff.
      const lift = i < 3 ? 1 : alarm;
      const perchX = i === 3 ? -7 : -2;
      const a =
        i < 3
          ? time * (0.35 + i * 0.034) + i * 2.4
          : Math.atan2(perchX, 18) +
            (i === 3 ? -1 : 1) * lift * (1.42 + 0.6 * sin(time * 0.85 + i));
      const r = i < 3 ? 14 + i * 0.96 : Math.hypot(perchX, 18) + lift * 2;
      body.position.set(
        r * sin(a),
        2.06 + lift * (24 + i * 1.52 + 2 * sin(a * 2) + alarm * 4),
        r * cos(a),
      );
      body.rotation.y = a + ((i === 3 ? -1 : 1) * Math.PI) / 2;
      body.rotation.z = 0.24 * lift;
      pair.forEach(
        (w, j) =>
          (w.rotation.z =
            (j ? 1 : -1) *
            (-0.65 * (1 - lift) + lift * (0.27 + 0.37 * sin(time * 7 + i)))),
      );
    });
  };
}

function beacon(site: T.Group) {
  const glass = new T.Mesh(
    new T.CylinderGeometry(2.06, 2.06, 3.2, 20),
    new T.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  glass.position.y = 32.7;
  site.add(glass);
  const lamp = new T.Mesh(
    new T.SphereGeometry(1.48, 20, 12),
    new T.MeshBasicMaterial({ color: 0xfff7b8 }),
  );
  lamp.position.y = 32.7;
  site.add(lamp);
  const beam = new T.Group();
  site.add(beam);
  beam.position.y = 32.7;
  const light = new T.MeshBasicMaterial({
    color: 0xffdf80,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  });
  const shaft = new T.CylinderGeometry(0.74, 6.1, 30, 32, 10, true).rotateX(
    -Math.PI / 2,
  );
  const pos = shaft.attributes.position,
    rgba = [];
  for (let i = 0; i < pos.count; i++)
    rgba.push(1, 1, 1, ((15 - pos.getZ(i)) / 30) ** 1.5);
  shaft.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  light.vertexColors = true;
  const cone = new T.Mesh(shaft, light);
  cone.position.z = 15;
  cone.raycast = () => {};
  beam.add(cone);
  const flag = new T.Mesh(
    new T.PlaneGeometry(2.46, 0.96, 10, 1).translate(1.23, 0, 0),
    new T.MeshStandardMaterial({ color: red, side: T.DoubleSide }),
  );
  flag.position.y = 39.1;
  site.add(flag);
  let angle = 0;
  return (
    time: number,
    dt: number,
    night: boolean,
    train: T.Vector3 | undefined,
    passing: boolean,
    response: number,
  ) => {
    const goal =
      passing && train
        ? Math.atan2(train.x - origin.x, train.z - origin.z)
        : (time * tau) / 8;
    // Limit the sweep when the target changes from open sea to the train.
    const step = Math.atan2(sin(goal - angle), cos(goal - angle)) *
      (1 - Math.exp(-dt * 6));
    angle += T.MathUtils.clamp(step, -2.4 * dt, 2.4 * dt);
    beam.rotation.y = angle;
    light.opacity = (night ? 0.27 : 0.12) * (1 + .7 * response);
    const pos = flag.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      pos.setZ(i, 0.14 * x * sin(3 * x - time * 5));
    }
    pos.needsUpdate = true;
    flag.geometry.computeVertexNormals();
  };
}

function surf(site: T.Group) {
  const pool = new T.Mesh(
    new T.CylinderGeometry(1, 1, 0.56, 52).scale(6.66, 1, 9.66),
    new T.MeshStandardMaterial({ color: 0x2cbfc3, roughness: 0.22 }),
  );
  pool.position.set(-4, 0.3, 14);
  site.add(pool);
  const uniforms = { time: { value: 0 }, night: { value: 0 } };
  const lagoon = new T.Mesh(
    new T.CircleGeometry(1, 52).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      defines: { DETAIL: quality === "low" ? 0 : 1 },
      vertexShader: `
      varying vec2 q;
      void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 q;
      uniform float time,night;
      void main(){
        vec2 p=q*vec2(6.64,9.63);
        float a=sin(p.x*2.+sin(p.y*1.8+time)+time*.65);
        float b=cos(p.y*2.4+cos(p.x*1.3-time*.8));
        float d=length(q)+.03*(a+b)+.027*sin(p.y*1.6);
        vec3 col=mix(vec3(.004,.145,.39),vec3(.01,.57,.69),smoothstep(.05,.74,d));
        col=mix(col,vec3(.58,.94,.83),smoothstep(.62,1.,d));
        #if DETAIL
          float ray=1.-smoothstep(.0,.18,abs(a+b));
          col+=vec3(.064,.14,.13)*ray*ray*smoothstep(.2,.72,d);
        #endif
        float foam=smoothstep(.83,.96,d+.035*sin(26.*d-time*2.));
        col=mix(col,vec3(.94,1.,1.),foam*(.67+.15*b));
        col+=.016*(a+b)+.16*smoothstep(1.77,2.,a+b);
        gl_FragColor=vec4(col*mix(vec3(1.),vec3(.09,.19,.36),night),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  lagoon.name = "Beacon pool";
  lagoon.position.set(-4, 0.593, 14);
  lagoon.scale.set(6.64, 1, 9.63);
  site.add(lagoon);
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.14),
    new T.MeshBasicMaterial({ color: 0xfaffff }),
    quality === "low" ? 12 : quality === "medium" ? 24 : 48,
  );
  drops.name = "Beacon spray";
  drops.frustumCulled = false;
  site.add(drops);
  const matrix = new T.Matrix4();
  return (time: number, burst: number, night: boolean, still: boolean) => {
    uniforms.time.value = time;
    uniforms.night.value = +night;
    drops.visible = !still;
    if (still) return;
    for (let i = 0; i < drops.count; i++) {
      const u = (time * 1.28 + i * 0.137) % 1,
        a = i * 2.4;
      const h = 1 + burst * 3.3;
      matrix
        .makeScale(1, h, 1)
        .setPosition(
          -4 + 5 * sin(a) + u * cos(i),
          0.55 + u * (1 - u) * h * 3,
          14 + 8 * cos(a) + u * sin(i),
        );
      drops.setMatrixAt(i, matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

export function buildLighthouse(parsed: ExteriorParse) {
  const site = new T.Group();
  site.position.copy(origin);
  site.userData.poiId = "lighthouse";
  for (let i = parsed.treeItems.length - 1; i >= 0; i--) {
    const [, x, , z] = parsed.treeItems[i];
    if (x < -168 && z > -62 && z < -21) parsed.treeItems.splice(i, 1);
  }
  const p = new Parts();
  coast(p);
  tower(p);
  site.add(p.mesh(paint));
  guest(p, 0, 0, 0, red, true);
  const photographer = p.mesh(paint);
  photographer.position.set(13.14, 9.01, 2.16);
  site.add(photographer);
  const ride = swings(site),
    birds = wildlife(site),
    light = beacon(site),
    water = surf(site);
  let occupied = false,
    elapsed = 10,
    alarm = 0;
  return {
    site,
    anchor: origin.clone().add(v(-3, 41, 0)),
    swings: true,
    paused: false,
    board(top = false) {
      occupied = true;
      elapsed = top ? 10 : 0;
      this.paused = top;
      ride.move(elapsed);
    },
    leave() {
      occupied = false;
      this.paused = false;
    },
    seat(out: T.Vector3) {
      return ride.seats[0].seat.localToWorld(out.set(-0.16, 1.85, 0));
    },
    center(out: T.Vector3) {
      return out.copy(origin).setY(20);
    },
    update(
      time: number,
      dt: number,
      train: T.Vector3 | undefined,
      night: boolean,
      still = false,
    ) {
      if (!this.paused && (!still || occupied)) elapsed = (elapsed + dt) % 24;
      ride.move(elapsed);
      if (still) {
        time = dt = 0;
        train = undefined;
        alarm = 0;
      }
      const passing = !!train && Math.hypot(train.x + 178, train.z + 48) < 29;
      alarm = T.MathUtils.damp(
        alarm,
        passing ? 1 : 0,
        passing ? 2.3 : 0.68,
        dt,
      );
      photographer.rotation.y = T.MathUtils.lerp(
        -0.96 + 0.16 * sin(time * 0.7),
        0.24,
        alarm,
      );
      birds(time, alarm);
      light(time, dt, night, train, passing, alarm);
      water(
        time,
        train && train.x < -165
          ? 1 - T.MathUtils.smoothstep(Math.abs(train.z + 42), 1, 10)
          : 0,
        night,
        still,
      );
    },
  };
}
