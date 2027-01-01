import { quality } from "../../core/quality";
import { cherryLake } from "./cherry-lake";
import * as T from "three";
import { Parts } from "./parts";
import type { ExteriorParse } from "../scene/parse";

const tau = 2 * Math.PI,
  { sin, cos } = Math;
const ivory = 0xfff4d6,
  gold = 0xffac28,
  teal = 0x137787,
  red = 0xe44235,
  wood = 0x864423;
const colors = [0xff507c, 0xffad23, 0x35d5b5, 0x40acff, 0xb783ff, 0xff7345];
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

function wheel(site: T.Group, mat: T.Material) {
  const frame = new T.Group();
  frame.position.set(-146, 0, 95);
  frame.rotation.y = 0.16;
  site.add(frame);
  const base = new Parts(),
    rim = new Parts(),
    cab = new Parts();
  const radius = 20,
    height = 26,
    count = 18;
  base.drum(teal, 0, 0.45, 0, 12, 12.6, 0.9, 48);
  base.drum(ivory, 0, 1, 0, 11.9, 12, 0.3, 48);
  base.drum(gold, 0, 1.25, 0, 6, 6.2, 0.3);
  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      const foot = v(sign * 9, 1, side * 5);
      base.rod(ivory, foot, v(0, height, side * 2.35), 0.7);
      base.drum(teal, foot.x, 1.95, foot.z, 1, 1.45, 1.8, 8);
      base.drum(gold, foot.x, 2.9, foot.z, 1, 1.1, 0.22, 8);
    }
    const z = sign * 1.75;
    for (const r of [radius, radius - 2, 7])
      rim.add(
        new T.TorusGeometry(r, r === radius ? 0.33 : 0.2, 6, 90),
        r === radius ? ivory : gold,
        0,
        0,
        z,
      );
    for (let i = 0; i < count; i++) {
      const point = (j: number, r: number) =>
        v(r * cos((j * tau) / count), r * sin((j * tau) / count), z);
      rim.rod(ivory, point(i, 0), point(i, radius), 0.145);
      rim.rod(teal, point(i, 7), point(i + 1, radius - 2), 0.09);
      rim.rod(ivory, point(i, radius), point(i + 0.5, radius - 2), 0.135);
      rim.rod(ivory, point(i + 0.5, radius - 2), point(i + 1, radius), 0.135);
      if (sign === 1)
        rim.rod(gold, point(i, radius), point(i, radius).setZ(-z), 0.19);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      rim.add(
        new T.SphereGeometry(1, 10, 6).scale(1.6, 0.86, 0.48).rotateZ(a),
        ivory,
        2.2 * cos(a),
        2.2 * sin(a),
        sign * 3.3,
      );
    }
    rim.add(
      new T.SphereGeometry(1.8, 16, 10).scale(1, 1, 0.53),
      gold,
      0,
      0,
      sign * 3.65,
    );
  }
  rim.rod(teal, v(0, 0, -3.4), v(0, 0, 3.4), 1.65);
  const rotor = rim.mesh(mat);
  rotor.position.y = height;
  frame.add(base.mesh(mat), rotor);
  cab.drum(gold, 0, -0.45, 0, 0.13, 0.16, 0.9, 8);
  cab.drum(ivory, 0, -1.59, 0, 1.56, 1.55, 1.5, 12);
  cab.drum(0x165572, 0, -1.6, 0, 1.58, 1.57, 1.21, 12);
  for (let j = 0; j < 6; j++) {
    const a = (j * tau) / 6;
    cab.drum(ivory, 1.56 * cos(a), -1.6, 1.56 * sin(a), 0.08, 0.08, 1.4, 5);
  }
  const shell = new Parts();
  shell.drum(0xffffff, 0, -0.73, 0, 0.52, 1.84, 0.55, 12);
  shell.drum(0xffffff, 0, -2.75, 0, 1.66, 1.17, 1, 12);
  const cars = [cab, shell].map((parts) => {
    const m = new T.InstancedMesh(parts.mesh(mat).geometry, mat, count);
    m.castShadow = true;
    m.boundingSphere = new T.Sphere(v(0, height, 0), radius + 6);
    frame.add(m);
    return m;
  });
  for (let i = 0; i < count; i++)
    cars[1].setColorAt(i, new T.Color(colors[i % colors.length]));
  const matrix = new T.Matrix4();
  // Keep only the open frame inside the occupied cabin so riders can look down.
  // A cantilevered observation gondola clears the twin rims and A-frame.
  const offset = 6.8;
  const windowFrame = new Parts();
  windowFrame.rod(gold, v(0, 0, 0), v(0, 0, offset), 0.19);
  windowFrame.rod(gold, v(0, 0, 0), v(0, -0.78, 0), 0.13);
  for (const h of [-2.25, -0.98]) {
    windowFrame.add(
      new T.TorusGeometry(1.56, 0.052, 8, 48).rotateX(Math.PI / 2),
      ivory,
      0,
      h,
      0,
    );
  }
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4 + 0.12;
    windowFrame.drum(
      gold,
      1.55 * cos(a),
      -1.61,
      1.55 * sin(a),
      0.036,
      0.036,
      1.3,
      6,
    );
  }
  const cabin = windowFrame.mesh(mat);
  cabin.visible = false;
  frame.add(cabin);
  let occupied = -1,
    angle = 0;
  return {
    paused: false,
    board(top = false) {
      const nearest = Math.round(
        (((top ? Math.PI / 2 : -Math.PI / 2) - angle) * count) / tau,
      );
      occupied = T.MathUtils.euclideanModulo(nearest, count);
      this.paused = top;
    },
    leave() {
      occupied = -1;
      this.paused = false;
    },
    seat(out: T.Vector3) {
      return cabin.localToWorld(out.set(0.68, -1.56, -0.83));
    },
    update(dt: number, reduced: boolean) {
      if (!this.paused && (!reduced || occupied >= 0))
        angle = (angle + (dt * tau) / 85) % tau;
      rotor.rotation.z = angle;
      cabin.visible = occupied >= 0;
      for (let i = 0; i < count; i++) {
        const a = angle + (i * tau) / count;
        const x = radius * cos(a),
          y = height + radius * sin(a);
        matrix.makeTranslation(x, y, i === occupied ? -offset : 0);
        if (i === occupied) {
          cabin.position.set(x, y, -offset);
          matrix.makeScale(0, 0, 0);
        }
        cars[0].setMatrixAt(i, matrix);
        cars[1].setMatrixAt(i, matrix);
      }
      for (const m of cars) m.instanceMatrix.needsUpdate = true;
      return angle;
    },
  };
}

function windmill(site: T.Group, mat: T.Material) {
  const house = new Parts(),
    blades = new Parts();
  house.drum(0xffdfab, 0, 0.15, 0, 8, 8, 0.3, 40);
  house.drum(ivory, 0, 7, 0, 3.3, 5.25, 13.6, 16);
  house.drum(red, 0, 16, 0, 0.15, 4.45, 5, 16);
  house.drum(gold, 0, 13.5, 0, 4.5, 4.5, 0.35);
  house.drum(teal, 0, 0.75, 0, 5.2, 5.35, 1);
  house.drum(wood, 0, 6, 0, 5.65, 5.5, 0.55);
  house.drum(gold, 0, 18.6, 0, 0.34, 0.34, 0.75);
  for (let i = 0; i < 20; i++) {
    const a = (i * tau) / 20,
      b = ((i + 1) * tau) / 20;
    const post = (angle: number, h: number) =>
      v(5.42 * sin(angle), h, 5.42 * cos(angle));
    house.rod(wood, post(a, 6), post(a, 7.5), 0.1);
    house.rod(wood, post(a, 7.5), post(b, 7.5), 0.12);
    if (i % 4 === 0) {
      for (const h of [3, 9]) {
        const r = h === 3 ? 5 : 4;
        house.add(
          new T.BoxGeometry(1.5, 2, 0.36).rotateY(a),
          teal,
          r * sin(a),
          h,
          r * cos(a),
        );
        house.add(
          new T.BoxGeometry(1.7, 0.16, 0.55).rotateY(a),
          red,
          r * sin(a),
          h - 1,
          r * cos(a),
        );
      }
    }
  }
  house.add(new T.BoxGeometry(2.2, 3.6, 0.65), wood, 0, 2, 5.1);
  house.rod(wood, v(0, 12, 3), v(0, 12, 6.7), 0.48);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4;
    const slat = (
      x: number,
      y: number,
      w: number,
      h: number,
      z: number,
      c: number,
    ) =>
      blades.add(
        new T.BoxGeometry(w, h, 0.22).rotateZ(a),
        c,
        x * cos(a) - y * sin(a),
        x * sin(a) + y * cos(a),
        z,
      );
    slat(0, 5, 0.4, 10, 0, wood);
    slat(1.19, 6.6, 2.1, 6.6, -0.17, ivory);
    slat(2.22, 6.6, 0.17, 6.8, 0, wood);
    for (let j = 0; j < 7; j++) slat(1.12, 3.3 + j * 1.1, 2.35, 0.14, 0, wood);
    slat(1.18, 9.35, 2, 0.95, 0.01, red);
  }
  blades.add(new T.SphereGeometry(0.93, 12, 8), gold, 0, 0, 0.27);
  const body = house.mesh(mat),
    sails = blades.mesh(mat);
  body.position.set(-85, 0, 120);
  sails.position.set(-85, 12, 126.6);
  site.add(body, sails);
  return (time: number) => {
    sails.rotation.z = -time * 0.43 + 0.58;
  };
}

// Blend the hillside into a level planting bed without altering the rail grade.
function grade(root: T.Group, parsed: ExteriorParse) {
  const margin = (x: number, z: number) =>
    Math.min(x + 171, -65 - x, z - 65, z + 0.6 * x + 31, 133 - z);
  root.traverse((obj) => {
    if (!(obj instanceof T.Mesh) || !/^ENV__(terrain|crags)/.test(obj.name))
      return;
    const p = obj.geometry.attributes.position,
      rock = obj.name.includes("crags");
    for (let i = 0; i < p.count; i++) {
      const d = margin(p.getX(i), p.getZ(i));
      if (d < -4) continue;
      if (rock) p.setY(i, -2);
      else if (p.getY(i) > 0)
        p.setY(i, p.getY(i) * (1 - T.MathUtils.smoothstep(d, -4, 2)));
    }
    p.needsUpdate = true;
    obj.geometry.computeVertexNormals();
  });
  parsed.treeItems = parsed.treeItems.filter(([, x, , z]) => margin(x, z) < -4);
}

function swans(site: T.Group, mat: T.Material) {
  const boat = new Parts(),
    white = 0xfffdf2;
  const oval = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = white,
  ) => {
    boat.add(new T.SphereGeometry(1, 14, 9).scale(w, h, d), color, x, y, z);
  };
  oval(0, 0.18, 0, 2.35, 0.65, 1.19, teal);
  oval(0, 0.43, 0, 2.44, 0.69, 1.23);
  oval(-0.15, 1.02, 0, 1.4, 0.18, 0.92, 0x544137);
  for (const s of [-1, 1]) {
    oval(-0.28, 0.8, s * 0.99, 1.72, 0.54, 0.32);
    oval(-0.2, 1.11, s * 0.38, 0.44, 0.14, 0.31, 0xe89e57);
  }
  const neck = new T.CatmullRomCurve3(
    [
      [1.52, 0.72],
      [2, 1.55],
      [1.65, 2.65],
      [1.84, 3.25],
      [2.28, 3.36],
    ].map(([x, y]) => v(x, y, 0)),
  );
  boat.add(new T.TubeGeometry(neck, 18, 0.34, 9, false), white, 0, 0, 0);
  oval(2.29, 3.33, 0, 0.61, 0.51, 0.51);
  oval(2.95, 3.21, 0, 0.49, 0.17, 0.29, 0xff8521);
  for (const s of [-1, 1])
    oval(2.54, 3.46, s * 0.44, 0.105, 0.105, 0.078, 0x202832);
  const model = boat.mesh(mat);
  const routes = [
    [-119, 106.8, 2.75, 2.1],
    [-129.4, 107.6, 2.45, 1.85],
    [-102.5, 115, 3.4, 2.8],
  ];
  const fleet = routes.map(() => model.clone());
  site.add(...fleet);
  return (time: number) =>
    fleet.forEach((b, i) => {
      const [x, z, w, d] = routes[i],
        a = time * (0.117 + i * 0.024) + i * 2.9 - 1.25;
      b.position.set(
        x + w * cos(a),
        0.23 + 0.065 * sin(time * 2 + i),
        z + d * sin(a),
      );
      b.rotation.set(
        0.036 * sin(time + i),
        Math.atan2(-d * cos(a), -w * sin(a)),
        0.022 * cos(time * 1.4 + i),
        "YXZ",
      );
    });
}

function shorePlants(beds: Parts, rand: () => number) {
  for (const [x, z, k] of [
    [-151, 111, 0.89],
    [-132, 89, 0.76],
    [-110, 104, 0.7],
    [-96, 131, 0.65],
    [-134, 122, 0.72],
  ]) {
    const foot = v(x, 0, z),
      fork = v(x + 0.65 * k, 4.6 * k, z);
    beds.rod(wood, foot, fork, 0.48 * k);
    for (let j = 0; j < 9; j++) {
      const a = (j * tau) / 9;
      const crown = v(
        x + 2.4 * k * cos(a),
        k * (6.5 + rand() * 1.7),
        z + 2.4 * k * sin(a),
      );
      beds.rod(wood, fork, crown, 0.19 * k);
      beds.add(
        new T.IcosahedronGeometry(1, 1).scale(2.42 * k, 1.7 * k, 2.42 * k),
        j % 2 ? 0x82ae49 : 0x68993d,
        crown.x,
        crown.y,
        crown.z,
      );
      for (let n = 0; n < 5; n++) {
        const b = a + 0.63 * (rand() - 0.5),
          length = (3 + rand() * 3.4) * k;
        beds.add(
          new T.SphereGeometry(1, 6, 5).scale(
            0.49 * k,
            length * 0.55,
            0.49 * k,
          ),
          [0x93b94e, 0x69a447, 0xb4ce60][n % 3],
          crown.x + 1.77 * k * cos(b),
          crown.y - length * 0.4,
          crown.z + 1.77 * k * sin(b),
        );
      }
    }
  }
  // Broken patches of reeds and pebbles leave the middle of the water open.
  for (const [x, z] of [
    [-139, 106],
    [-125, 94],
    [-114, 103],
    [-98, 109],
    [-96, 121],
    [-124, 128],
    [-132, 121],
  ]) {
    for (let j = 0; j < 10; j++) {
      const a = x + rand() * 3 - 1.5,
        b = z + rand() * 1.2 - 0.6;
      if (j % 3 === 0)
        beds.add(
          new T.DodecahedronGeometry(0.47 + rand() * 0.58).scale(1, 0.63, 0.82),
          0xa49c82,
          a,
          0.24,
          b,
        );
      else
        for (let k = -1; k <= 1; k++) {
          const height = 0.56 + rand() * 0.98;
          beds.add(
            new T.ConeGeometry(0.17, height, 5).rotateZ(k * 0.35),
            k === 0 ? 0x759942 : 0x9eb953,
            a + k * 0.21,
            height * 0.48 + 0.1,
            b,
          );
        }
    }
  }
  for (const [cx, cz] of [
    [-74, 117],
    [-90, 111],
    [-81, 130],
  ]) {
    for (let j = 0; j < 18; j++) {
      const x = cx + rand() * 4 - 2,
        z = cz + rand() * 2.5 - 1.25,
        h = 0.32 + 0.34 * rand();
      beds.rod(0x588638, v(x, 0, z), v(x, h, z), 0.041);
      beds.drum(0xfffdf4, x, h, z, 0.22, 0.14, 0.12, 8);
      beds.drum(gold, x, h + 0.08, z, 0.095, 0.095, 0.06, 6);
    }
  }
}

export function buildFlowerGarden(root: T.Group, parsed: ExteriorParse) {
  grade(root, parsed);
  const site = new T.Group(),
    mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  site.name = "BlossomGarden";
  const ferris = wheel(site, mat),
    spin = windmill(site, mat);
  let seed = 4385;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const track = new T.CatmullRomCurve3(parsed.trackPoints,true).getSpacedPoints(1800)
    .filter((p) => p.x >= -168 && p.x <= -56 && p.z > 45)
    .sort((a, b) => a.x - b.x);
  const railZ = (x: number) => {
    const i = track.findIndex((p) => p.x >= x);
    if (i <= 0) return track[0].z;
    const a = track[i - 1],
      b = track[i];
    return T.MathUtils.lerp(a.z, b.z, (x - a.x) / (b.x - a.x));
  };
  const trees: T.Vector3[] = [];
  for (const side of [-1, 1]) {
    for (let x = -157 + (side + 1) * 2; x < -68; x += 8.3) {
      // Keep a low canopy between the train and the sleeping cat.
      const low = side === -1 && x > -113 && x < -84;
      const z = railZ(x) + side * (low ? 5.6 : 7.6);
      if (
        z < 61 ||
        (side === -1 && z < 73) ||
        Math.abs(x + (side === 1 ? 80 : 82)) < 5 ||
        Math.hypot(x + 146, z - 95) < 14
      )
        continue;
      parsed.treeItems.push([
        2,
        x,
        0,
        z,
        (0.91 + rand() * 0.21) * (low ? .59 : .87),
        rand() * tau,
        1,
      ]);
      trees.push(v(x, 0, z));
    }
  }
  const path = new T.CatmullRomCurve3(
    [
      [-69, 77],
      [-78, 86],
      [-83, 104],
      [-78, 113],
      [-77, 122],
      [-87, 127],
      [-102, 126],
      [-110, 124],
      [-119, 122],
      [-129, 118],
      [-136, 113],
      [-144, 109],
      [-144, 106],
    ].map(([x, z]) => v(x, 0.14, z)),
  );
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const lake = cherryLake(site),
    sail = swans(site, mat);
  const beds = new Parts();
  shorePlants(beds, rand);
  const samples = path.getSpacedPoints(240);
  const railEnds: T.Vector3[] = [];
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i];
    // Smooth approaches on both sides of the arched timber span.
    const arch = Math.max(0, 1 - ((a.x + 118) / 13) ** 2);
    if (a.z > 112) a.y += 2.3 * arch * arch;
  }
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1],
      b = samples[i],
      d = b.clone().sub(a),
      m = a.clone().lerp(b, 0.5);
    const timber = m.x < -92 && m.z > 109;
    const yaw = Math.atan2(d.x, d.z);
    beds.add(
      new T.BoxGeometry(
        3.6,
        timber ? 0.28 : 0.13,
        d.length() + (timber ? 0.016 : 0.28),
      )
        .rotateX(-Math.asin(d.y / d.length()))
        .rotateY(yaw),
      timber ? [0xb77a48, 0xcd925e, 0xd19d6c, 0xc78c57][i % 4] : 0xffdfa7,
      m.x,
      m.y,
      m.z,
    );
    if (timber && i % 4 === 0) {
      for (const side of [0, 1]) {
        const top = m
          .clone()
          .add(
            v(
              cos(yaw) * (side ? 1.7 : -1.7),
              1.45,
              -sin(yaw) * (side ? 1.7 : -1.7),
            ),
          );
        beds.rod(wood, top, top.clone().setY(-0.06), 0.108);
        beds.drum(ivory, top.x, top.y, top.z, 0.145, 0.145, 0.13, 8);
        const prev = railEnds[side];
        if (prev)
          for (const h of [0.18, 0.8])
            beds.rod(
              wood,
              prev.clone().setY(prev.y - h),
              top.clone().setY(top.y - h),
              0.075,
            );
        railEnds[side] = top;
      }
    }
  }
  for (let i = 0; i < 5; i++) {
    const h = 0.24 + i * 0.19;
    beds.add(new T.BoxGeometry(4, h, 0.52), ivory, -144, h / 2, 109 - i * 0.45);
  }
  for (const i of [28, 122, 222]) {
    const p = samples[i],
      d = path.getTangentAt(i / 240);
    parsed.propItems.push([0, p.x + d.z * 2.3, 0, p.z - d.x * 2.3, 0, 1.1]);
  }
  site.add(beds.mesh(mat));
  const matrix = new T.Matrix4();
  const petals = new T.InstancedMesh(
    new T.OctahedronGeometry(0.14).scale(1.5, 0.26, 0.8),
    new T.MeshBasicMaterial({ color: 0xffb6d5 }),
    trees.length * (quality === "low" ? 4 : quality === "medium" ? 6 : 9),
  );
  petals.boundingSphere = new T.Sphere(v(-115, 4, 86), 64);
  site.add(petals);
  petals.raycast = () => {};
  site.traverse((obj) => {
    obj.userData.poiId = "flower_wheel";
  });
  return {
    site,
    anchor: v(-146, 47, 95),
    ferris,
    update(time: number, dt: number, night: boolean) {
      if (reduced.matches) time = 0;
      lake.night.value = +night;
      lake.rotation.value = ferris.update(dt, reduced.matches);
      spin(time);
      sail(time);
      lake.swim(time);
      for (let i = 0; i < petals.count; i++) {
        const t = trees[i % trees.length],
          phase = (time * 0.18 + i * 0.618) % 1;
        matrix
          .makeRotationZ(i + time * 2)
          .setPosition(
            t.x + 1.6 * sin(i) + phase * 1.1,
            6 * (1 - phase),
            t.z + 1.45 * cos(i * 5) + .55 * sin(time + i),
          );
        petals.setMatrixAt(i, matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    },
  };
}
