import * as T from "three";
import { Parts } from "./parts";
import { audio } from "../../core/audio";
import meowUrl from "../../assets/kitty-meow.mp3?url";

const { sin, cos, PI } = Math,
  tau = PI * 2;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const cream = 0xfff2cf,
  orange = 0xffa439,
  stripe = 0xe66721,
  pink = 0xff8491,
  brown = 0x532c26,
  rose = 0xef3564,
  mint = 0x219789,
  wood = 0xa5542e,
  gold = 0xffbe22;
class Clay extends Parts {
  oval(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h = w,
    d = w,
    roll = 0,
    n = 12,
  ) {
    this.add(
      new T.SphereGeometry(1, n, Math.ceil(n * 0.65))
        .scale(w, h, d)
        .rotateZ(roll),
      c,
      x,
      y,
      z,
    );
  }
  curve(c: number, r: number, ...points: T.Vector3[]) {
    this.add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points),
        points.length * 4,
        r,
        8,
      ),
      c,
      0,
      0,
      0,
    );
  }
  heart(c: number, x: number, y: number, z: number, r: number) {
    const s = new T.Shape();
    s.moveTo(0, -1);
    s.bezierCurveTo(-2, 0.32, -0.75, 1.55, 0, 0.65);
    s.bezierCurveTo(0.75, 1.55, 2, 0.32, 0, -1);
    this.add(
      new T.ExtrudeGeometry(s, {
        depth: 0.16,
        bevelThickness: 0.08,
        bevelSize: 0.07,
        bevelSegments: 2,
        curveSegments: 10,
      }).scale(r, r, r),
      c,
      x,
      y,
      z,
    );
  }
}

function tabby(site: T.Group, mat: T.Material) {
  const p = new Clay();
  for (const [c, start, length] of [
    [orange, 0, 1.64],
    [cream, 1.64, PI - 1.64],
  ])
    p.add(
      new T.SphereGeometry(1, 44, 18, 0, tau, start, length).scale(9, 5.65, 6),
      c,
      0,
      0,
      0,
    );
  for (const x of [-2, 1, 4]) {
    const r = Math.sqrt(1 - (x / 9) ** 2);
    const arc = (a: number) => v(x, 5.5 * r * cos(a), 5.85 * r * sin(a));
    p.curve(stripe, 0.49, arc(-1.38), arc(-0.7), arc(0), arc(0.52), arc(0.99));
    p.oval(stripe, ...arc(0.99).toArray(), 0.49);
  }
  const body = p.mesh(mat);
  site.add(body);
  p.oval(orange, -4, 0, 0.45, 5.04, 4.55, 4.15, 0, 28);
  p.oval(cream, -4, -0.68, 1, 4.48, 4.1, 4.03, 0, 26);
  const chest = p.mesh(mat);
  site.add(chest);
  p.oval(orange, 7.62, 3.05, 1.33, 3.68, 3.26, 3.65, 0, 24);
  p.oval(cream, 6.24, 1.42, 3.7, 2.49, 1.46, 1.81, 0, 20);
  for (let j = 0; j < 2; j++)
    p.oval(0xffc787, 5.07 + j * 0.83, 1.41, 5.26, 0.081, 0.67, 0.11);
  site.add(p.mesh(mat));
  const head = new T.Group();
  site.add(head);
  p.oval(orange, 0, 0, 0, 6.55, 5.15, 4.9, 0, 40);
  for (const x of [-1.52, 0, 1.52]) {
    const r = Math.sqrt(1 - (x / 6.55) ** 2);
    const at = (a: number) => v(x, 5.06 * r * cos(a), 4.8 * r * sin(a));
    p.curve(stripe, 0.45, at(-0.75), at(0), at(0.62), at(x === 0 ? 1.14 : 1));
    p.oval(stripe, ...at(x === 0 ? 1.14 : 1).toArray(), 0.45);
  }
  const ears: T.Mesh[] = [],
    eyes: T.Mesh[] = [],
    paws: T.Mesh[] = [];
  for (const s of [-1, 1]) {
    p.oval(cream, s * 0.7, -1.16, 4.57, 1.22, 1, 0.62);
    p.oval(pink, s * 3.73, -0.77, 3.91, 1.04, 0.5, 0.29, -s * 0.15);
    for (const j of [-1, 1]) {
      p.curve(
        brown,
        0.081,
        v(s * 4.26, -0.87 + j * 0.33, 3.72),
        v(s * 5.5, -0.84 + j * 0.49, 4.04),
        v(s * 7.42, -0.86 + j * 0.89, 4.13),
      );
    }
    p.curve(
      brown,
      0.095,
      v(0, -1, 5.23),
      v(s * 0.24, -1.35, 5.24),
      v(s * 0.64, -1.43, 5.21),
      v(s * 1, -1.17, 5.19),
    );
  }
  p.oval(brown, 0, -0.83, 5.19, 0.52, 0.32, 0.25);
  head.add(p.mesh(mat));
  for (const s of [-1, 1]) {
    // Rounded ear silhouette with an inset pink center.
    const shape = new T.Shape();
    shape.moveTo(-2.1, 0);
    shape.quadraticCurveTo(-0.45, 4.9, 0.45, 3.53);
    shape.quadraticCurveTo(1.8, 1.7, 2.05, 0);
    shape.lineTo(-2.1, 0);
    const ear = new T.ExtrudeGeometry(shape, {
      depth: 1,
      bevelSize: 0.58,
      bevelThickness: 0.64,
      bevelSegments: 4,
      curveSegments: 8,
    });
    p.add(ear.clone(), orange, 0, 0, -0.65);
    p.add(ear.scale(0.6, 0.63, 0.3), pink, 0, 0.58, 0.8);
    const e = p.mesh(mat);
    e.position.set(s * 3.81, 2.59, -0.26);
    head.add(e);
    ears.push(e);
    p.curve(
      brown,
      0.18,
      v(-1, 0.24, 0),
      v(-0.55, -0.12, 0.1),
      v(0, -0.24, 0.15),
      v(0.55, -0.12, 0.1),
      v(1, 0.24, 0),
    );
    const lid = p.mesh(mat);
    lid.position.set(s * 2.48, 0.02, 4.52);
    lid.rotation.y = s * 0.32;
    head.add(lid);
    eyes.push(lid);
    p.oval(orange, 0, 0, -2.24, 2.48, 1.76, 4.05, 0, 24);
    p.oval(cream, 0, 0, 0.65, 2.52, 1.67, 2.01, 0, 24);
    for (const i of [-1, 0, 1])
      p.oval(pink, i * 1.06, 0.4, 2.58 - i * i * 0.17, 0.38, 0.35, 0.15);
    p.oval(pink, 0, -0.46, 2.54, 0.83, 0.44, 0.19);
    const paw = p.mesh(mat);
    paw.position.set(-5 + s * 2.52, 1.55, 4.72);
    site.add(paw);
    paws.push(paw);
  }
  p.oval(brown, 0, 0, 0, 0.73, 1, 0.39);
  p.oval(cream, -0.21, 0.36, 0.38, 0.21);
  const peek = p.mesh(mat);
  peek.position.copy(eyes[1].position);
  peek.name = "KittyPeek";
  head.add(peek);
  p.oval(0x792337, 0, 0, 0, 0.83, 1, 0.38);
  p.oval(pink, 0, -0.61, 0.26, 0.52, 0.32, 0.15);
  const mouth = p.mesh(mat);
  mouth.name = "KittyYawn";
  head.add(mouth);
  // The stationary arch keeps the walkway clear as the cream tip sways.
  const tail = new T.TubeGeometry(
    new T.CatmullRomCurve3([
      v(8, 2, -1),
      v(10, 4, 0),
      v(11, 8, 0),
      v(14, 9.45, 0),
      v(17.3, 8, 0),
      v(18.35, 5, 0),
    ]),
    48,
    1.38,
    20,
  );
  const rings = tail.toNonIndexed();
  const uv = rings.attributes.uv;
  p.add(rings, orange, 0, 0, 0);
  const color = p.pieces.at(-1)!.attributes.color,
    band = new T.Color(stripe);
  for (let i = 0; i < uv.count; i += 6) {
    const u = uv.getX(i);
    if ([0.31, 0.52, 0.73].some((center) => Math.abs(center - u) < 0.042))
      for (let j = i; j < i + 6; j++) color.setXYZ(j, band.r, band.g, band.b);
  }
  const arch = p.mesh(mat);
  site.add(arch);
  p.oval(cream, 0, 0, 0, 1.395, 1.395, 1.395, 0, 24);
  p.curve(cream, 1.39, v(0, 0.25, 0), v(0.14, -1.2, 0.18), v(1, -2.6, 0.39));
  p.oval(cream, 1, -2.6, 0.39, 1.39);
  const tip = p.mesh(mat);
  tip.position.set(18.35, 5, 0);
  site.add(tip);
  let petTime = -10,
    passTime = -10,
    near = false;
  const smooth = T.MathUtils.smoothstep;
  return {
    pet(t: number) {
      if (t - petTime > 3.6) petTime = t;
    },
    update(t: number, train?: T.Vector3) {
      const passing = !!train && Math.hypot(train.x + 101, train.z - 96) < 15;
      if (passing && !near) passTime = t;
      near = passing;
      const a = t - petTime,
        b = t - passTime;
      const stretch = smooth(a, 0.18, 1.4) - smooth(a, 2.45, 3.8),
        yawn = smooth(a, 0.9, 1.75) - smooth(a, 2.18, 2.94);
      const glance =
        (smooth(b, 0, 0.3) - smooth(b, 1.65, 2.05)) * (1 - stretch);
      const breath = sin(t * 1.67),
        twitch = Math.pow(Math.max(0, cos(t * 1.29)), 24) * sin(t * 17);
      chest.position.y = 3.62 + stretch * 1.42 + 0.08 * breath;
      body.scale.set(
        1 + 0.035 * stretch,
        1 + breath * 0.038 + 0.1 * stretch,
        1 + breath * 0.025,
      );
      body.position.set(2.63, 4.87 + breath * 0.16 + 0.42 * stretch, -1.4);
      head.position.set(
        -5,
        5.51 + 0.1 * breath + 2.34 * stretch + 0.45 * glance,
        1 - 0.35 * stretch + 1.25 * glance,
      );
      head.rotation.set(
        -0.37 - 0.31 * yawn,
        0.12 + 0.09 * glance,
        -0.083 + 0.14 * stretch,
      );
      ears.forEach((ear, i) => {
        ear.rotation.z =
          (1 - 2 * i) * (0.45 + 0.18 * stretch + (i ? 0.33 : 0.16) * twitch);
        paws[i].position.z = 4.72 + 1.87 * stretch;
        paws[i].rotation.x = -0.16 - 0.24 * stretch;
      });
      peek.visible = glance > 0.05;
      peek.scale.y = glance;
      eyes[1].visible = !peek.visible;
      mouth.visible = yawn > 0.02;
      mouth.scale.y = yawn;
      mouth.position.set(0, -1.35 - 0.81 * yawn, 5.11);
      tip.rotation.z = 0.16 * sin(t * 1.35) + 0.3 * stretch;
      tip.rotation.x = 0.21 * sin(t * 1.76);
      return a;
    },
  };
}

export function buildKitty() {
  const site = new T.Group();
  site.name = "KittyDreamland";
  site.userData.poiId = "kitty";
  site.position.set(-96, 0, 78);
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.8,
  });
  // Soft contact under the sleeping cat, including on devices without shadow maps.
  const disk = new T.CircleGeometry(1, 48);
  const colors = new Float32Array(disk.attributes.position.count * 4);
  colors[3] = 0.66;
  disk.setAttribute("color", new T.BufferAttribute(colors, 4));
  const shade = new T.Mesh(
    disk,
    new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
    }),
  );
  shade.rotation.x = -PI / 2;
  shade.scale.set(13, 8, 1);
  shade.position.set(0, 0.07, 0.3);
  site.add(shade);
  const cat = tabby(site, mat);
  garden(site, mat);
  const flutter = butterflies(site, mat);
  let meow: AudioBuffer | undefined;
  let busy = false;
  async function meowOnce() {
    if (busy || audio.isMuted || !audio.ensure()) return;
    busy = true;
    try {
      if (!meow) {
        const response = await fetch(meowUrl);
        if (!response.ok) throw new Error(response.statusText);
        meow = await audio.decodeClip(await response.arrayBuffer());
      }
      if (audio.isMuted || document.hidden) return;
      const clip = audio.playClip(meow, 0, 0.75);
      if (clip) {
        await new Promise<void>((resolve) =>
          clip.source.addEventListener("ended", () => resolve(), { once: true }),
        );
      }
    } catch (error) {
      console.warn("Could not play kitty meow", error);
    } finally {
      busy = false;
    }
  }
  let now = 0;
  return {
    site,
    anchor: site.position.clone().add(v(0, 15, 0)),
    pet() {
      cat.pet(now);
      void meowOnce();
    },
    update(t: number, train?: T.Vector3) {
      now = t;
      flutter(t, cat.update(t, train));
    },
  };
}

function garden(site: T.Group, mat: T.Material) {
  const p = new Clay();
  // Low mounds keep the grass visible between the two winding flower borders.
  let seed = 945;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blooms: { x: number; y: number; z: number; c: number }[] = [];
  const palette = [0xff507d, 0xffbb24, 0xfff6ea, 0xb68aff];
  for (let i = 0; i < 78; i++) {
    const a = (tau * i) / 78,
      x = -1 + 13 * cos(a),
      z = 7.87 * sin(a) - 0.3;
    if ((x > 9 && z < 3) || (x > 2 && z > 5)) continue;
    p.oval(i % 2 ? 0x66ac44 : 0x459647, x, 0.14, z, 1.58, 0.65, 1.51, 0, 8);
    for (let j = 0; j < 4; j++) {
      const r = 1 + j * 0.067;
      blooms.push({
        x: -1 + (x + 1) * r + random() * 0.55,
        y: 0.88 - j * 0.082 + random() * 0.25,
        z: z * r + random() * 0.45,
        c: palette[j],
      });
    }
  }
  // A heart drawn in two concentric rows of flowers.
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 40; i++) {
      const a = (tau * i) / 40,
        r = 3.62 - j * 0.58;
      const x = 6 + r * sin(a) ** 3,
        z =
          8.4 -
          (r * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))) /
            16;
      if (!j) p.oval(0x47954b, x, 0.19, z, 0.81, 0.49, 0.79, 0, 7);
      blooms.push({ x, y: 0.78 - j * 0.08, z, c: [cream, rose, pink][j] });
    }
  p.oval(0x64b348, 6, 0.09, 8.57, 3.05, 0.36, 2.52);
  // Instance the blossom heads, randomizing tilt and scale without per-frame work.
  const petal = new Clay();
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5;
    petal.add(
      new T.IcosahedronGeometry(1).scale(0.19, 0.15, 0.3).rotateY(a),
      0xffffff,
      0.21 * sin(a),
      0,
      0.21 * cos(a),
    );
  }
  petal.oval(0xffdb6c, 0, 0.13, 0, 0.16, 0.15, 0.16, 0, 6);
  const flowers = new T.InstancedMesh(
    petal.mesh(mat).geometry,
    mat,
    blooms.length,
  );
  const dummy = new T.Object3D();
  blooms.forEach(({ x, y, z, c }, i) => {
    dummy.position.set(x, y, z);
    dummy.scale.setScalar(0.71 + random() * 0.35);
    dummy.rotation.set(random() * 0.58, random() * tau, random() - 0.5);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, new T.Color(c));
  });
  site.add(flowers);
  // Stepping stones lead from the lakeside fork through the tail.
  for (let i = 0; i < 10; i++) {
    const x = 14.6 + Math.max(0, i - 6) * 0.69 + ((i % 2) - 0.5) * 1.1,
      z = -10 + i * 1.9;
    p.drum(0xffdbac, x, 0.11, z, 0.69, 0.75, 0.16, 12);
    for (let j = -1; j <= 1; j++)
      p.drum(
        cream,
        x + j * 0.51,
        0.12,
        z - 0.89 + j * j * 0.16,
        0.22,
        0.25,
        0.18,
        9,
      );
  }
  for (const [x, z, r, c] of [
    [-19, -3, 2.45, 0xf04337],
    [-23, -6, 1.68, 0xff9921],
  ]) {
    p.drum(cream, x, 1.5, z, r * 0.79, r * 0.9, 3, 16);
    p.oval(c, x, 3, z, r * 1.31, r * 0.94, r * 1.31, 0, 22);
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8;
      p.oval(cream, x + sin(a) * r, 3 + r * 0.54, z + cos(a) * r, 0.36);
    }
    p.oval(wood, x, 0.77, z + r * 0.87, 0.7, 1.13, 0.22);
    p.oval(gold, x + 0.31, 0.85, z + r * 0.87 + 0.22, 0.095);
    for (const s of [-1, 1])
      p.oval(mint, x + s * r * 0.55, 1.35, z + r * 0.63, 0.36, 0.4, 0.29);
  }
  // Gingham picnic and wicker basket.
  for (let i = 0; i < 10; i++)
    for (let j = 0; j < 7; j++)
      p.box(
        [cream, 0xff9996, 0xe6414a][(i % 2) + (j % 2)],
        -21 + i * 0.56,
        0.1,
        1.32 + j * 0.56,
        0.56,
        0.13,
        0.56,
      );
  p.box(wood, -20, 0.55, 2.3, 1.32, 0.79, 0.9);
  for (let i = 0; i < 4; i++)
    p.box(0xe6a854, -20, 0.29 + i * 0.2, 2.3, 1.36, 0.082, 0.95);
  p.curve(
    wood,
    0.065,
    v(-20.57, 0.92, 2.3),
    v(-20, 1.54, 2.3),
    v(-19.43, 0.92, 2.3),
  );
  for (let i = 0; i < 3; i++) {
    const x = -20.7 + i * 0.73,
      y = 3.6 + (i % 2) * 0.8;
    p.rod(cream, v(-20, 0.89, 2), v(x, y, 2), 0.024);
    p.oval([pink, gold, mint][i], x, y, 2, 0.46, 0.61, 0.46);
  }
  for (const [x, z, c] of [
    [-18, 2, mint],
    [-19, 3.53, rose],
  ]) {
    p.oval(c, x, 0.66, z, 0.4, 0.55, 0.29);
    p.oval(0xffc495, x, 1.43, z, 0.4);
    p.oval(brown, x, 1.61, z - 0.08, 0.42, 0.34, 0.41);
    for (const s of [-1, 1]) {
      p.rod(
        0x36567c,
        v(x + s * 0.17, 0.31, z),
        v(x + s * 0.23, 0.31, z + 0.85),
        0.16,
      );
      p.rod(c, v(x + s * 0.31, 0.95, z), v(x + s * 0.5, 0.65, z + 0.21), 0.12);
    }
  }
  // A little red panda peeking over the border.
  p.oval(0xcf4724, -13, 1.7, 3.5, 1.31, 1.12, 0.95);
  for (const s of [-1, 1]) {
    p.oval(cream, -13 + s * 0.93, 2.47, 3.5, 0.49);
    p.oval(brown, -13 + s * 0.93, 2.48, 3.73, 0.34);
    p.oval(cream, -13 + s * 0.52, 1.58, 4.25, 0.58, 0.51, 0.25);
    p.oval(brown, -13 + s * 0.53, 1.68, 4.47, 0.22, 0.31, 0.14);
    p.oval(cream, -13 + s * 0.53, 1.78, 4.6, 0.064);
    p.oval(brown, -13 + s * 0.73, 0.86, 4.29, 0.31);
  }
  p.oval(brown, -13, 1.46, 4.58, 0.18, 0.13, 0.13);
  // A floral crown for the arch and a paw-print marker by the fork.
  for (let i = 0; i < 7; i++) {
    const x = 12.15 + i * 0.6,
      y = 9.49 - 0.15 * (x - 14) ** 2;
    p.oval(0x49a354, x, y, 1.36, 0.63, 0.29, 0.23, 0.48 * sin(i * 2));
    if (i % 2) continue;
    for (let j = 0; j < 5; j++)
      p.oval(
        i === 0 || i === 4 ? pink : cream,
        x + 0.33 * sin((j * tau) / 5),
        y + 0.34 * cos((j * tau) / 5),
        1.61,
        0.265,
      );
    p.oval(gold, x, y, 1.81, 0.22);
  }
  p.drum(wood, 12, 1.5, 8, 0.13, 0.17, 3, 8);
  p.oval(wood, 12, 2.64, 8, 1.21, 1.04, 0.22);
  p.oval(cream, 12, 2.64, 8.1, 1.1, 0.93, 0.18);
  p.oval(rose, 12, 2.4, 8.27, 0.51, 0.34, 0.09);
  for (let j = -1; j <= 1; j++)
    p.oval(rose, 12 + j * 0.51, 3 - j * j * 0.18, 8.26, 0.19, 0.24, 0.081);
  // Timber photo frame and bench.
  for (const x of [16, 20]) {
    p.box(wood, x, 2, -6, 0.32, 4, 0.33);
    p.box(wood, x, 0.43, -5, 0.31, 0.86, 0.9);
  }
  for (const y of [1.72, 4]) p.box(wood, 18, y, -6, 4.4, 0.34, 0.33);
  p.box(0xffbd70, 18, 0.88, -5, 4.65, 0.18, 1.24);
  p.heart(rose, 18, 4.15, -5.8, 0.74);
  for (const s of [-1, 1]) p.heart(pink, 18 + s * 1.46, 1.61, -5.78, 0.43);
  site.add(p.mesh(mat));
}

function butterflies(site: T.Group, mat: T.Material) {
  const p = new Clay();
  const swarm = [0x21cceb, 0xff55ae, 0xa57aff].map((c) => {
    const pivot = new T.Group();
    const wings = [-1, 1].map((s) => {
      for (const j of [-1, 1]) {
        const r = j === 1 ? 0.28 : 0.39;
        p.oval(0x382246, s * 0.37, 0, j * 0.25, r, 0.074, r * 1.22);
        p.oval(c, s * 0.34, 0.04, j * 0.25, r * 0.83, 0.083, r);
        p.oval(cream, s * 0.51, 0.118, j * 0.34, 0.084);
      }
      const wing = p.mesh(mat);
      pivot.add(wing);
      return wing;
    });
    site.add(pivot);
    return { pivot, wings };
  });
  const heartMaterial = new T.MeshBasicMaterial({ vertexColors: true });
  const hearts = [rose, pink, rose, pink, rose].map((c) => {
    p.heart(c, 0, 0, 0, 1);
    const heart = p.mesh(heartMaterial);
    heart.raycast = () => {};
    heart.castShadow = false;
    site.add(heart);
    return heart;
  });
  const petals = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4).scale(0.19, 0.045, 0.12),
    new T.MeshBasicMaterial({ color: 0xffbad2 }),
    38,
  );
  petals.boundingSphere = new T.Sphere(v(0, 6, 0), 26);
  petals.raycast = () => {};
  site.add(petals);
  const d = new T.Object3D();
  return (t: number, age: number) => {
    swarm.forEach(({ pivot, wings }, i) => {
      const a = t * (1.1 + i * 0.19) + i * 2;
      pivot.position.set(
        [-5, 6, -14][i] + 3.8 * sin(a),
        [6.7, 2.8, 3.6][i] + 0.83 * sin(2 * a),
        [7.3, 8.3, 3.7][i] + 1.54 * cos(a),
      );
      pivot.rotation.y = -a - PI / 2;
      wings[0].rotation.z = -0.6 - 0.66 * sin(22 * a);
      wings[1].rotation.z = -wings[0].rotation.z;
    });
    hearts.forEach((h, i) => {
      const phase = (age - 0.85 - i * 0.23) / 2.4;
      h.visible = phase > 0 && phase < 1;
      if (!h.visible) return;
      h.scale.setScalar(0.85 * Math.pow(sin(PI * phase), 0.6));
      h.position.set(
        -5 + (i - 2) * (1.55 + phase) + 0.55 * sin(phase * tau + i),
        13.7 + phase * 6.8,
        3.1,
      );
      h.rotation.set(-0.48, 0.13, 0.24 * sin(t * 4 + i));
    });
    for (let i = 0; i < petals.count; i++) {
      const u = (t * 0.14 + i * 0.618) % 1;
      d.position.set(
        -19 + 30 * ((i * 0.381) % 1) + 5 * u + sin(i + t),
        14 * (1 - u),
        10 - u * 10 + 3 * cos(i * 5 + t * 0.57),
      );
      d.rotation.set(t * 2 + i, i + t, t + i);
      d.updateMatrix();
      petals.setMatrixAt(i, d.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
