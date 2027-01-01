import { Model, seeded } from "../realm/kit";
import { quality } from "../../core/quality";
import * as T from "three";
import type { TideShow } from "../garden/tide";

// Lower spillways in build_garden.falls(), in world XZ. The polar pool cap
// is part of the mountain mesh, so keep the foam separate from its rocks.
export function icefall(
  root: T.Group,
  time: { value: number },
  tide: TideShow,
) {
  // Follow the exposed southern edge of build_garden's elliptical pool.
  // Leave the outflow and arched bridge approach open to the west.
  const moraine = new Model();
  const random = seeded(622);
  for (let x = -51.4; x < -29; x += 0.83 + random() * 0.65) {
    const z =
      -65 + 12 * Math.sqrt(1 - ((x + 30) / 39) ** 2) + random() * 1.28 - 0.68;
    const size = 0.64 + random() ** 2 * 1.16;
    moraine.oval(
      random() < 0.5 ? 0x86959b : 0x697d89,
      x,
      0.27,
      z,
      size,
      size * 0.72,
      size * 1.16,
    );
    if (random() < 0.72)
      moraine.oval(
        0xe1f7ff,
        x,
        0.26 + size * 0.48,
        z - 0.13,
        size * 0.86,
        size * 0.33,
        size * 0.78,
      );
    if (random() < 0.62) {
      const pebble = 0.22 + random() * 0.49;
      moraine.oval(
        0xa4b5ba,
        x + random() - 0.5,
        0.1,
        z + size * 0.93,
        pebble * 1.2,
        pebble * 0.69,
        pebble,
      );
    }
  }
  frozenShore(moraine);
  const stones = moraine.finish(root, "ENV__iceLakeShore");
  stones.raycast = () => {};
  const spray = root.getObjectByName("ENV__spray");
  if (spray instanceof T.Mesh && spray.geometry.index) {
    const g = spray.geometry,
      index = g.index,
      pos = g.attributes.position;
    const keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const x = pos.getX(index.getX(i));
      if (Math.abs(x + 57) > 8)
        keep.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
    }
    g.setIndex(keep);
  }
  const vertices: number[] = [],
    uv: number[] = [];
  const pools = [
    [-57, -66],
    [-26, -61],
    [-9, -60],
  ];
  for (const [x, z] of pools) {
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      vertices.push(x + a * 7.4, 0.78, z + 3 + b * 6);
      uv.push(a * 7.4, 3 + b * 6);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const foam = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { time, night: tide.night },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 q,world;
  void main(){q=uv;world=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q,world; uniform float time,night;
  void main(){
    float bank=length((world+vec2(30.,65.))/vec2(39.,12.));
    float t=time*2.1;
    float d=length(vec2(max(abs(q.x)-2.6,0.)*1.6,q.y));
    float chop=sin(q.x*4.+sin(q.y*3.-t))+cos(d*5.-t*3.+q.x);
    float crest=sin(d*3.5-t*3.+chop*.9);
    float lace=smoothstep(.12,1.32,crest+.36*chop);
    float mass=1.-smoothstep(.5,3.8,d+.46*chop);
    float fade=(1.-smoothstep(3.,7.3,d))*smoothstep(-3.,-.4,q.y);
    float alpha=(mass*.68+lace*.67)*fade*(1.-smoothstep(.91,1.,bank));
    gl_FragColor=vec4(mix(vec3(.87,1.,1.),vec3(.32,.62,.83),night),min(alpha,.92));
  }`,
    }),
  );
  foam.name = "Icefall foam";
  foam.raycast = () => {};
  root.add(foam);

  // One batch of camera-facing quads. Low quality keeps only surface foam.
  if (quality === "low") return;
  const batch = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  batch.setIndex(quad.index);
  batch.setAttribute("position", quad.attributes.position);
  batch.setAttribute("uv", quad.attributes.uv);
  const seeds: number[] = [];
  for (const [x, z] of pools) {
    const count = quality === "high" ? 48 : 24;
    for (let i = 0; i < count; i++)
      seeds.push(x, z, (i * 0.618034) % 1, i % 4 === 0 ? 1 : 0);
  }
  batch.setAttribute(
    "seed",
    new T.InstancedBufferAttribute(new Float32Array(seeds), 4),
  );
  batch.instanceCount = seeds.length / 4;
  batch.boundingSphere = new T.Sphere(new T.Vector3(-33, 4, -63), 36);
  const sprayCloud = new T.Mesh(
    batch,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time, night: tide.night },
      vertexShader: `attribute vec4 seed;uniform float time;varying vec2 st;varying float opacity;
    void main(){
      float fog=seed.w;
      float a=seed.z*73.;
      float age=fract(seed.z+time*mix(1.12,.32,fog)*(.86+.14*sin(a)));
      vec3 p=vec3(seed.x+4.3*sin(a),1.1,seed.y+1.65);
      p.x+=cos(a*2.8)*age*1.7;
      p.y+=mix(4.*age*(1.-age)*(2.+1.65*cos(a*4.)),age*4.8,fog);
      p.z+=age*(2.4+1.45*sin(a*3.));
      vec4 eye=modelViewMatrix*vec4(p,1.);
      eye.xy+=position.xy*mix(vec2(.15,.25),vec2(5.+age*3.),fog);
      st=uv*2.-1.;
      opacity=sin(age*3.14159)*mix(.92,.38,fog);
      gl_Position=projectionMatrix*eye;
    }`,
      fragmentShader: `uniform float night;varying vec2 st;varying float opacity;
    void main(){
      float fade=max(0.,1.-dot(st,st));
      gl_FragColor=vec4(mix(vec3(.84,.98,1.),vec3(.33,.62,.92),night),opacity*fade*fade);
    }`,
    }),
  );
  sprayCloud.raycast = () => {};
  sprayCloud.name = "Icefall mist";
  sprayCloud.renderOrder = 1;
  root.add(sprayCloud);
}

// The pool cap is at 0.74 m. Break the shallow southern shelf into plates,
// keeping open water between the three spillways and the western creek.
function frozenShore(shore: Model) {
  const random = seeded(131);
  const bank = (x: number) => -65 + 12 * Math.sqrt(1 - ((x + 30) / 39) ** 2);
  // Voronoi cells along the bank. The last row cuts an uneven open-water
  // boundary but has no ice of its own.
  const sites = [
    [-49.3, 1],
    [-47, 1.4],
    [-44.4, 0.65],
    [-42, 0.85],
    [-39.9, 1.3],
    [-37, 0.8],
    [-34.6, 1],
    [-48, 2.7],
    [-45.6, 2.65],
    [-43.8, 3.6],
    [-41.1, 2.9],
    [-38.3, 2.45],
    [-36.6, 2.7],
    [-42.2, 4.3],
    [-39.4, 4.55],
    [-45.2, 4.3],
    [-49, 3.5],
    [-46.5, 5.2],
    [-43, 5.5],
    [-40, 5.5],
    [-37, 4.2],
    [-34, 2.5],
  ].map(([x, depth]) => new T.Vector3(x, 0, bank(x) - depth));
  const tops = [0xc9f5ff, 0x91def4, 0xdafaff, 0xb4eff9];
  for (const site of sites.slice(0, 16)) {
    let polygon = [
      [-50, -55.2],
      [-41, -54],
      [-33.5, -53.4],
      [-33.5, -60],
      [-50, -60],
    ].map(([x, z]) => new T.Vector3(x, 0, z));
    for (const other of sites) {
      if (other === site) continue;
      const normal = other.clone().sub(site);
      const offset = normal.dot(site.clone().lerp(other, 0.5));
      const clipped: T.Vector3[] = [];
      polygon.forEach((a, i) => {
        const b = polygon[(i + 1) % polygon.length];
        const da = a.dot(normal) - offset,
          db = b.dot(normal) - offset;
        if (da <= 0) clipped.push(a);
        if (da <= 0 !== db <= 0)
          clipped.push(a.clone().lerp(b, da / (da - db)));
      });
      polygon = clipped;
    }
    const y = 0.82 + 0.1 * random();
    const gap = 0.03 + random() * 0.06 + (site.z < -57.6 ? 0.24 : 0);
    const top = polygon.map((p) => p.lerp(site, gap).setY(y));
    const base = top.map((p) => p.clone().setY(0.69));
    const walls: T.Vector3[] = [],
      cap: T.Vector3[] = [];
    for (let k = 0; k < top.length; k++) {
      const l = (k + 1) % top.length;
      walls.push(top[k], base[k], top[l], top[l], base[k], base[l]);
      if (k > 0 && l !== 0) cap.push(top[0], top[k], top[l]);
    }
    const add = (points: T.Vector3[], color: number) => {
      const g = new T.BufferGeometry().setFromPoints(points);
      g.computeVertexNormals();
      shore.add(g, color, 0, 0, 0);
    };
    add(walls, 0x50b9d4);
    add(cap, tops[Math.floor(random() * tops.length)]);
  }
}
