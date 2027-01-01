import { gelato } from "./gelato";
import { bayCalf, calfCenter, calfHeading } from "./bay-calf";
import { treasureShip } from "./treasure-ship";
import * as T from "three";
import { Model, seeded } from "./kit";
import { quality } from "../../core/quality";

// The terrain is a radial fan around (0,-5). Follow its western rim,
// including the part where the estuary has lowered the ground.
function westRim(root: T.Group) {
  const rim = new Map<number, T.Vector3>(),
    p = new T.Vector3();
  root.getObjectByName("ENV__terrain")!.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const a = o.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
      if (p.x > -150 || Math.abs(p.z) > 120) continue;
      const key = Math.round((Math.atan2(p.z + 5, -p.x) * 448) / (2 * Math.PI));
      if (p.x < (rim.get(key)?.x ?? 0)) rim.set(key, p.clone());
    }
  });
  const edge = [...rim.values()].sort((a, b) => a.z - b.z);
  return (z: number) => {
    const i = edge.findIndex((p) => p.z >= z),
      a = edge[i - 1],
      b = edge[i];
    return T.MathUtils.lerp(a.x, b.x, (z - a.z) / (b.z - a.z));
  };
}

// Striped canvas and deck chairs are batched with the breakwater.
function parasol(model: Model, x: number, z: number, color: number) {
  const ivory = 0xfff5d8,
    wood = 0x9e5731;
  model.drum(wood, x, -5.48, z, 0.052, 0.07, 3.55, 8);
  model.oval(ivory, x, -3.63, z, 0.12);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    model.add(
      new T.ConeGeometry(1.62, 0.62, 1, 1, true, a, Math.PI / 6),
      i % 2 ? ivory : color,
      x,
      -4,
      z,
    );
    model.add(
      new T.CylinderGeometry(1.62, 1.62, 0.17, 1, 1, true, a, Math.PI / 6),
      i % 2 ? ivory : color,
      x,
      -4.39,
      z,
    );
  }
  for (const side of [-1, 1]) {
    const u = x - 0.56,
      v = z + side * 0.81;
    model.box(wood, u, -6.28, v, 1.86, 0.1, 0.73);
    model.box(ivory, u - 0.28, -6.19, v, 1.26, 0.12, 0.68);
    model.add(
      new T.BoxGeometry(0.87, 0.12, 0.68).rotateZ(0.67),
      color,
      u + 0.65,
      -5.95,
      v,
    );
    for (const offset of [-0.63, 0.63])
      model.box(wood, u + offset, -6.68, v, 0.09, 0.82, 0.64);
  }
}

// Dry crest, wet sand and a submerged skirt. Leave the outlet clear.
function beach(root: T.Group, coast: (z: number) => number) {
  const rand = seeded(841),
    rocks = new Model(),
    vertices: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const parasols = [
    [-59, 0xff6045],
    [-43, 0xffb31c],
    [-26, 0x0aaeb5],
    [-10, 0xf95666],
    [9, 0x218be2],
    [25, 0xffac19],
  ];
  for (let z = -94; z <= 84; z++) {
    const x = coast(z),
      taper =
        T.MathUtils.smoothstep(Math.abs(z - 45), 7, 16) *
        T.MathUtils.smoothstep(z, -94, -74) *
        (1 - T.MathUtils.smoothstep(z, 68, 84));
    let width =
      taper * (6 + 1.6 * Math.sin(z * 0.32) + 1.2 * Math.cos(z * 0.73));
    // Level only the dry pockets under the chairs.
    const rest = parasols.find(([center]) => Math.abs(center - z) <= 2);
    if (rest) width = Math.max(width, (x - coast(rest[0]) + 4.6) / 0.9);
    const row = vertices.length / 3;
    for (const [d, h, c] of [
      [-3, 6, 0xc8a571],
      [0.16, 5, 0xffedd0],
      [0.65, 4.3, 0xfff3d9],
      [0.9, 3.7, 0xeac68d],
      [1.2, -1, 0xb6996d],
    ]) {
      const i = vertices.length / 3;
      vertices.push(
        rest && d === 0.65
          ? coast(rest[0]) - 4.05
          : x - (d < 0 ? d : width * d),
        rest && d <= 0.65
          ? -6.82
          : -12 + taper * (h + 0.22 * Math.sin(z * 0.9)),
        z,
      );
      colors.push(...new T.Color(c).toArray());
      if (row && i > row) indices.push(i - 6, i - 5, i, i - 6, i, i - 1);
    }
    if (
      taper > 0.8 &&
      (Math.cos(z * 0.37 + Math.sin(0.83 * z)) > 0.36 || Math.abs(z - 45) < 15)
    ) {
      const size = 0.76 + rand() * 1.34;
      rocks.add(
        new T.DodecahedronGeometry(1)
          .rotateY(z)
          .scale(1.4 * size, 1.65 * size, size)
          .rotateX(rand() - 0.5),
        z % 3 ? 0x8e9599 : 0xb9afa1,
        x - rand() * 1.8,
        -5.7 + rand() * 1.4,
        z,
      );
      rocks.oval(
        0xcbbaa1,
        x - 2 - rand() * 1.4,
        -6.48,
        z,
        0.34 + rand() * 0.6,
        0.26 + rand() * 0.64,
        0.7,
      );
      rocks.oval(
        z % 2 ? 0xabaaa1 : 0x797f88,
        x - width - rand(),
        -7.55,
        z,
        size * 0.82,
        size,
        size * 0.74,
      );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  const sand = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true }),
  );
  sand.receiveShadow = true;
  sand.userData.parasols = parasols.map(([z]) => [coast(z) - 2.2, z]);
  sand.name = "West beach";
  root.add(sand);
  // Flank the falling reach outside its 6.75 m half-width.
  for (const sign of [-1, 1])
    for (let i = 0; i < 13; i++) {
      const x = -196 - i;
      const y = -7.6 - 4.3 * T.MathUtils.smoothstep(i, 6, 12);
      rocks.add(
        new T.DodecahedronGeometry(1).rotateY(i).scale(2, 3 + rand(), 1.9),
        i % 3 ? 0x828689 : 0xb6ab93,
        x,
        y,
        45 + sign * (8.8 + rand() * 0.5),
      );
    }
  for (const [z, tint] of parasols) {
    parasol(rocks, coast(z) - 2.2, z, tint);
  }
  rocks.finish(root, "West breakwater");
}

// A low gliding formation beyond the falls, separate from the high park flock.
function estuaryGulls(root: T.Group) {
  const birds = new Model();
  const count = quality === "low" ? 3 : 5;
  for (let i = 0; i < count; i++) {
    const x = [0, -3, 3, -6, 6][i],
      y = [0, 0.72, -0.3, -0.57, 0.6][i],
      z = -Math.abs(x) * 0.72;
    birds.oval(0xfff9e8, x, y, z, 0.19, 0.18, 0.52);
    birds.oval(0xfff9e8, x, y + 0.13, z + 0.39, 0.18);
    birds.oval(0xffaf39, x, y + 0.1, z + 0.59, 0.09, 0.07, 0.19);
    for (const s of [-1, 1]) {
      const lift = 0.28 + 0.12 * Math.sin(i * 4 + s);
      birds.add(
        new T.OctahedronGeometry().scale(0.61, 0.08, 0.29).rotateZ(s * lift),
        0xfaf7ea,
        x + s * 0.55,
        y + lift * 0.55,
        z,
      );
      birds.add(
        new T.OctahedronGeometry().scale(0.53, 0.06, 0.18).rotateZ(-s * 0.15),
        0x52657c,
        x + s * 1.48,
        y + lift - 0.06,
        z - 0.04,
      );
    }
  }
  const flock = birds.finish(root, "Estuary gulls");
  flock.castShadow = false;
  flock.userData.count = count;
  return (time: number) => {
    const a = time * 0.24;
    flock.position.set(
      -240 + 9 * Math.cos(a),
      -4.4 + 0.64 * Math.sin(2 * a),
      45 + 13 * Math.sin(a),
    );
    flock.rotation.set(
      0,
      Math.atan2(-9 * Math.sin(a), 13 * Math.cos(a)),
      0.13 * Math.cos(a),
      "YXZ",
    );
  };
}

export function azureBay(root: T.Group) {
  const coast = westRim(root);
  beach(root, coast);
  const lightShop = gelato(root);
  const pos: number[] = [],
    uv: number[] = [],
    idx: number[] = [];
  const step = quality === "low" ? 2 : 1;
  for (let z = -100; z <= 90; z += step) {
    const x = coast(z);
    const width = 57 + 6 * Math.sin(z * 0.11) + 3 * Math.cos(z * 0.24);
    const mouth = T.MathUtils.smoothstep(Math.abs(z - 45), 7, 16);
    const row = pos.length / 3;
    for (const d of [-16, 0, 8, 22, width]) {
      const i = pos.length / 3;
      pos.push(
        x - d,
        -11.86 + 4.6 * mouth * (1 - T.MathUtils.smoothstep(d, 0, 22)),
        z,
      );
      uv.push(d, d / width);
      if (row && i > row) idx.push(i - 6, i - 5, i, i - 6, i, i - 1);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const anchor = new T.Vector2(coast(-16) - 26, -16);
  const heading = -1.36;
  const uniforms = {
    calfCenter: { value: calfCenter },
    calfAxis: {
      value: new T.Vector2(Math.cos(calfHeading), -Math.sin(calfHeading)),
    },
    anchor: { value: anchor },
    axis: { value: new T.Vector2(Math.cos(heading), -Math.sin(heading)) },
    time: { value: 0 },
    night: { value: 0 },
  };
  const water = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
    varying vec2 shore, world;
    void main(){shore=uv;world=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
    varying vec2 shore, world;
    uniform float time,night;
    uniform vec2 anchor,axis,calfCenter,calfAxis;
    void main(){
      float z=world.y;
      float wave=sin(world.x*.75+sin(z*.42)+time)+sin(z*1.5+world.x*.36-time*.72);
      float d=shore.x+.65*wave+1.3*sin(z*.64);
      vec3 col=mix(vec3(.30,.88,.82),vec3(.012,.48,.69),smoothstep(1.,14.,d));
      col=mix(col,vec3(.006,.135,.42),smoothstep(10.,38.,d));
      col+=.012*wave+.11*smoothstep(1.78,2.,wave);
      float edge=6.+1.6*sin(z*.32)+1.2*cos(z*.73);
      float wash=shore.x-edge*.84+.38*wave;
      float foam=(1.-smoothstep(.05,.85,abs(wash-.44*sin(time*1.4+z*.6))))*smoothstep(10.,17.,abs(z-45.));
      col=mix(col,vec3(.92,1.,1.),foam*(.67+.15*wave));
      vec2 jet=(world-vec2(-208.,45.))/vec2(5.,8.);
      float impact=length(jet)+.084*wave;
      col=mix(col,vec3(.84,.97,1.),(1.-smoothstep(.65,1.22,impact))*(.78+.1*wave));
      vec2 offset=world-anchor;
      float hull=length(vec2(dot(offset,axis)/7.1,dot(offset,vec2(-axis.y,axis.x))/2.18));
      col*=.48+.52*smoothstep(.95,1.76,hull);
      float ripple=abs(hull-1.06+.043*wave);
      col=mix(col,vec3(.76,.95,1.),(1.-smoothstep(.015,.128,ripple))*(.48+.21*wave));
      vec2 delta=world-calfCenter;
      float body=length(vec2(dot(delta,calfAxis)/4.,dot(delta,vec2(-calfAxis.y,calfAxis.x))/1.65));
      col*=.64+.36*smoothstep(.92,1.58,body);
      col=mix(col,vec3(.79,.96,1.),.58*(1.-smoothstep(.01,.13,abs(body-1.06+.054*wave))));
      float alpha=(1.-smoothstep(.61,1.,shore.y))*smoothstep(-100.,-74.,z)*(1.-smoothstep(68.,90.,z));
      gl_FragColor=vec4(col*mix(vec3(1.),vec3(.09,.19,.36),night),alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  water.name = "Azure bay";
  root.add(water);
  // Echo the treasure voyage on the open side of the lighthouse reef.
  const breathe = bayCalf(root);
  const glide = estuaryGulls(root);
  const ship = treasureShip().finish(root, "Bay schooner");
  ship.scale.setScalar(0.74);
  ship.rotation.order = "YXZ";
  ship.rotation.y = heading;
  ship.position.set(anchor.x, -11.86, anchor.y);
  return (time: number, night: boolean, still: boolean) => {
    lightShop(root.parent!.userData.lightMode);
    breathe(time, still);
    glide(time);
    ship.position.y = -11.86 + 0.09 * Math.sin(time * 1.2);
    ship.rotation.z = 0.018 * Math.sin(time * 0.94);
    ship.rotation.x = 0.027 * Math.sin(time * 1.2);
    uniforms.time.value = time;
    uniforms.night.value = +night;
  };
}
