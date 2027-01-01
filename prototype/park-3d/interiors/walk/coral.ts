import { schoolingFish } from "./school";
import { rippleSand } from "./reef";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Tide = { value: number };
const tau = 2 * Math.PI;
const up = new T.Vector3(0, 1, 0);

// Build a colony once. Each branch is a tapered sweep with a round growing tip.
function antlers(random: () => number, fan = false, levels = 3) {
  const vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const sides = 5;
  function branch(base: T.Vector3, az: number, tilt: number, length: number, width: number, depth: number) {
    const dir = new T.Vector3(Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt));
    const side = new T.Vector3(-Math.sin(az), 0, Math.cos(az));
    const bend = (random() - 0.5) * length * 0.36;
    function at(t: number) {
      return base
        .clone()
        .addScaledVector(dir, t * length)
        .addScaledVector(side, bend * t * t)
        .addScaledVector(up, length * 0.21 * t * t * Math.sin(tilt));
    }
    for (let j = 0; j <= 5; j++) {
      const t = Math.min(j / 3, 1),
        center = at(t);
      const axis = at(t + 0.01)
        .sub(center)
        .normalize();
      const x = new T.Vector3().crossVectors(axis, side).normalize();
      const z = new T.Vector3().crossVectors(axis, x);
      const r = width * (1 - 0.32 * t) * (j === 4 ? 0.72 : j === 5 ? 0.04 : 1);
      if (j > 3) center.addScaledVector(axis, width * (j === 4 ? 0.49 : 0.68));
      const light = 0.48 + 0.14 * (4 - Math.min(depth, 4)) + 0.16 * t;
      const white = depth === 0 ? Math.max(0, (j - 1) / 4) : 0;
      for (let k = 0; k < sides; k++) {
        const a = (tau * k) / sides,
          n = vertices.length / 3;
        const v = center
          .clone()
          .addScaledVector(x, r * Math.cos(a))
          .addScaledVector(z, r * Math.sin(a));
        vertices.push(v.x, v.y, v.z);
        colors.push(light, light + 0.58 * white, light + white);
        if (j) {
          const next = k === sides - 1 ? n + 1 - sides : n + 1;
          indices.push(n - sides, next - sides, n, n, next - sides, next);
        }
      }
    }
    if (depth === 0) return;
    if (fan) {
      for (const side of [-1, 1]) {
        const angle = tilt * 0.9 + side * (0.24 + random() * 0.4);
        branch(at(0.84 + random() * 0.16), 0, angle, length * (0.68 + 0.19 * random()), width * 0.74, depth - 1);
      }
      return;
    }
    const count = depth === 3 ? 6 : depth === 2 ? 5 : 3;
    for (let k = 0; k < count; k++) {
      const t = 0.36 + (0.63 * (k + random() * 0.25)) / (count - 0.7);
      const angle = az + k * 2.4 + random() * 0.8;
      branch(
        at(t),
        angle,
        k === count - 1 ? 0.14 + random() * 0.25 : 0.65 + random() * 0.86,
        length * (0.54 + 0.34 * random()),
        width * 0.69,
        depth - 1,
      );
    }
  }
  if (fan) branch(new T.Vector3(), 0, 0, 0.42, 0.071, 6);
  else branch(new T.Vector3(), 0, 0.18, 0.59, 0.105, levels);
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geom.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

// Thin overlapping plates with scalloped margins, radial ribs and pale rims.
function shelves() {
  const plates = [];
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4,
      r = 0.68 - 0.044 * i;
    const g = new T.RingGeometry(0.005, 1, 44, 5);
    const p = g.attributes.position,
      colors = [];
    for (let j = 0; j < p.count; j++) {
      const u = p.getX(j),
        v = p.getY(j),
        t = Math.hypot(u, v),
        b = Math.atan2(u, v);
      const scale = r * (1 + 0.09 * Math.sin(5 * b + a) + 0.045 * Math.cos(11 * b));
      const h = t * t * (0.16 + 0.055 * Math.sin(b * 6 + a) + 0.018 * Math.cos(b * 24));
      p.setXYZ(j, u * scale + 0.24 * Math.sin(a), i * 0.103 + h, -v * scale * 0.84 + 0.24 * Math.cos(a));
      const light = (0.44 + 0.58 * t + 0.11 * Math.sin(26 * b)) * (0.72 + i * 0.065);
      colors.push(light, light + 0.46 * t ** 12, light + 1.6 * t ** 12);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    plates.push(g);
  }
  const stem = new T.CylinderGeometry(0.09, 0.19, 1.1, 9).translate(0, 0.015, 0);
  stem.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(stem.attributes.position.count * 3).fill(0.55), 3));
  plates.push(stem);
  return mergeGeometries(plates);
}

function boulder(detail = 16) {
  const g = new T.SphereGeometry(1, detail, detail * 0.625),
    p = g.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const n = Math.sin(x * 6 + z * 3) * Math.cos(y * 8 - z * 5) + 0.38 * Math.cos(x * 13 + y * 5);
    const s = 1 + 0.13 * n;
    p.setXYZ(i, x * s, y * s, z * s);
    const light = 0.66 + 0.34 * y + 0.15 * n;
    colors.push(light, light, light);
  }
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function reefMaterial(tide: Tide) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.88 });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.tide = tide;
    shader.vertexShader =
      "varying vec3 reefPoint;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nreefPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader =
      "uniform float tide; varying vec3 reefPoint;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 q=reefPoint.xz*4.+reefPoint.y*.8;
      q+=.6*sin(q.yx+tide*.56)+.32*cos(q.xy*1.7-tide*.42);
      float web=abs(sin(q.x)+cos(q.y)+.52*sin(q.x+q.y*.6+tide*.3));
      float pores=sin(reefPoint.x*118.+reefPoint.y*95.)*cos(reefPoint.z*109.-reefPoint.y*61.);
      diffuseColor.rgb*=.87+.12*pores+.58*pow(1.-min(web,1.),7.);
      `,
      );
  };
  return m;
}

export function shallowReef(glb: T.Group, tide: Tide, water: T.Mesh) {

  const west = new T.Group(),
    ring = new T.Group();
  west.name = "ShallowReef";
  west.position.set(-23.7, 2.52, 0);
  west.rotation.y = Math.PI / 2;
  west.scale.setScalar(0.7);
  const shell = new T.Group();
  shell.name = "ENV__reef_globe";
  shell.position.set(-23.7, 4.25, 0);
  const radius = 3.55;
  const sphere = new T.SphereGeometry(radius, 96, 64);
  // The player can walk right up to the side. Bridge the recessed wall
  // socket to the equator so the rear hemisphere never floats off the wall.
  const collar = new T.Mesh(
    new T.CylinderGeometry(radius + .035, 3.87, 2.55, 96, 1, true),
    new T.MeshStandardMaterial({ color: 0x267694, metalness: .24, roughness: .39 }),
  );
  collar.rotation.z = -Math.PI / 2;
  collar.position.x = -1.275;
  shell.add(collar);
  for (const [x, r, thickness, color] of [
    [0, radius, .105, 0xb9e9ee],
    [-.23, radius + .08, .038, 0xffc475],
    [-2.34, 3.84, .065, 0x93edf8],
  ]) {
    const rim = new T.Mesh(new T.TorusGeometry(r, thickness, 12, 96),
      new T.MeshStandardMaterial({ color, roughness: .32, metalness: .23 }));
    rim.rotation.y = Math.PI / 2;
    rim.position.x = x;
    shell.add(rim);
  }
  // Stop the underwater backdrop before the wall's original mounting rings.
  const waterShell = sphere.clone();
  const back = waterShell.attributes.position;
  for (let i = 0; i < back.count; i++) back.setX(i, Math.max(-.95, back.getX(i)));
  shell.add(new T.Mesh(waterShell, water.material));

  // Extend the sandy shelf down the glass. The undulating edge is shared by
  // the upper and lower surfaces, even when the viewer is below the shelf.
  const innerRadius = radius - .025;
  const sandY = west.position.y - shell.position.y;
  const latitude = Math.acos(sandY / innerRadius);
  const edge = innerRadius * Math.sin(latitude);
  const bed = new T.SphereGeometry(innerRadius, 96, 24, 0, tau, latitude, Math.PI - latitude);
  const sand = new T.CircleGeometry(edge, 96);
  sand.rotateX(-Math.PI / 2);
  sand.translate(0, sandY, 0);
  for (const geo of [bed, sand]) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      const wave = .15 * Math.sin(5*a) + .075 * Math.cos(9*a);
      const r = Math.hypot(x,z);
      if (r < .01) continue;
      const height = y + wave * (r / edge) ** 5;
      const k = Math.sqrt(Math.max(0, innerRadius ** 2 - height ** 2)) / r;
      p.setXYZ(i, x*k, height, z*k);
    }
    geo.computeVertexNormals();
  }
  shell.add(new T.Mesh(bed, rippleSand(tide, 0xb39263)), new T.Mesh(sand, rippleSand(tide, 0xe3cc99)));
  const globe = new T.Mesh(sphere, new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec3 n,eye;
      void main(){vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 n,eye;
      void main(){vec3 N=normalize(n);
        float edge=pow(1.-max(0.,dot(N,normalize(eye))),2.);
        float glint=pow(max(0.,dot(N,normalize(vec3(-.5,.67,.65)))),68.);
        gl_FragColor=vec4(mix(vec3(.12,.74,.93),vec3(.9,1.,1.),glint+edge),.06+.85*edge+.62*glint);}`,
  }));
  globe.renderOrder = 3;
  shell.add(globe);
  glb.add(shell);
  ring.name = "ReefFans";
  ring.position.set(0, 0.86, 0.5);
  glb.add(west, ring);
  const close = new T.Group();
  close.name = "ReefDepth";
  close.visible = false;
  west.add(close);
  const backdrop = water.clone();
  backdrop.visible = true;
  backdrop.position.set(0, 1, 0);
  backdrop.name = "ReefWater";
  backdrop.scale.setScalar(2);
  close.add(backdrop);
  let seed = 173;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const material = reefMaterial(tide);
  const stone = boulder(),
    horn = antlers(random),
    plate = shelves();
  const tr = new T.Object3D();
  function batch(parent: T.Group, geometry: T.BufferGeometry, capacity: number) {
    const m = new T.InstancedMesh(geometry, material, capacity);
    m.count = 0;
    parent.add(m);
    return (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, yaw = random() * tau) => {
      tr.position.set(x, y, z);
      tr.scale.set(sx, sy, sz);
      tr.rotation.set(0, yaw, 0);
      tr.updateMatrix();
      m.setMatrixAt(m.count, tr.matrix);
      m.setColorAt(m.count++, new T.Color(color));
    };
  }
  const pebble = boulder(8);
  const gravel = batch(west, pebble, 74);
  const rock = batch(west, stone, 52),
    branches = batch(west, horn, 21),
    tables = batch(west, plate, 14);
  const stones = [0x415565, 0x356873, 0x53657c, 0x566484];
  const hues = [0xff4766, 0xff9329, 0xb878ff, 0x39e0bc, 0xff598f];
  // Two high outcrops frame a lower sandy channel.
  const sites = [
    [-2.48, -0.62, 0.68, 2],
    [-1.72, -0.68, 1.05, 0],
    [-0.85, -1.16, 0.57, 1],
    [0.35, -1.2, 0.48, 3],
    [1.22, -0.85, 0.95, 2],
    [2.17, -0.63, 0.75, 1],
    [2.96, -0.25, 0.47, 0],
    [-2.76, 0.44, 0.46, 3],
    [-1.11, 0.16, 0.45, 1],
    [0.71, 0.17, 0.48, 0],
    [2.32, 0.53, 0.53, 3],
    [-1.86, 1.12, 0.31, 4],
    [1.48, 1.16, 0.28, 2],
  ];
  for (const [x, z, h, k] of sites) {
    rock(x, h * 0.28, z, 0.87, h * 0.8, 0.77, stones[k % 4]);
    branches(x, h * 0.82, z, 0.48 + h * 0.46, 0.38 + h * 0.65, 0.45 + h * 0.4, hues[k]);
    tables(
      x - 0.32,
      Math.max(0.48, h * 0.91),
      z + 0.52,
      0.43 + h * 0.36,
      0.42 + h * 0.27,
      0.47 + h * 0.33,
      [0xff824c, 0x46cbb4, 0xff5685, 0x9561dd, 0xf6ac32][k],
    );
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + random(),
        s = 0.19 + random() * 0.22;
      rock(x + 0.63 * Math.cos(a), 0.04, z + 0.57 * Math.sin(a), s * 1.2, s, s, stones[i]);
    }
  }
  for (let i = 0; i < 74; i++) {
    const a = random() * tau,
      r = Math.sqrt(random()),
      s = 0.035 + 0.14 * random() ** 3;
    gravel(3.9 * r * Math.cos(a), 0.01, 2.56 * r * Math.sin(a), s * 1.35, s * 0.63, s, stones[i % 4]);
  }
  const fans = batch(west, antlers(random, true), 3);
  fans(-1.42, 0.68, -1.46, 1.18, 1.39, 1, 0xff4156, 0.18);
  fans(1.79, 0.39, -1.44, 1.18, 1.45, 1, 0xff9150, -0.36);
  fans(-2.83, 0.35, -0.18, 0.74, 0.83, 1, 0xe365f2, 0.4);

  // Corrugated mounds fill low ledges between the taller colonies.
  const mound = new T.SphereGeometry(1, 64, 36);
  const mp = mound.attributes.position,
    shades = [];
  for (let i = 0; i < mp.count; i++) {
    const x = mp.getX(i),
      y = mp.getY(i),
      z = mp.getZ(i);
    const ridge = Math.sin(19 * x + 2.6 * Math.sin(6 * z + 4 * y) + 2 * Math.sin(7 * y - 4 * z));
    const d = 1 + 0.046 * ridge;
    mp.setXYZ(i, x * d, y * d, z * d);
    const c = 0.54 + 0.39 * ridge;
    shades.push(c, c + 0.11, c);
  }
  mound.setAttribute("color", new T.Float32BufferAttribute(shades, 3));
  mound.computeVertexNormals();
  const domes = batch(west, mound, 10);
  for (const [x, y, z, r] of [
    [-2.35, 0.34, 0.95, 0.42],
    [-1.1, 0.26, 0.85, 0.39],
    [-0.55, 0.26, 0.47, 0.23],
    [0.86, 0.31, 0.81, 0.32],
    [2.18, 0.38, 1.11, 0.44],
  ]) {
    domes(x, y, z, r, r * 0.87, r, 0xbdde56);
    domes(x + r * 0.73, y - 0.08, z + 0.16, r * 0.63, r * 0.61, r * 0.62, 0x4ddfa5);
  }
  // Short grass tufts along the outer edge, leaving the sand channel clear.
  const blades = [];
  for (let i = 0; i < 15; i++) {
    const blade = new T.PlaneGeometry(1, 1, 1, 6),
      p = blade.attributes.position,
      colors = [];
    const a = i * 2.4,
      h = 0.31 + 0.28 * Math.sin(i * 7) ** 2;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.5,
        r = 0.09 + 0.19 * t * t;
      const w = p.getX(j) * 0.066 * (1 - t ** 3);
      p.setXYZ(j, r * Math.cos(a) + w * Math.sin(a), t * h, r * Math.sin(a) - w * Math.cos(a));
      colors.push(0.14 + t * 0.42, 0.26 + 0.85 * t, 0.22 + 0.64 * t);
    }
    blade.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    blade.computeVertexNormals();
    blades.push(blade);
  }
  const grass = batch(west, mergeGeometries(blades), 14);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const a = i * 0.36 - 0.52;
      grass(side * (0.85 + 2.56 * Math.sin(a + 0.57)), 0, 1.56 * Math.cos(a), 1, 0.6 + 0.64 * random(), 1, 0x3cd6a3);
    }
  }
  const seabed = new T.Mesh(new T.PlaneGeometry(22.98, 10.98), rippleSand(tide, 0x84c9ca));
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -.02;
  ring.add(seabed);
  const ridges = batch(ring, stone, 56);
  const seaFans = batch(ring, horn, 18);
  const caps = batch(ring, plate, 18);
  for (let i = 0; i < 28; i++) {
    const x = -10.25 + (i%14)*1.57;
    const z = (i<14 ? -1 : 1)*(4.04 + random()*.56);
    const h = .15 + (.45 + random()*.9) * Math.pow(Math.abs(x)/10, 2) + (i<14 ? .38 : 0);
    ridges(x, 0, z, 1.02, h, .75, stones[i%4]);
    ridges(x+.36, 0, z*.86, .62, h*.61, .55, 0x325576);
    if (Math.abs(x)>5.5) {
      seaFans(x, h*.58, z, .62, .53+h*.24, .53, hues[i%5]);
      caps(x-.36, h*.45, z*.92, .55, .48, .56, hues[(i+2)%5]);
    }
  }
  const edgeRock = batch(ring, pebble, 48),
    edgeCoral = batch(ring, horn, 12),
    edgePlate = batch(ring, plate, 12);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12,
      x = 10.37 * Math.cos(a),
      z = 4.62 * Math.sin(a);
    for (let j = 0; j < 4; j++) edgeRock(x + 0.57 * Math.cos(j * 1.7), 0, z + 0.52 * Math.sin(j * 1.7), 0.42, 0.29, 0.4, stones[j]);
    edgeCoral(x, 0.08, z, 0.46, 0.45 + 0.22 * random(), 0.46, hues[i % 5]);
    edgePlate(x + 0.55 * Math.sin(a), 0.08, z - 0.55 * Math.cos(a), 0.55, 0.47, 0.55, hues[(i + 2) % 5]);
  }
  // In the close-up, extend the seabed past the rim of the exhibit.
  const sandBed = new T.CircleGeometry(30, 96);
  const floor = new T.Mesh(sandBed, rippleSand(tide, 0x62a2ac));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.003;
  close.add(floor);
  const horizon = batch(close, pebble, 48);
  for (let i = 0; i < 48; i++) {
    const a = (tau * i) / 48,
      r = 9 + random() * 5;
    horizon(r * Math.cos(a), -0.2, r * Math.sin(a), 1.9, 0.45 + random() * 1.16, 1.65, 0x194869);
  }
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;
    void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;
    void main(){gl_FragColor=vec4(.01,.11,.19,.69*(1.-smoothstep(.28,1.,length(v))));}`,
  });
  const shadows = new T.InstancedMesh(new T.CircleGeometry(1, 24), shade, sites.length);
  sites.forEach(([x, z], i) => {
    tr.position.set(x, 0.009, z);
    tr.rotation.set(-Math.PI / 2, 0, 0);
    tr.scale.set(1.48, 1.28, 1);
    tr.updateMatrix();
    shadows.setMatrixAt(i, tr.matrix);
  });
  close.add(shadows);
  const sun = new T.DirectionalLight(0xfff4dd, 2.25);
  sun.position.set(-4, 9, 4);
  close.add(sun);
  const shoal = new T.Group();
  shoal.scale.setScalar(0.36);
  const animate = schoolingFish(shoal);
  west.add(shoal);
  const fill = new T.PointLight(0xffedd0, 17, 5);
  fill.position.set(0, 3.6, 1.5);
  west.add(fill);
  return (time: number) => {
    if (!west.visible) return;
    fill.visible = !close.visible;
    west.scale.y = close.visible ? 0.7 : 1.13;
    const a = time * 0.41;
    shoal.position.set(1.21 * Math.sin(a), (close.visible ? 1.92 : 2.85) + 0.09 * Math.sin(a * 2), 0.65 + 0.31 * Math.cos(a));
    shoal.rotation.y = Math.atan2(-1.21 * Math.cos(a), 0.31 * Math.sin(a));
    animate(time);
  };
}

// 礁石位于鱼群航线外，南侧为露台留出视野。
export function diningReef(root: T.Group, tide: Tide) {
  const bed = new T.Mesh(new T.CircleGeometry(43, 80), rippleSand(tide, 0x559baf));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -2.7;
  root.add(bed);
  let seed = 981;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = reefMaterial(tide);
  const tr = new T.Object3D();
  function batch(geo: T.BufferGeometry, count: number) {
    const m = new T.InstancedMesh(geo, mat, count);
    root.add(m);
    m.count = 0;
    return (a: number, r: number, y: number, size: number, h: number, color: number) => {
      tr.position.set(r * Math.cos(a), y, r * Math.sin(a));
      tr.scale.set(size, h, size);
      tr.rotation.y = rand() * tau;
      tr.updateMatrix();
      m.setMatrixAt(m.count, tr.matrix);
      m.setColorAt(m.count++, new T.Color(color));
    };
  }
  const rock = batch(boulder(11), 108);
  const coral = batch(antlers(rand, false, 2), 36);
  const plates = batch(shelves(), 18);
  for (let i = 0; i < 54; i++) {
    const a = i * tau / 54, r = 24.7 + rand() * 2.4;
    const h = 2.7 + Math.sin(a * 6 + .2) ** 2 * 2.9 + rand();
    rock(a, r, -2.6, 2.9, h, [0x265575, 0x294668, 0x395d78][i % 3]);
    rock(a, r + 7, -3, 4.6, h * 1.45, 0x153e63);
    if (i % 3 === 0) plates(a, r - 1.4, .76 * h - 2.8, 1.55, 1.64, i % 2 ? 0xff8c49 : 0xb672c8);
    else coral(a, r, h * .82 - 2.7, 1.65, 1.6 + rand() * 1.9, [0xff596f, 0xff8935, 0x47deb0, 0xe881e1][i % 4]);
  }
}
