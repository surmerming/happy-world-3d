import * as T from "three";
import {
  Model,
  v,
  teal,
  gold,
  ivory,
  mint,
  rose,
  cos,
  sin,
  PI,
  pathData,
} from "./kit";

const smooth = T.MathUtils.smoothstep;
function lift(x: number, z: number) {
  if (z > 80) return 7.2 * smooth(x, -105, -68) * (1 - smooth(x, 14, 58));
  if (x < -164) return -8.4 * smooth(z, -77, -48) * (1 - smooth(z, -31, -7));
  return 0;
}
// All positions below are world metres, including the Blender scenery batches.
export function sculpt(
  root: T.Group,
  name: string,
  fn: (p: T.Vector3) => number,
) {
  root.getObjectByName(name)?.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry,
      a = g.attributes.position,
      p = v(0, 0, 0),
      inv = o.matrixWorld.clone().invert();
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      p.y += fn(p);
      p.applyMatrix4(inv);
      a.setXYZ(i, p.x, p.y, p.z);
    }
    a.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
    g.computeBoundingBox();
  });
}
export function crossing(
  root: T.Group,
  track: T.Vector3[],
  stops: Map<string, T.Vector3>,
) {
  const deck = new Model(),
    lamps = new Model(),
    pane = new Model(),
    sea = new Model();
  const paths = pathData(root).flat();
  const entrance = (p: T.Vector3) =>
    p.z > 88 && p.x < 57 && p.x > -104 ? lift(p.x, p.z) : 0;
  sculpt(root, "TRACK__train_loop", (p) => lift(p.x, p.z));
  sculpt(root, "ENV__stations", entrance);
  const gate = stops.get("gate")!;
  gate.y += 7.2;
  root.getObjectByName("STATION__gate")!.position.y += 7.2;
  for (const p of track) p.y += lift(p.x, p.z);
  const rail = new T.CatmullRomCurve3(track, true);
  rail.arcLengthDivisions = 1200;
  const pts = rail.getSpacedPoints(1100);
  const deep = pts.filter((p) => p.x < -166 && p.z > -80 && p.z < -4);
  sculpt(root, "ENV__terrain", (p) => {
    if (p.x > -163 || p.z < -80 || p.z > -4) return 0;
    let d = Infinity;
    for (const q of deep) d = Math.min(d, (p.x - q.x) ** 2 + (p.z - q.z) ** 2);
    return (
      Math.min(
        0,
        lift(p.x, p.z) - 0.55 - 4 * smooth(-lift(p.x, p.z), 0, 5) - p.y,
      ) *
      (1 - smooth(d, 44, 84))
    );
  });
  for (let i = 0; i < 1100; i++) {
    const p = pts[i],
      q = pts[i + 1],
      t = rail.getTangentAt(i / 1100),
      side = v(t.z, 0, -t.x).normalize();
    const at = (x: number, y: number) =>
      p
        .clone()
        .addScaledVector(side, x)
        .add(v(0, y, 0));
    const canal = p.x < -155 && p.z > 38 && p.z < 60;
    if (canal || (p.z > 80 && p.y > 0.42)) {
      const mid = p.clone().lerp(q, 0.5);
      deck.add(
        new T.BoxGeometry(4.5, 0.6, p.distanceTo(q) + 0.15)
          .rotateX(-Math.asin(t.y))
          .rotateY(Math.atan2(t.x, t.z)),
        0xb78256,
        mid.x,
        mid.y - 0.63,
        mid.z,
      );
      for (const s of [-1, 1]) {
        const a = at(2 * s, -0.23);
        deck.rod(gold, a, a.clone().add(q.clone().sub(p)), 0.12);
        if (
          i % 8 === 0 &&
          p.y > 1.5 &&
          Math.abs(p.x) > 13 &&
          !paths.some(([x, b]) => Math.hypot(x - a.x, b + a.z) < 2.7)
        ) {
          deck.drum(ivory, a.x, (p.y - 1) / 2, a.z, 0.58, 0.79, p.y - 1, 8);
          deck.drum(teal, a.x, p.y - 1.19, a.z, 0.91, 0.66, 0.58, 8);
        }
      }
    }
    if (p.x > -164 || p.z < -75 || p.z > -10) continue;
    // Parallel cross-sections share edges. A second shell encloses the aquarium.
    const angle = Math.atan2(t.x, t.z);
    const next = rail.getTangentAt((i + 1) / 1100);
    const other = v(next.z, 0, -next.x).normalize();
    for (const [model, r, c] of [
      [pane, 4.45, 0x62ddff],
      [sea, 6.5, 0x08628a],
    ] as const) {
      const g = new T.CylinderGeometry(r, r, 1, 32, 1, true).rotateX(PI / 2);
      const pos = g.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        const end = pos.getZ(k) > 0;
        const center = end ? q : p,
          normal = end ? other : side;
        const x = pos.getX(k),
          y = pos.getY(k);
        pos.setXYZ(
          k,
          center.x + normal.x * x,
          center.y + 3.05 + y,
          center.z + normal.z * x,
        );
      }
      g.computeVertexNormals();
      model.add(g, c, 0, 0, 0);
    }
    if (i % 4 === 0) {
      deck.add(
        new T.TorusGeometry(4.46, 0.16, 6, 32).rotateY(angle),
        teal,
        p.x,
        p.y + 3.05,
        p.z,
      );
      for (const s of [-1, 1]) {
        const a = at(3.86 * s, 1.28);
        lamps.oval(ivory, a.x, a.y, a.z, 0.25);
      }
    }
  }
  // Tie the two fascia arches to the actual curved span over the main avenue.
  const bridge = pts.filter((p) => Math.abs(p.x) < 15 && p.z > 100);
  for (const side of [-1, 1]) {
    let prev: T.Vector3 | undefined;
    for (const [i, p] of bridge.entries()) {
      const u = i / (bridge.length - 1);
      const arch = v(p.x, 2.95 + 3.36 * 4 * u * (1 - u), p.z + side * 1.92);
      if (prev) deck.rod(ivory, prev, arch, 0.46);
      if (i % 2 === 0) deck.rod(teal, arch, v(p.x, p.y - 0.68, arch.z), 0.14);
      if (i % 3 === 0) lamps.oval(gold, arch.x, arch.y - 0.42, arch.z, 0.15);
      prev = arch;
    }
  }
  // A lift tower links the two concourses.
  for (const x of [-61]) {
    deck.box(teal, x, 3.7, 105, 3, 7.4, 2.7);
    deck.box(0x7ad6e6, x, 3.7, 103.6, 2.5, 6.9, 0.2);
    for (let k = 0; k <= 4; k++)
      deck.box(gold, x, 0.35 + k * 1.75, 103.42, 3, 0.1, 0.15);
    deck.box(ivory, x, 7.15, 106, 4, 0.6, 5);
  }
  deck.finish(root, "ENV__viaduct");
  lamps.finish(root, "Bioluminescent markers", true);
  const glass = pane.finish(root, "ENV__marineCanopy", true);
  Object.assign(glass.material, {
    transparent: true,
    opacity: 0.17,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const ocean = sea.finish(root, "Subsea water", true);
  ocean.material.side = T.BackSide;
  const colors = ocean.geometry.attributes.color;
  const local = new T.Color(),
    turquoise = new T.Color(0x1dc9ca);
  for (let i = 0; i < colors.count; i++) {
    const y = ocean.geometry.attributes.position.getY(i);
    local.setHex(0x033660).lerp(turquoise, smooth(y, -9, 4));
    colors.setXYZ(i, local.r, local.g, local.b);
  }
  const shimmer = { value: 0 };
  ocean.material.onBeforeCompile = (shader) => {
    shader.uniforms.reefTime = shimmer;
    shader.fragmentShader =
      "uniform float reefTime; varying vec3 reef;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 uv=vec2(reef.z,reef.x+.75*reef.y);
      float a=sin(uv.x*1.7+sin(uv.y*2.+reefTime)) + sin(uv.y*1.4+reefTime*.8+cos(uv.x));
      diffuseColor.rgb+=vec3(.04,.14,.16)*(1.-smoothstep(.0,.19,abs(a)));`,
      );
    shader.vertexShader =
      "varying vec3 reef;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nreef=position;",
      );
  };
  const coral = new Model();
  for (let i = 10; i < deep.length - 10; i += 2) {
    const p = deep[i],
      s = i % 4 === 0 ? 1 : -1;
    const x = p.x + s * 4.1,
      y = p.y - 0.4,
      z = p.z;
    coral.oval(0x155875, x, y, z, 0.91, 0.69, 1.5, 1);
    for (let k = -2; k <= 2; k++) {
      const tip = v(x + s * 0.55, y + 1.54 + 0.58 * cos(k + i), z + k * 0.32);
      coral.rod(i % 3 === 0 ? rose : mint, v(x, y, z), tip, 0.095);
      coral.oval(gold, tip.x, tip.y, tip.z, 0.124);
    }
  }
  coral.finish(root, "Coral terrace", true);
  const fish = new Model();
  for (let i = 0; i < 48; i++) {
    const p = deep[12 + (i % (deep.length - 24))],
      s = i % 2 ? 1 : -1,
      x = p.x + s * 5.25,
      y = p.y + 3 + 2.2 * sin(i * 8),
      z = p.z;
    fish.oval([rose, gold, mint, ivory][i % 4], x, y, z, 0.22, 0.32, 0.64, 1);
    fish.drum(gold, x, y, z + 0.58, 0.05, 0.36, 0.54, 3);
    fish.oval(0x14335a, x - s * 0.19, y + 0.07, z - 0.27, 0.06);
  }
  const shoal = fish.finish(root, "Reef shoal", true);
  return (time: number) => {
    shimmer.value = time;
    shoal.position.z = sin(time * 0.7) * 1.12;
    shoal.position.y = 0.42 * cos(time * 1.4);
  };
}
