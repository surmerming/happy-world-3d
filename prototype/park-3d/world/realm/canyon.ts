import * as T from "three";
import { Model, v, ivory, gold, teal, rose, cos, sin, PI, seeded } from "./kit";

export function canyon(root: T.Group) {
  const path = JSON.parse(
    root.getObjectByName("POI__jungle_coaster")!.userData.route,
  ) as number[][];
  const line = new T.CatmullRomCurve3(
    path.map((p) => v(p[0], p[1], p[2])),
    true,
  );
  const car = root.getObjectByName("RIDE__car")!,
    rock = new Model(),
    lights = new Model(),
    rand = seeded(231);
  function frame(i: number) {
    const p = line.getPointAt(i / 600),
      t = line.getTangentAt(i / 600);
    const right = v(0, 1, 0).cross(t).normalize(),
      up = t.clone().cross(right);
    const q = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(right, up, t),
    );
    return (x: number, y: number, z = 0) =>
      v(x, y, z).applyQuaternion(q).add(p);
  }
  const jaw = frame(136);
  function ball(
    model: Model,
    p: T.Vector3,
    c: number,
    r: number,
    h = r,
    d = r,
  ) {
    model.oval(c, p.x, p.y, p.z, r, h, d, 1);
  }
  for (let i = 0; i < 28; i++) {
    const a = (PI * i) / 14;
    ball(
      rock,
      jaw(6.6 * cos(a), 1 + 6.8 * sin(a)),
      i % 2 ? 0xb93727 : 0xd95929,
      1.85,
      1.85,
      1.8,
    );
  }
  for (const s of [-1, 1]) {
    ball(rock, jaw(s * 3.8, 7.5), 0x923228, 2.45);
    ball(lights, jaw(s * 3.8, 7.6, -2), gold, 1.18);
    ball(rock, jaw(s * 3.8, 7.6, -2.95), 0x33142b, 0.27, 0.78, 0.32);
    rock.rod(gold, jaw(s * 4, 8.6), jaw(s * 7, 12.3, 2), 0.65);
    for (let j = 0; j < 3; j++) {
      const a = jaw(s * (1 + j * 1.45), 6.8 - j * 0.74, -0.8),
        b = jaw(s * (1 + j * 1.35), 5.2 - j * 0.71, -0.8);
      const axis = a.clone().sub(b);
      const g = new T.ConeGeometry(0.55, axis.length(), 7).applyQuaternion(
        new T.Quaternion().setFromUnitVectors(
          v(0, 1, 0),
          axis.normalize().negate(),
        ),
      );
      a.lerp(b, 0.5);
      rock.add(g, ivory, a.x, a.y, a.z);
    }
  }
  // A ruined ceremonial gateway and a series of fossil ribs.
  const gate = frame(248);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      ball(
        rock,
        gate(5.3 * s, -5 + 1.62 * j),
        j % 2 ? 0xb49b77 : 0x91715a,
        1.32,
        1.32,
        1.44,
      );
  }
  rock.rod(0xaf8258, gate(-7, 7), gate(7, 7), 1.27);
  for (let i = -3; i <= 3; i++)
    ball(lights, gate(i * 1.76, 6.8, -1.15), gold, 0.28);
  for (let i = 365; i < 394; i += 6) {
    const f = frame(i);
    for (const s of [-1, 1])
      rock.line(
        ivory,
        0.36,
        ...[
          f(0, 6),
          f(s * 3, 5.6),
          f(s * 5, 3),
          f(s * 5.1, 0.2),
          f(s * 4, -1.9),
        ].map((p) => p.toArray()),
      );
    ball(rock, f(0, 6), ivory, 0.84);
  }
  const falls = frame(206);
  const stream = new Model();
  for (const s of [-1, 1])
    for (let i = 0; i < 13; i++) {
      const p = falls(s * (3.7 + rand() * 1.1), 6, rand() * 3);
      stream.rod(
        i % 3 ? 0x54dcef : ivory,
        p,
        v(p.x, 0.4, p.z),
        0.13 + rand() * 0.17,
      );
    }
  const water = stream.finish(root, "Cascade veil", true);
  Object.assign(water.material, {
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
  });
  const pool = frame(526)(0, 0);
  rock.drum(teal, pool.x, 1.27, pool.z, 3.05, 3.55, 2.5, 24);
  lights.drum(0x48cadd, pool.x, 2.55, pool.z, 3.03, 3.03, 0.06, 24);
  rock.finish(root, "ENV__canyon");
  lights.finish(root, "Canyon eyes", true);
  const n = 120,
    geo = new T.BufferGeometry(),
    attr = new T.BufferAttribute(new Float32Array(3 * n), 3);
  geo.setAttribute("position", attr);
  const spray = new T.Points(
    geo,
    new T.PointsMaterial({ size: 0.26, color: 0xc9ffff }),
  );
  spray.frustumCulled = false;
  spray.name = "River spray";
  root.add(spray);
  let hit = -100;
  const smoke = new Model();
  for (let i = 0; i < 13; i++)
    smoke.oval(
      0x86464a,
      sin(i * 3) * 2,
      i * 1.22,
      cos(i * 2) * 2,
      1.9 + i * 0.23,
      2.4,
      2.45,
      1,
    );
  const plume = smoke.finish(root, "Caldera plume");
  plume.position.set(117, 43, -67);
  Object.assign(plume.material, {
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  plume.castShadow = false;
  const lava = root.getObjectByName("ENV__lava") as T.Mesh<
    T.BufferGeometry,
    T.MeshBasicMaterial
  >;
  const clock = { value: 0 };
  lava.material.onBeforeCompile = (shader) => {
    shader.uniforms.flowTime = clock;
    shader.vertexShader =
      "varying float height;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nheight=position.y;",
      );
    shader.fragmentShader =
      "uniform float flowTime;varying float height;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb+=vec3(.74,.42,.034)*smoothstep(.18,1.,sin(height*1.34+flowTime*4.));",
      );
  };
  const embers = new T.BufferGeometry(),
    particles = new T.BufferAttribute(new Float32Array(96 * 3), 3);
  embers.setAttribute("position", particles);
  const sparks = new T.Points(
    embers,
    new T.PointsMaterial({
      size: 0.44,
      color: 0xffb33b,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sparks.position.set(117, 43, -67);
  sparks.frustumCulled = false;
  sparks.name = "Volcano sparks";
  root.add(sparks);

  const update = (t: number) => {
    clock.value = t;
    sparks.visible = t > 0;
    for (let i = 0; i < 96; i++) {
      const a = (t * 0.54 + i * 0.618) % 1,
        r = 2 + a * (i % 6);
      particles.setXYZ(
        i,
        r * sin(i * 5),
        a * (19 + (i % 11)) - 22 * a * a,
        r * cos(i * 5),
      );
    }
    particles.needsUpdate = true;
    plume.rotation.y = 0.21 * t;
    plume.scale.y = 0.9 + 0.16 * sin(t);
    water.position.y = 0.26 * sin(9 * t);
    if (car.position.distanceToSquared(pool) < 12) hit = t;
    const dt = t - hit;
    spray.visible = dt >= 0 && dt < 1.4;
    if (!spray.visible) return;
    for (let i = 0; i < n; i++) {
      const age = dt * (1 + (i % 7) * 0.09);
      attr.setXYZ(
        i,
        pool.x + sin(i * 2.4) * (1 + age * 3),
        2.56 + age * (5 + (i % 6)) - 6 * age * age,
        pool.z + cos(i * 2.4) * (1 + age * 3),
      );
    }
    attr.needsUpdate = true;
  };
  return { jaw, update };
}
