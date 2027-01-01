import { RIDGE_RISE } from "../garden/elevation";
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const ridge = -141,
  end = 96,
  lane = 3,
  deck = 19 + RIDGE_RISE,
  lift = 7;
const steel = 0x294454,
  cream = 0xffefca,
  gold = 0xffb431,
  wood = 0x753c29,
  teal = 0x087979,
  coral = 0xe64732;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const sides = [-1, 1];
function lodge(east: boolean) {
  const p = new Parts(),
    color = east ? teal : coral;
  // Open timber station, with the bullwheel over the boarding island.
  p.box(wood, 0, -0.54, 0, 19, 1, 16);
  p.box(0xd89b60, 0, 0, 0, 19, 0.15, 16);
  p.box(gold, 0, -0.29, 0, 19, 0.14, 16.1);
  p.box(0xbf8052, 3, 0.2, 0, 12, 0.32, 2);
  p.drum(steel, 0, 7, 0, lane, lane, 0.32, 40);
  p.drum(gold, 0, 6.8, 0, 2.7, 2.7, 0.14);
  p.drum(steel, 0, 7.6, 0, 0.48, 0.48, 2);
  for (const s of sides) {
    for (const x of [-8, -4, 0, 4, 8]) {
      p.box(0x826858, x, -9 - RIDGE_RISE/2, 6 * s, 1.3, 18 + RIDGE_RISE, 1.3);
      if (x < 8) {
        for (const d of sides)
          p.rod(
            wood,
            v(x + 2 + d * 2, -1, 6 * s),
            v(x + 2 - d * 2, -5, 6 * s),
            0.19,
          );
      }
      p.box(wood, x, 4, 5.9 * s, 0.5, 8, 0.5);
      p.box(gold, x, 1, 5.9 * s, 0.58, 0.28, 0.58);
      p.rod(wood, v(x, 5.7, 5.9 * s), v(x, 8, 3.7 * s), 0.2);
      p.drum(0xffdc76, x, 6.6, 6.35 * s, 0.24, 0.32, 0.6, 8);
    }
    // Leave an opening from the boarding platform onto the ridge path.
    for (let x = -9; x <= 9; x++)
      if (s < 0 || Math.abs(x - 2) >= 2)
      p.box(wood, x, 0.68, s * 7.8, 0.12, 1.36, 0.12);
    if (s < 0) p.box(cream, 0, 1.4, s * 7.8, 18.4, 0.14, 0.2);
    else {
      p.box(cream, -4.55, 1.4, 7.8, 9.2, .14, .2);
      p.box(cream, 6.55, 1.4, 7.8, 5.2, .14, .2);
    }
    for (const x of [-6, 6]) {
      p.box(wood, x, 1.12, s * 8.04, 3.6, 0.55, 0.65);
      for (let i = -3; i <= 3; i++) {
        p.add(
          new T.IcosahedronGeometry(0.42),
          0x43863e,
          x + i * 0.48,
          1.52,
          s * 8.04,
        );
        p.add(
          new T.IcosahedronGeometry(0.24),
          i % 2 ? cream : east ? 0xff7399 : gold,
          x + i * 0.48,
          1.75,
          s * 8.25,
        );
      }
    }
    p.box(wood, 0, 7.95, s * 5.9, 18, 0.62, 0.65);
    p.box(cream, 0, 9.34, s * 3.65, 20, 0.48, 8.3, s * 0.45);
    p.box(color, 0, 9.66, s * 3.65, 20.2, 0.32, 8.35, s * 0.45);
    for (let x = -10; x <= 10; x++)
      p.box(color, x, 9.86, s * 3.65, 0.08, 0.12, 8.35, s * 0.45);
    p.box(wood, s * 8, 8, 0, 0.48, 0.6, 13);
    p.rod(wood, v(s * 8, 8, s * 5.9), v(s * 8, 11, 0), 0.23);
  }
  p.box(gold, 0, 11.43, 0, 20.6, 0.27, 0.42);
  // Glazed ticket booth and a clock on the outward-facing eave.
  p.box(wood, -7.1, 2.8, 0, 2.7, 5.6, 11.4);
  for (const s of sides) p.box(0x77becb, -7.1, 3, s * 5.74, 2.3, 3, 0.16);
  p.box(color, 0, 7, 7.98, 7, 1.8, 0.33);
  for (const [r, c, z] of [
    [1.42, gold, 8.22],
    [1.19, cream, 8.36],
  ])
    p.add(
      new T.CylinderGeometry(r, r, 0.16, 24).rotateX(Math.PI / 2),
      c,
      0,
      7,
      z,
    );
  p.rod(steel, v(0, 7, 8.48), v(0.64, 7.35, 8.48), 0.085);
  p.rod(steel, v(0, 7, 8.48), v(-0.42, 7.82, 8.48), 0.07);
  p.drum(wood, -7, 12, 0, 0.09, 0.11, 7);
  p.box(east ? 0xff8397 : teal, -5.6, 14.6, 0, 2.8, 1.52, 0.08);
  return p;
}

function cabin(color: number) {
  const p = new Parts();
  const shell = (c: number, y: number, w: number, h: number, r: number) =>
    p.add(new RoundedBoxGeometry(w, h, w, 2, r), c, 0, y, 0);
  shell(steel, 0.6, 3.4, 0.45, 0.2);
  shell(color, 1.13, 3.95, 1.33, 0.46);
  shell(cream, 1.68, 3.99, 0.18, 0.08);
  shell(color, 4.48, 4, 0.62, 0.29);
  shell(cream, 4.22, 4.03, 0.15, 0.07);
  for (const s of sides) {
    for (const t of sides)
      p.rod(
        steel,
        v(1.73 * s, 1.7, 1.73 * t),
        v(1.73 * s, 4.24, 1.73 * t),
        0.11,
      );
    p.box(steel, 0, 1.96, s * 1.87, 3.62, 0.065, 0.075);
    p.box(0x30545c, s * 1.43, 1.92, 0, 0.61, 0.26, 3.36);
    p.rod(steel, v(s * 1.2, 4.74, 0), v(0, 5.34, 0), 0.12);
  }
  p.rod(steel, v(0, 5.34, 0), v(0, 5.7, 1.1), 0.13);
  p.rod(steel, v(0, 5.7, 1.1), v(0, 7, 1.1), 0.13);
  p.rod(steel, v(0, 7, 1.1), v(0, 7, 0), 0.13);
  p.box(steel, 0, 7, 0, 1, 0.42, 0.44);
  p.box(gold, 0, 7, 0, 0.35, 0.46, 0.48);
  return p;
}

// Each span has a shallow parabolic sag. The same profile drives the grips.
const towers = [
  [-end, 26],
  [-69, 33],
  [-38, 39],
  [36, 39],
  [68, 33],
  [end, 26],
].map(([x,y])=>[x,y+RIDGE_RISE]);
function altitude(x: number) {
  for (let i = 1; i < towers.length; i++) {
    const [a, h] = towers[i - 1],
      [b, k] = towers[i];
    if (x <= b) {
      const t = (x - a) / (b - a);
      return h + (k - h) * t - 0.16 * (b - a) * t * (1 - t);
    }
  }
  return deck + lift;
}

const travel = 48,
  turn = 6,
  half = travel + turn;
const speed = (Math.PI * lane) / turn;
// Smooth starts and arrivals match the slower constant speed of the return arcs.
function distance(t: number): number {
  const ramp = 5,
    extra = (2 * end - speed * travel) / (travel - ramp);
  if (t > travel - ramp) return 2 * end - distance(travel - t);
  return speed * t + extra * (t < ramp ? (t * t) / (2 * ramp) : t - ramp / 2);
}

export function buildCable(parsed: ExteriorParse) {
  const site = new T.Group(),
    mat = new T.MeshStandardMaterial({ vertexColors: true });
  const glass = new T.MeshStandardMaterial({
    color: 0x55cbec,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const windowShape = new RoundedBoxGeometry(3.74, 2.55, 3.74, 2, 0.28);
  const stations = sides.map((s) => {
    const station = lodge(s > 0).mesh(mat);
    station.position.set(s * end, deck, ridge);
    if (s > 0) station.scale.x = -1;
    station.userData.poiId = s > 0 ? "cable_east" : "cable_west";
    site.add(station);
    return station;
  });
  parsed.treeItems = parsed.treeItems.filter(
    ([, x, , z]) =>
      Math.abs(z - ridge) >
      (Math.abs(Math.abs(x) - end) < 12 ? 11 : Math.abs(x) < end ? 6 : 0),
  );
  const line = new Parts();
  for (const [x, y] of towers.slice(1, -1)) {
    line.drum(steel, x, y / 2, 0, 0.47, 0.85, y, 8);
    line.box(steel, x, y - 0.65, 0, 0.8, 0.65, 7.4);
    for (const s of sides) {
      line.rod(steel, v(x, y - 4, 0), v(x, y - 0.7, s * 2.55), 0.18);
      line.box(gold, x, y - 0.66, s * 3, 0.9, 0.69, 0.38);
      for (const d of sides)
        line.add(
          new T.CylinderGeometry(0.38, 0.38, 0.44, 12).rotateX(Math.PI / 2),
          steel,
          x + d * 0.59,
          altitude(x + d * 0.59) - 0.39,
          s * lane,
        );
    }
  }
  for (const s of sides)
    for (let x = -end; x < end; x++)
      line.rod(
        steel,
        v(x, altitude(x), s * lane),
        v(x + 1, altitude(x + 1), s * lane),
        0.085,
      );
  const cables = line.mesh(mat);
  cables.position.z = ridge;
  site.add(cables);
  const prototypes = [coral, 0xffac14, 0x168dd5, 0x0eb58f].map((c) =>
    cabin(c).mesh(mat),
  );
  const cars = Array.from({ length: 14 }, (_, i) => {
    const car = prototypes[i % 4].clone();
    const pane = new T.Mesh(windowShape, glass);
    pane.position.y = 2.96;
    car.add(pane);
    site.add(car);
    return car;
  });
  let clock = 0,
    riding = false;
  const ride = {
    site,
    stations,
    paused: false,
    eastbound: true,
    board(mid = false) {
      clock =
        (ride.eastbound ? 0 : half) +
        (mid ? travel / 2 + (ride.eastbound ? 5.75 : -5.75) : 3.4);
      ride.paused = false;
      riding = true;
      ride.update(0);
    },
    leave() {
      riding = ride.paused = false;
      cars[0].children[0].visible = true;
    },
    seat(out: T.Vector3) {
      out.copy(cars[0].position);
      out.y += 3.05;
      out.z += 0.88;
    },
    update(dt: number) {
      if (!ride.paused) clock = (clock + dt) % (2 * half);
      cars.forEach((car, i) => {
        const time = (clock + (2 * half * i) / cars.length) % (half * 2),
          t = time % half,
          s = time < half ? 1 : -1;
        const a = (Math.max(0, t - travel) * Math.PI) / turn;
        const x =
          s * (t < travel ? distance(t) - end : end + lane * Math.sin(a));
        car.position.set(
          x,
          altitude(T.MathUtils.clamp(x, -end, end)) - lift,
          ridge + s * lane * Math.cos(a),
        );
        car.rotation.y = a + (s < 0 ? Math.PI : 0);
        car.userData.poiId = s > 0 ? "cable_west" : "cable_east";
        if (i === 0) {
          ride.eastbound = s > 0;
          car.children[0].visible = !riding;
        }
      });
    },
  };
  return ride;
}
