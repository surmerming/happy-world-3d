import * as T from "three";
import { clamp, fbm2, lerp, rng } from "./noise";

export type WindUniform = { value: number };

export function windPatch(
  material: T.MeshStandardMaterial,
  time: WindUniform,
  key: string,
  strength = 1,
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader =
      "uniform float uTime;\nattribute float aFlex;\nattribute float aPhase;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        transformed.x += (sin(uTime * 0.82 + aPhase) * 0.2 + sin(uTime * 2.15 + aPhase * 1.7) * 0.055) * aFlex * ${strength.toFixed(3)};
        transformed.z += (cos(uTime * 0.66 + aPhase * 1.31) * 0.15 + sin(uTime * 1.83 + aPhase * 0.6) * 0.04) * aFlex * ${strength.toFixed(3)};
        transformed.y += sin(uTime * 1.05 + aPhase * 0.8) * 0.02 * aFlex * ${strength.toFixed(3)};`,
      );
  };
  material.customProgramCacheKey = () => "wind-" + key;
  return material;
}

export class GeoBuilder {
  pos: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  flex: number[] = [];
  phase: number[] = [];
  idx: number[] = [];

  vertex(
    p: T.Vector3,
    uv: [number, number],
    c: number[],
    flex: number,
    phase: number,
  ) {
    const i = this.pos.length / 3;
    this.pos.push(p.x, p.y, p.z);
    this.uv.push(uv[0], uv[1]);
    this.col.push(c[0], c[1], c[2]);
    this.flex.push(flex);
    this.phase.push(phase);
    return i;
  }

  quad(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, a, c, d);
  }

  build() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aFlex", new T.Float32BufferAttribute(this.flex, 1));
    g.setAttribute("aPhase", new T.Float32BufferAttribute(this.phase, 1));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
}

type CulmStyle = { base: number[]; tip: number[]; node: number[] };
const STYLES: CulmStyle[] = [
  { base: [0.075, 0.165, 0.032], tip: [0.175, 0.255, 0.072], node: [0.28, 0.33, 0.17] },
  { base: [0.1, 0.18, 0.04], tip: [0.2, 0.27, 0.082], node: [0.3, 0.34, 0.19] },
  { base: [0.15, 0.175, 0.05], tip: [0.24, 0.25, 0.092], node: [0.32, 0.33, 0.2] },
  { base: [0.085, 0.195, 0.043], tip: [0.19, 0.29, 0.09], node: [0.28, 0.36, 0.19] },
];
const BROKEN = { outer: [0.15, 0.2, 0.06], cut: [0.46, 0.5, 0.27] };

function mix(a: number[], b: number[], t: number) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function scale(a: number[], k: number) {
  return [a[0] * k, a[1] * k, a[2] * k];
}

export function addLeafCard(
  gb: GeoBuilder,
  anchor: T.Vector3,
  outX: number,
  outZ: number,
  size: number,
  tilt: number,
  yawJitter: number,
  tint: number[],
  flex: number,
  phase: number,
  rand: () => number,
) {
  const len = Math.hypot(outX, outZ) || 1;
  outX /= len;
  outZ /= len;
  const tiltCos = Math.cos(tilt),
    tiltSin = Math.sin(tilt);
  const u = new T.Vector3(outX * tiltSin, tiltCos, outZ * tiltSin);
  const a = Math.atan2(outZ, outX) + Math.PI / 2 + (rand() - 0.5) * yawJitter;
  const r = new T.Vector3(Math.cos(a), 0, Math.sin(a));
  const half = size * 0.5;
  const h = size;
  const bl = anchor.clone().addScaledVector(r, -half);
  const br = anchor.clone().addScaledVector(r, half);
  const tr = br.clone().addScaledVector(u, h);
  const tl = bl.clone().addScaledVector(u, h);
  // Slight twist so the card is not perfectly planar.
  const twist = (rand() - 0.5) * 0.35 * size;
  tl.addScaledVector(r, -twist * 0.4);
  tr.addScaledVector(r, twist * 0.4);
  const i0 = gb.vertex(bl, [0, 0], tint, flex, phase);
  const i1 = gb.vertex(br, [1, 0], tint, flex, phase);
  const i2 = gb.vertex(tr, [1, 1], scale(tint, 1.05), flex, phase);
  const i3 = gb.vertex(tl, [0, 1], scale(tint, 1.05), flex, phase);
  gb.quad(i0, i1, i2, i3);
}

export type CulmSpec = {
  x: number;
  z: number;
  y?: number;
  height: number;
  radius: number;
  leanX: number;
  leanZ: number;
  style: number;
  leaves?: boolean;
  leafSize?: number;
  leafFrom?: number;
};

function addCulm(
  culmGb: GeoBuilder,
  leafGb: GeoBuilder | undefined,
  spec: CulmSpec,
  rand: () => number,
) {
  const style = STYLES[spec.style % STYLES.length];
  const { height, radius } = spec;
  const baseX = spec.x,
    baseZ = spec.z,
    baseY = spec.y ?? 0;
  const phase = baseX * 0.55 + baseZ * 0.42 + rand() * 0.4;
  const wobble = rand() * 6.28;
  const centerAt = (t: number) => {
    const k = t / height;
    return new T.Vector3(
      baseX + spec.leanX * k * k * height + Math.sin(k * 2.4 + wobble) * 0.07 * k,
      baseY + t,
      baseZ + spec.leanZ * k * k * height + Math.cos(k * 2.0 + wobble) * 0.06 * k,
    );
  };
  const sides = 8;
  const ringStops = [0, 0.025, 0.075, 0.5, 0.92, 0.972, 1];
  const ringWidth = [1.16, 1.15, 1.0, 0.955, 0.985, 1.08, 1.2];
  const nodes: number[] = [];
  let s = -0.06;
  let step = 0.34 + rand() * 0.08;
  nodes.push(s);
  while (s + step < height) {
    s += step;
    step *= 1.035;
    nodes.push(Math.min(s, height - 0.12));
  }
  nodes.push(height);

  const rows: number[] = [];
  for (let n = 0; n < nodes.length - 1; n++) {
    const a = nodes[n],
      b = nodes[n + 1];
    const stops = n === 0 ? [0, 0.075, 0.5, 0.92, 0.972, 1] : ringStops;
    const widths = n === 0 ? [1.16, 1.0, 0.955, 0.985, 1.08, 1.2] : ringWidth;
    for (let r = 0; r < stops.length; r++) {
      if (r === 0 && n > 0) continue; // share the collar with the previous internode
      const t = lerp(a, b, stops[r]);
      const k = clamp(t / height);
      const center = centerAt(t);
      const radiusAt = radius * (1 - 0.74 * Math.pow(k, 1.55)) * widths[r];
      const collar = stops[r] < 0.08 || stops[r] > 0.96;
      let color = mix(style.base, style.tip, Math.pow(k, 1.25));
      color = scale(color, 0.88 + 0.12 * (n % 2) + (rand() - 0.5) * 0.05);
      if (collar) color = mix(color, style.node, 0.5);
      if (t < 0) color = scale(color, 0.55);
      const flex = Math.pow(k, 2) * 1.0;
      const start = culmGb.pos.length / 3;
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2;
        const p = new T.Vector3(
          center.x + Math.cos(ang) * radiusAt,
          center.y,
          center.z + Math.sin(ang) * radiusAt,
        );
        culmGb.vertex(p, [(i / sides) * 2, t * 0.55], color, flex, phase);
      }
      rows.push(start);
    }
  }
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i];
    for (let s2 = 0; s2 < sides; s2++) {
      const j = (s2 + 1) % sides;
      culmGb.idx.push(a + s2, a + j, b + j, a + s2, b + j, b + s2);
    }
  }
  // Pointed tip.
  const tipCenter = centerAt(height + 0.06);
  const tipIndex = culmGb.vertex(
    tipCenter,
    [0.5, height * 0.55 + 0.05],
    scale(style.tip, 0.9),
    1.0,
    phase,
  );
  const topRow = rows[rows.length - 1];
  for (let i = 0; i < sides; i++) {
    culmGb.idx.push(topRow + i, topRow + ((i + 1) % sides), tipIndex);
  }

  if (leafGb && spec.leaves !== false) {
    const leafTintBase = 0.84 + rand() * 0.24;
    const count = Math.max(6, Math.round(height * 1.75));
    const leafScale = spec.leafSize ?? 1;
    const from = spec.leafFrom ?? 0.36;
    for (let i = 0; i < count; i++) {
      const t = lerp(height * from, height * 1.02, i / (count - 1)) + (rand() - 0.5) * 0.24;
      const az = rand() * Math.PI * 2;
      const outX = Math.cos(az),
        outZ = Math.sin(az);
      const center = centerAt(clamp(t, 0, height));
      const reach = radius * (1 - 0.7 * clamp(t / height)) + 0.03;
      const anchor = new T.Vector3(
        center.x + outX * reach,
        center.y,
        center.z + outZ * reach,
      );
      const size = clamp(height * 0.15, 0.64, 1.0) * (0.8 + rand() * 0.45) * leafScale;
      const tint: number[] = [
        leafTintBase * (1.02 + rand() * 0.1),
        leafTintBase * (0.96 + rand() * 0.08),
        leafTintBase * (0.78 + rand() * 0.12),
      ];
      const flex = Math.pow(clamp(t / height), 2) * 1.02 + 0.1;
      addLeafCard(
        leafGb,
        anchor,
        outX,
        outZ,
        size,
        lerp(0.15, 0.95, rand()),
        1.7,
        tint,
        flex,
        phase + (rand() - 0.5) * 0.5,
        rand,
      );
      if (rand() > 0.45) {
        const az2 = az + (rand() - 0.5) * 1.8;
        addLeafCard(
          leafGb,
          anchor.clone().add(new T.Vector3(outX * 0.18, 0.1, outZ * 0.18)),
          Math.cos(az2),
          Math.sin(az2),
          size * (0.75 + rand() * 0.22),
          lerp(0.25, 1.0, rand()),
          2.2,
          tint,
          flex + 0.08,
          phase + (rand() - 0.5) * 0.7,
          rand,
        );
      }
    }
  }
}

function addStump(gb: GeoBuilder, x: number, z: number, y: number, height: number, radius: number, rand: () => number) {
  const sides = 8;
  const phase = x * 0.55 + z * 0.42;
  const rows: number[] = [];
  const levels = [0, 0.45, 0.82, 1];
  for (const lv of levels) {
    const start = gb.pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const jag = lv === 1 ? (i % 2 === 0 ? 0.04 : -0.05) : 0;
      const r = radius * (lv === 0 ? 1.12 : 1 - 0.08 * lv);
      const col =
        lv === 1
          ? scale(BROKEN.cut, 0.85 + rand() * 0.2)
          : scale(BROKEN.outer, 0.78 + 0.16 * lv + (rand() - 0.5) * 0.08);
      gb.vertex(
        new T.Vector3(x + Math.cos(ang) * r, y + height * lv + jag, z + Math.sin(ang) * r),
        [(i / sides) * 2, lv * height * 0.55],
        col,
        0,
        phase,
      );
    }
    rows.push(start);
  }
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i];
    for (let s = 0; s < sides; s++) {
      const j = (s + 1) % sides;
      gb.idx.push(a + s, a + j, b + j, a + s, b + j, b + s);
    }
  }
  // Splintered pale crown.
  const center = gb.vertex(
    new T.Vector3(x, y + height + 0.015, z),
    [0.5, height],
    scale(BROKEN.cut, 0.95),
    0,
    phase,
  );
  const top = rows[rows.length - 1];
  for (let i = 0; i < sides; i++) gb.idx.push(top + i, top + ((i + 1) % sides), center);
}

function addCutPiece(
  gb: GeoBuilder,
  a: T.Vector3,
  b: T.Vector3,
  radius: number,
  rand: () => number,
) {
  const axis = b.clone().sub(a);
  const len = axis.length();
  const dir = axis.clone().normalize();
  const ref = Math.abs(dir.y) > 0.85 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
  const u = new T.Vector3().crossVectors(dir, ref).normalize();
  const v = new T.Vector3().crossVectors(dir, u).normalize();
  const sides = 8;
  const phase = a.x * 0.55 + a.z * 0.42;
  const rows: number[] = [];
  const segs = Math.max(3, Math.round(len / 0.28));
  const style = STYLES[1];
  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const c = a.clone().addScaledVector(axis, t);
    const r = radius * (1 - 0.18 * t) * (s === 0 || s === segs ? 1.06 : 1);
    const start = gb.pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2;
      const p = c
        .clone()
        .addScaledVector(u, Math.cos(ang) * r)
        .addScaledVector(v, Math.sin(ang) * r);
      const col = scale(mix(style.base, style.tip, t), 0.9 + rand() * 0.15);
      gb.vertex(p, [(i / sides) * 2, t * len * 0.55], col, 0, phase);
    }
    rows.push(start);
  }
  for (let i = 1; i < rows.length; i++) {
    const p = rows[i - 1],
      q = rows[i];
    for (let s = 0; s < sides; s++) {
      const j = (s + 1) % sides;
      gb.idx.push(p + s, p + j, q + j, p + s, q + j, q + s);
    }
  }
  for (const [row, c] of [
    [rows[0], a],
    [rows[rows.length - 1], b],
  ] as const) {
    const center = gb.vertex(c, [0.5, 0], BROKEN.cut, 0, phase);
    for (let i = 0; i < sides; i++) gb.idx.push(row + i, row + ((i + 1) % sides), center);
  }
}

function addShoot(gb: GeoBuilder, x: number, y: number, z: number, height: number, radius: number, rand: () => number) {
  const sides = 7;
  const phase = x * 0.55 + z * 0.42;
  const rows: number[] = [];
  const layers = 5;
  for (let l = 0; l <= layers; l++) {
    const t = l / layers;
    const r = radius * (1 - 0.86 * Math.pow(t, 1.25)) * (0.4 + 0.6 * Math.sin(Math.min(1, t + 0.15) * Math.PI));
    const start = gb.pos.length / 3;
    const base = [0.2, 0.16, 0.065];
    const tip = [0.24, 0.28, 0.09];
    const col = scale(mix(base, tip, t), 0.82 + 0.25 * rand());
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + t * 0.4;
      gb.vertex(
        new T.Vector3(
          x + Math.cos(ang) * r,
          y + height * t,
          z + Math.sin(ang) * r,
        ),
        [(i / sides) * 2, t * height],
        col,
        0,
        phase,
      );
    }
    rows.push(start);
  }
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1],
      b = rows[i];
    for (let s = 0; s < sides; s++) {
      const j = (s + 1) % sides;
      gb.idx.push(a + s, a + j, b + j, a + s, b + j, b + s);
    }
  }
}

export function buildBamboo(o: {
  culmTex: T.Texture;
  leafTex: T.Texture;
  time: WindUniform;
  heightAt: (x: number, z: number) => number;
  culms: CulmSpec[];
  stumps: [number, number, number, number][];
  pieces: [number, number, number, number, number, number, number][];
  shoots: [number, number, number, number][];
  undergrowth: [number, number, number][];
}) {
  const culmGb = new GeoBuilder();
  const leafGb = new GeoBuilder();
  const rand = rng(8841);
  for (const spec of o.culms) {
    addCulm(culmGb, leafGb, { ...spec, y: spec.y ?? o.heightAt(spec.x, spec.z) }, rand);
  }
  for (const [x, z, h, r] of o.stumps) {
    addStump(culmGb, x, z, o.heightAt(x, z), h, r, rand);
  }
  for (const [x0, z0, y0, x1, z1, y1, r] of o.pieces) {
    const p0 = new T.Vector3(x0, o.heightAt(x0, z0) + y0, z0);
    const p1 = new T.Vector3(x1, o.heightAt(x1, z1) + y1, z1);
    addCutPiece(culmGb, p0, p1, r, rand);
  }
  for (const [x, z, h, r] of o.shoots) {
    addShoot(culmGb, x, o.heightAt(x, z), z, h, r, rand);
  }
  // Soft ground plants: small leaf fans tucked around rocks and trunks.
  for (const [x, z, size] of o.undergrowth) {
    const y = o.heightAt(x, z);
    for (let i = 0; i < 3; i++) {
      const az = rand() * Math.PI * 2;
      const tintK = 0.62 + rand() * 0.22;
      addLeafCard(
        leafGb,
        new T.Vector3(x + Math.cos(az) * 0.12 * i, y + 0.01, z + Math.sin(az) * 0.12 * i),
        Math.cos(az),
        Math.sin(az),
        size * (0.8 + rand() * 0.35),
        0.45 + rand() * 0.55,
        2.4,
        [tintK * 0.95, tintK, tintK * 0.72],
        0.16,
        x * 0.55 + z * 0.42 + rand() * 0.5,
        rand,
      );
    }
  }

  const culmMat = windPatch(
    new T.MeshStandardMaterial({
      map: o.culmTex,
      vertexColors: true,
      roughness: 0.42,
      metalness: 0,
    }),
    o.time,
    "bamboo-culm",
  );
  const leafMat = windPatch(
    new T.MeshStandardMaterial({
      map: o.leafTex,
      vertexColors: true,
      alphaTest: 0.42,
      side: T.DoubleSide,
      roughness: 0.74,
      metalness: 0,
    }),
    o.time,
    "bamboo-leaf",
  );
  const culmMesh = new T.Mesh(culmGb.build(), culmMat);
  culmMesh.castShadow = true;
  culmMesh.receiveShadow = true;
  const leafMesh = new T.Mesh(leafGb.build(), leafMat);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  const group = new T.Group();
  group.add(culmMesh, leafMesh);
  return {
    group,
    culmMat,
    leafMat,
    dispose() {
      culmMesh.geometry.dispose();
      leafMesh.geometry.dispose();
      culmMat.dispose();
      leafMat.dispose();
    },
  };
}

export function buildGrass(o: {
  time: WindUniform;
  count: number;
  heightAt: (x: number, z: number) => number;
  keepOut: (x: number, z: number) => boolean;
}) {
  // A curved blade, one unit tall, instanced across the lawn.
  const levels = [0, 0.28, 0.56, 0.82, 1];
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < levels.length; i++) {
    const t = levels[i];
    const w = t === 1 ? 0.006 : 0.026 * (1 - t * 0.82);
    const bend = 0.26 * t * t;
    pos.push(-w, t, bend, w, t, bend);
    uv.push(0, t, 1, t);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    roughness: 0.86,
    metalness: 0,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = o.time;
    shader.vertexShader =
      "uniform float uTime;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float windPh = 0.0;
        #ifdef USE_INSTANCING
          windPh = instanceMatrix[3].x * 0.85 + instanceMatrix[3].z * 0.65;
        #endif
        float bendAmt = position.y * position.y;
        transformed.x += (sin(uTime * 1.65 + windPh) * 0.16 + sin(uTime * 3.2 + windPh * 1.8) * 0.045) * bendAmt;
        transformed.z += cos(uTime * 1.25 + windPh * 1.2) * 0.09 * bendAmt;`,
      );
  };
  mat.customProgramCacheKey = () => "grass-wind";
  const mesh = new T.InstancedMesh(geo, mat, o.count);
  const rand = rng(337);
  const dummy = new T.Object3D();
  const color = new T.Color();
  let placed = 0;
  let guard = 0;
  while (placed < o.count && guard++ < o.count * 8) {
    const x = (rand() - 0.5) * 18;
    const z = -8.5 + rand() * 14.5;
    if (o.keepOut(x, z)) continue;
    if (fbm2(x * 0.6 + 13, z * 0.6 + 5, 2) < 0.3) continue;
    if (z > 2.2 && rand() > 0.35) continue;
    const h = o.heightAt(x, z);
    if (h < -0.05) continue;
    dummy.position.set(x, h, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const tall = rand() > 0.91 ? 0.09 : 0;
    const height = 0.05 + rand() * 0.085 + tall;
    dummy.scale.set(0.75 + rand() * 0.6, height, 0.75 + rand() * 0.45);
    dummy.updateMatrix();
    mesh.setMatrixAt(placed, dummy.matrix);
    const lush = fbm2(x * 0.35 + 3, z * 0.35 + 8, 2);
    const dry = clamp((lush - 0.56) * 3.2) * 0.5;
    color.setRGB(
      lerp(0.062, 0.17, lush) + dry * 0.1,
      lerp(0.115, 0.23, lush) + dry * 0.07,
      lerp(0.026, 0.058, lush) + dry * 0.02,
    );
    mesh.setColorAt(placed, color);
    placed++;
  }
  mesh.count = placed;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.receiveShadow = true;
  return { mesh, dispose: () => (geo.dispose(), mat.dispose()) };
}

export function buildLeafLitter(o: {
  count: number;
  leafTex: T.Texture;
  heightAt: (x: number, z: number) => number;
}) {
  const geo = new T.PlaneGeometry(0.2, 0.088);
  geo.rotateX(-Math.PI / 2);
  const mat = new T.MeshStandardMaterial({
    map: o.leafTex,
    alphaTest: 0.38,
    side: T.DoubleSide,
    roughness: 0.8,
    metalness: 0,
    color: 0xd9d2a0,
  });
  const mesh = new T.InstancedMesh(geo, mat, o.count);
  const rand = rng(551);
  const dummy = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < o.count; i++) {
    let x = 0,
      z = 0;
    for (let t = 0; t < 12; t++) {
      // Cluster litter under bamboo and around the panda's dining spot.
      const cluster = rand();
      if (cluster < 0.45) {
        x = (rand() - 0.5) * 14;
        z = -7 + rand() * 11;
      } else if (cluster < 0.75) {
        const a = rand() * Math.PI * 2,
          r = Math.sqrt(rand()) * 2.1;
        x = 0.1 + Math.cos(a) * r;
        z = 0.55 + Math.sin(a) * r * 0.8;
      } else {
        x = (rand() - 0.5) * 7;
        z = 1.5 + rand() * 3;
      }
      const pond =
        Math.pow((x - 2.62) / 1.28, 2) + Math.pow((z - 0.55) / 0.86, 2);
      if (pond > 1.08) break;
    }
    const pond = Math.pow((x - 2.62) / 1.28, 2) + Math.pow((z - 0.55) / 0.86, 2);
    const floating = pond < 0.82;
    dummy.position.set(
      x,
      floating ? 0.105 : o.heightAt(x, z) + 0.015,
      floating ? Math.min(z, 1.1) : z,
    );
    dummy.rotation.set(
      floating ? 0 : (rand() - 0.5) * 0.3,
      rand() * Math.PI * 2,
      floating ? 0 : (rand() - 0.5) * 0.3,
    );
    const s = 0.65 + rand() * 0.8;
    dummy.scale.set(s, 1, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    const k = 0.65 + rand() * 0.5;
    color.setRGB(k * (0.95 + rand() * 0.2), k, k * (0.7 + rand() * 0.2));
    mesh.setColorAt(i, color);
  }
  mesh.receiveShadow = true;
  return { mesh, dispose: () => (geo.dispose(), mat.dispose()) };
}