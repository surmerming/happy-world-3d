import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const gold = 0xffaf26,
  ivory = 0xffefc4,
  coral = 0xf34739,
  teal = 0x087e86,
  wood = 0x713622;
const spectrum = [
  coral,
  0xff823d,
  gold,
  0x8bc85b,
  0x13bba7,
  0x488adb,
  0x9868ce,
  0xfb72a0,
];
const tau = 2 * Math.PI;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const polar = (a: number, r: number, y: number) =>
  v(Math.sin(a) * r, y, Math.cos(a) * r);

// The envelope is sewn from 16 curved gores. Pinch each seam and vary
// the height of the trim across a panel to form the scalloped bands.
function envelope() {
  const profile = [
    [5, 1.65],
    [6, 1.85],
    [8, 3.2],
    [11, 5.7],
    [14, 7.6],
    [16, 8.5],
    [18, 8.95],
    [20, 9],
    [22, 8.65],
    [24, 7.7],
    [26, 5.9],
    [27, 4.3],
    [27.7, 2],
    [27.9, 0],
  ];
  const pos: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 16; i++) {
    const point = (j: number, k: number) => {
      const [y, r] = profile[k],
        bulge = Math.sin((Math.PI * j) / 6);
      return polar(
        (tau * (i + j / 6)) / 16,
        r * (0.964 + 0.036 * bulge),
        y - (k >= 4 && k <= 7 ? 0.85 * bulge : 0),
      );
    };
    const stripe = spectrum[i % spectrum.length];
    for (let k = 0; k < profile.length - 1; k++) {
      const color = new T.Color(
        k === 0 || k === 4 || k === 7 || k === 11
          ? gold
          : k === 5
            ? teal
            : k === 6
              ? ivory
              : k === 12
                ? coral
                : stripe,
      );
      for (let j = 0; j < 6; j++) {
        const a = point(j, k),
          b = point(j + 1, k),
          c = point(j + 1, k + 1),
          d = point(j, k + 1);
        for (const p of [a, b, c, a, c, d]) {
          pos.push(p.x, p.y, p.z);
          colors.push(color.r, color.g, color.b);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

export function buildBalloon(parsed: ExteriorParse) {
  const site = new T.Group(),
    craft = new T.Group();
  site.userData.poiId = "balloon";
  site.position.set(76, 0, 125);
  site.add(craft);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
  });
  const pad = new Parts(),
    basket = new Parts();
  const path = new T.CatmullRomCurve3([
    v(-47, 0.1, 11),
    v(-36, 0.1, 10.5),
    v(-18, 0.1, 7),
    v(-6, 0.1, 3),
    v(0, 0.1, 0),
  ]).getPoints(32);
  parsed.treeItems = parsed.treeItems.filter(([, x, , z]) => {
    const local = v(x - 76, 0, z - 125);
    return local.length() > 10 && path.every((p) => p.distanceTo(local) > 3.6);
  });
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      mid = a.clone().lerp(b, 0.5);
    pad.add(
      new T.BoxGeometry(3.7, 0.15, a.distanceTo(b) + 0.25).rotateY(
        Math.atan2(b.x - a.x, b.z - a.z),
      ),
      0xffdda5,
      mid.x,
      mid.y,
      mid.z,
    );
  }
  pad.drum(teal, 0, 0.16, 0, 8, 8.3, 0.32, 48);
  pad.drum(ivory, 0, 0.34, 0, 7.8, 7.9, 0.12, 48);
  pad.drum(gold, 0, 0.42, 0, 5.7, 5.8, 0.08, 48);
  pad.drum(teal, 0, 0.48, 0, 5.3, 5.3, 0.08, 48);
  for (let i = 0; i < 24; i++) {
    const a = (tau * i) / 24,
      p = polar(a, 7.5, 1.45);
    if (i === 20 || i === 19) continue;
    pad.drum(wood, p.x, 0.94, p.z, 0.11, 0.14, 1.28, 8);
    pad.drum(gold, p.x, 1.61, p.z, 0.17, 0.17, 0.15, 8);
    if (i !== 18) pad.rod(wood, p, polar(a + tau / 24, 7.5, 1.45), 0.075);
    pad.add(
      new T.BoxGeometry(0.24, 0.07, 1).rotateY(a),
      ivory,
      4.4 * Math.sin(a),
      0.54,
      4.4 * Math.cos(a),
    );
  }
  // Flush colour bands match the gores, outside the basket landing circle.
  for (let i = 0; i < 16; i++) {
    pad.add(
      new T.RingGeometry(
        5.94,
        7.17,
        8,
        1,
        (i * tau) / 16 + 0.012,
        tau / 16 - 0.024,
      )
        .rotateX(-Math.PI / 2)
        .rotateY(-Math.PI / 2),
      spectrum[i % spectrum.length],
      0,
      0.406,
      0,
    );
  }
  const platform = pad.mesh(mat);
  platform.name = "Rainbow landing";
  site.add(platform);
  const skin = new T.Mesh(envelope(), mat);
  skin.castShadow = true;
  craft.add(skin);
  basket.drum(wood, 0, 0.08, 0, 1.64, 1.56, 0.16, 32);
  for (let j = 0; j < 10; j++) {
    const r = 1.59 + j * 0.013;
    basket.add(
      new T.TorusGeometry(r, j === 9 ? 0.11 : 0.067, 6, 32).rotateX(
        Math.PI / 2,
      ),
      j === 9 ? wood : j % 2 ? 0xc37636 : 0xe9a958,
      0,
      0.18 + j * 0.12,
      0,
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8;
    basket.rod(wood, polar(a, 1.61, 0.12), polar(a, 1.75, 1.3), 0.065);
    if (i % 2 === 0)
      basket.rod(wood, polar(a, 1.75, 1.3), polar(a, 1.58, 5.1), 0.045);
    else if (i !== 5) {
      const p = polar(a, 1.91, 0.75);
      basket.add(
        new T.SphereGeometry(0.32, 10, 8).scale(1, 1.36, 1),
        ivory,
        p.x,
        p.y,
        p.z,
      );
      basket.drum(coral, p.x, 1.16, p.z, 0.14, 0.11, 0.2, 8);
    }
  }
  basket.drum(wood, 0, 5, 0, 1.65, 1.65, 0.15);
  basket.drum(teal, 0, 4, 0, 0.55, 0.35, 0.6);
  for (const a of [0, Math.PI / 2])
    basket.rod(wood, polar(a, 1.66, 4), polar(a + Math.PI, 1.66, 4), 0.05);
  const gondola = basket.mesh(mat);
  gondola.rotation.y = Math.atan2(76, 125) - Math.PI / 4;
  craft.add(gondola);
  const flame = new T.Mesh(
    new T.ConeGeometry(0.32, 1.2, 9),
    new T.MeshBasicMaterial({ color: 0xffbc30 }),
  );
  craft.add(flame);
  // Fit an ellipse around the park that passes exactly through the launch pad.
  const rx = 182;
  const start = Math.asin(site.position.x / rx);
  const rz = site.position.z / Math.cos(start);
  const heading = Math.atan2(site.position.x, site.position.z);
  const ascent = 14,
    lap = 90,
    finish = ascent + lap,
    duration = finish + ascent;
  let flying = false,
    elapsed = 0;
  return {
    site,
    anchor: v(76, 29, 125),
    paused: false,
    get landed() {
      return elapsed >= duration;
    },
    get phase() {
      if (this.landed) return "landed";
      if (elapsed < ascent) return "ascending";
      if (elapsed >= finish) return "descending";
      return "touring";
    },
    board(top = false) {
      flying = true;
      // High view pauses at the current point without losing lap progress.
      elapsed = top
        ? this.landed
          ? ascent
          : T.MathUtils.clamp(elapsed, ascent, finish)
        : 0;
      this.paused = top;
    },
    leave() {
      flying = false;
      this.paused = false;
      elapsed = 0;
    },
    center(out: T.Vector3) {
      return craft.localToWorld(out.set(0, 14, 0));
    },
    seat(out: T.Vector3) {
      return craft.localToWorld(out.set(-0.55, 2.4, -0.94));
    },
    update(time: number, dt: number) {
      if (flying && !this.paused) elapsed = Math.min(duration, elapsed + dt);
      const lift = T.MathUtils.smootherstep(
        Math.min(elapsed, duration - elapsed),
        0,
        ascent,
      );
      // Ease over the first and last few seconds, cruise through the rest.
      const t = T.MathUtils.clamp(elapsed - ascent, 0, lap);
      const ramp = 5;
      const edge = Math.min(t, lap - t);
      const eased = edge < ramp ? (edge * edge) / (2 * ramp) : edge - ramp / 2;
      const progress =
        t <= lap / 2 ? eased / (lap - ramp) : 1 - eased / (lap - ramp);
      const angle = start + tau * progress;
      const x = rx * Math.sin(angle),
        z = rz * Math.cos(angle);
      craft.position.set(
        x - site.position.x,
        0.62 +
          lift * 82 +
          22 * Math.sin(Math.PI * progress) ** 2 +
          (flying ? 0 : 0.18 * (1 + Math.sin(time * 1.4))),
        z - site.position.z,
      );
      // Turn the basket with the flight so the ropes stay outside the forward view.
      craft.rotation.y = Math.atan2(x, z) - heading;
      flame.scale.y =
        (elapsed < ascent ? 1 : 0.4) * (0.9 + 0.1 * Math.sin(time * 20));
      flame.position.y = 4.25 + 0.6 * flame.scale.y;
    },
  };
}
