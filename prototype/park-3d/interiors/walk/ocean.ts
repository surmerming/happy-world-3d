import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import { softDotTexture } from "../common/effects";
import { shallowReef } from "./coral";
import { lightShafts } from "./reef";

export const tankScale = 1.3;
export const tankHeight = 6;

// Shared by the guide camera and free walking. The porch opens at the south wall.
export function constrainOcean(x: number, z: number) {
  x = T.MathUtils.clamp(x, -19.5, 20.75);
  z = T.MathUtils.clamp(z, -13.9, Math.abs(x) < 4 ? 23 : 13.9);
  const dz = z - 0.5;
  if (Math.abs(x) < 12.35 && Math.abs(dz) < 6.35) {
    if (12.35 - Math.abs(x) < 6.35 - Math.abs(dz)) x = Math.sign(x || 1) * 12.35;
    else z = 0.5 + Math.sign(dz || 1) * 6.35;
  }
  return { x, z };
}

export const oceanRoute = [
  { id: "entry", x: 0, z: 18.5 },
  { id: "tank", x: -1, z: 9 },
  { id: "giant", x: -8, z: 9 },
  { id: "west", x: -14, z: 8 },
  { id: "horned-sea-star", x: -16, z: 3 },
  { id: "coral", x: -16, z: 0 },
  { id: "sea-urchin", x: -16, z: -3 },
  { id: "manta", x: -14, z: -7.5 },
  { id: "shark", x: 0, z: -9 },
  { id: "east", x: 13, z: -9 },
  { id: "moon", x: 17, z: -6.6 },
  { id: "nettle", x: 17, z: 0 },
  { id: "egg", x: 17, z: 6.6 },
  { id: "south", x: 14, z: 9 },
  { id: "front", x: 8, z: 9 },
  { id: "turn", x: 3, z: 12 },
  { id: "porch", x: 2, z: 16 },
];

export function oceanTank(glb: T.Group, tank: T.Object3D) {
  const tide = { value: 0 };
  const left = glb.getObjectByName("ENV__door_left");
  const right = glb.getObjectByName("ENV__door_right");
  const glass = new T.Mesh(
    new T.BoxGeometry(23 / tankScale, 8, 11 / tankScale),
    new T.MeshPhysicalMaterial({
      color: 0x76eaff,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      roughness: 0.18,
    }),
  );
  glass.renderOrder = 2;
  tank.add(glass);

  // Underwater backdrop for tracking shots, independent of the hall doors.
  const blue = new T.Mesh(
    new T.SphereGeometry(32, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { tide },
      vertexShader: `varying vec3 ray;
      void main(){ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float tide; varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        float h=smoothstep(-.85,.92,d.y);
        float a=(d.x*.83+d.z*.56)*11./(1.6-d.y);
        float rays=pow(.5+.25*sin(5.*a+tide*.52)+.25*cos(9.*a-tide*.37),3.);
        vec3 c=mix(vec3(.012,.06,.19),vec3(.04,.67,.82),h*h);
        gl_FragColor=vec4(c+vec3(.21,.45,.48)*rays*h,1.);
      }`,
    }),
  );
  // Stop the ceiling from shining through the back of the tank.
  tank.add(new T.Mesh(glass.geometry, blue.material));
  blue.position.set(0, tankHeight, 0.5);
  blue.name = "OceanDepth";
  blue.visible = false;
  glb.add(blue);
  lightShafts(glb, tide);
  const drift = jellyGallery(glb);
  const shoal = shallowReef(glb, tide, blue);
  let openedAt: number | undefined;
  return {
    tide,
    update(time: number) {
      openedAt ??= time;
      const slide = 4.55 * T.MathUtils.smoothstep(time - openedAt, 0, 1.1);
      if (left) left.position.x = -slide;
      if (right) right.position.x = slide;
      drift(time);
      shoal(time);
    },
  };
}

// Relative morphs leave the torso rigid. Two phase-shifted shapes send a
// travelling wave out to the fin tips instead of rocking the entire animal.
export function swimCycle(node: T.Object3D, phase: number) {
  const ray = node.name.includes("manta"),
    shark = node.name.includes("shark");
  const jelly = node.name.includes("jelly");
  if (jelly) jellyfish(node);
  if (ray && node instanceof T.Mesh) mantaWings(node);
  const parts: T.Mesh[] = [];
  node.traverse((part) => {
    if (!part.visible || !(part instanceof T.Mesh)) return;
    if (ray && part === node) {
      // Retain only the cephalic fins and tail under the new body.
      const geom = part.geometry as T.BufferGeometry;
      const pos = geom.getAttribute("position"),
        idx = geom.index;
      const keep = [];
      for (let i = 0; i < (idx?.count ?? pos.count); i += 3) {
        const face = [i, i + 1, i + 2].map((k) => (idx ? idx.getX(k) : k));
        const tail = face.every((k) => pos.getZ(k) > 0.7 && Math.abs(pos.getX(k)) < 0.08);
        const fin = face.every((k) => pos.getZ(k) < -0.7 && Math.abs(pos.getX(k)) > 0.1);
        if (tail || fin) keep.push(...face);
      }
      geom.setIndex(keep);
    }
    const geo = part.geometry as T.BufferGeometry;
    const p = geo.getAttribute("position");
    if (shark) {
      // Sweep the dorsal and caudal tips back from the body.
      const scale = node.name.endsWith("_0") ? 0.85 : 0.7;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) / scale,
          z = p.getZ(i) / scale;
        if (z > 1.1) {
          const reach = Math.max(0, Math.abs(y) - 0.13);
          p.setZ(i, scale * (z + reach * 0.91));
          if (y < -0.14) p.setY(i, scale * (y + (y + 0.14) * 0.62));
        } else if (y > 0.4) {
          const t = (y - 0.4) / 0.61;
          p.setZ(i, scale * (z * (1 - 0.72 * t) + 0.36 * t));
        }
      }
      geo.computeVertexNormals();
    }
    geo.morphTargetsRelative = true;
    geo.morphAttributes.position = [0, Math.PI / 2].map((shift) => {
      const delta = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i);
        if (jelly) {
          const t = Math.max(0, 0.1 - y);
          delta.setXYZ(i, 0.14 * t * Math.sin(shift + 4 * t + 3 * x), 0, 0.09 * t * Math.cos(shift + 4 * t + 3 * z));
        } else if (shark) {
          delta.setX(i, 0.18 * Math.max(0, z + 0.26) ** 2 * Math.sin(shift - 2 * z));
        } else {
          const span = Math.max(0, Math.abs(x) - 0.42);
          delta.setY(i, span * (ray ? 0.58 : 0.44) * Math.sin(shift - span - 0.45 * z));
        }
      }
      return delta;
    });
    part.updateMorphTargets();
    parts.push(part);
  });
  return (time: number) => {
    const a = time * (ray ? 2.1 : shark ? 4.2 : jelly ? 2.65 : 2.8) + phase;
    for (const part of parts) {
      part.morphTargetInfluences![0] = Math.cos(a);
      part.morphTargetInfluences![1] = Math.sin(a);
    }
  };
}

// Each column shares one bell and tentacle mesh across its inhabitants.
function jellyGallery(root: T.Group) {
  const visitors: Array<(time: number) => void> = [];
  const haze = softDotTexture();
  const row = new T.Group();
  row.name = "ENV__jelly_gallery";
  root.add(row);
  for (const [kind, tint] of [0x54eaff, 0xff703d, 0xcd83ff].entries()) {
    const column = new T.Group();
    column.position.set(24, 4.3, (kind - 1) * 6.6);
    row.add(column);
    const shell = new T.CylinderGeometry(2.45, 2.45, 7.28, 64);
    const color = new T.Color(tint);
    column.add(
      new T.Mesh(
        shell,
        new T.ShaderMaterial({
          side: T.BackSide,
          uniforms: { color: { value: color } },
          vertexShader: `varying vec3 p;
        void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `uniform vec3 color;varying vec3 p;
        void main(){float h=abs(p.y)/3.64;
          gl_FragColor=vec4(vec3(.007,.018,.074)+color*(.035+.36*pow(h,5.)+.08*pow(abs(p.z)/2.45,3.)),1.);}`,
        }),
      ),
    );
    const sheen = new T.Mesh(
      shell,
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec3 n,e;
        void main(){vec4 v=modelViewMatrix*vec4(position,1.);e=-v.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
        fragmentShader: `varying vec3 n,e;
        void main(){float a=1.-abs(dot(normalize(n),normalize(e)));
          gl_FragColor=vec4(.59,.9,1.,.025+.42*pow(a,3.)+.09*exp(-900.*pow(abs(n.x)-.63,2.)));}`,
      }),
    );
    sheen.renderOrder = 4;
    column.add(sheen);
    const glow = new T.SpriteMaterial({
      map: haze,
      color,
      transparent: true,
      opacity: 0.29,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
    shell.addEventListener("dispose", () => {
      glow.dispose();
      if (kind === 0) haze.dispose();
    });
    const proto = new T.Group();
    proto.name = "jelly_" + kind;
    swimCycle(proto, 0);
    for (let i = 0; i < 7; i++) {
      const animal = proto.clone();
      column.add(animal);
      const phase = i * 2.4 + kind;
      const scale = (i === 3 ? 1.52 : 0.84 + (i % 3) * 0.22) * (kind === 1 ? 0.84 : 1);
      const parts = animal.children.filter((child) => child instanceof T.Mesh);
      const halo = new T.Sprite(glow);
      halo.renderOrder = 2;
      halo.position.y = 0.32;
      animal.add(halo);
      visitors.push((time) => {
        const beat = time * (1.83 + i * 0.057) + phase;
        const pulse = Math.sin(beat);
        animal.position.set(
          0.68 * Math.sin(phase + time * 0.28),
          (i - 3) * 0.72 + 0.24 * Math.sin(time * 0.68 + phase) - 0.12 * pulse + (kind === 1 ? 0.34 : 0),
          (i === 3 ? 0 : (i % 2 ? -1 : 1) * 1.04) + 0.26 * Math.cos(phase + time * 0.37),
        );
        animal.rotation.set(0.21 * Math.sin(phase + time * 0.55), time * 0.22 + phase, (kind === 0 ? 0.58 : 0.2) + 0.17 * pulse);
        animal.scale.setScalar(scale);
        halo.scale.setScalar(1.95 + 0.17 * pulse);
        parts[0].scale.set(1 + 0.13 * pulse, 1 - 0.14 * pulse, 1 + 0.13 * pulse);
        for (const mesh of parts) {
          mesh.morphTargetInfluences![0] = Math.cos(beat);
          mesh.morphTargetInfluences![1] = pulse;
        }
      });
    }
  }
  return (time: number) => {
    for (const move of visitors) move(time);
  };
}

// A scalloped bell with radial canals and a separate skirt of flexible filaments.
function jellyfish(node: T.Object3D) {
  const kind = Number(node.name.slice(-1));
  const tint = new T.Color([0x61eaff, 0xff713e, 0xcca0ff][kind]);
  for (const child of node.children) child.visible = false;
  const bell = new T.SphereGeometry(0.42, 64, 20, 0, 2 * Math.PI, 0, 1.87);
  const p = bell.getAttribute("position");
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      v = 1 - bell.attributes.uv.getY(i);
    p.setY(i, 0.23 + [0.49, 0.97, 0.55][kind] * p.getY(i) + 0.021 * Math.sin(16 * a) * v ** 6);
    const glow = 0.29 * Math.abs(Math.cos(8 * a)) ** 12 + 0.62 * v ** 15 + 0.34 * (1 - v) ** 3;
    const c = tint.clone().lerp(new T.Color(0xfffaff), glow);
    if (kind === 1 && Math.cos(16 * a) > 0.73) c.setHex(0xc13528);
    if (kind === 2 && v < 0.31) c.setHex(0xffaf29);
    colors.push(...c.toArray());
  }
  bell.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  bell.computeVertexNormals();
  const cap = new T.Mesh(
    bell,
    new T.MeshPhongMaterial({
      vertexColors: true,
      emissive: tint,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: kind === 0 ? 0.46 : 0.74,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  cap.renderOrder = 1;
  node.add(cap);
  const strands = [];
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      inner = i % 4 === 0;
    const path = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12,
        r = (inner ? 0.11 : 0.32) + 0.038 * Math.sin(t * 10 + a * 4);
      path.push(
        new T.Vector3(
          Math.cos(a) * r + 0.04 * t * Math.sin(a + t * 6),
          0.22 - t * [0.33, 1.68, 0.49][kind] * (1 + 0.24 * Math.cos(5 * a)),
          Math.sin(a) * r,
        ),
      );
    }
    strands.push(new T.TubeGeometry(new T.CatmullRomCurve3(path), 16, inner ? 0.024 : 0.006, 5, false));
  }
  if (kind === 0) {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const petal = new T.TorusGeometry(0.083, 0.016, 6, 22);
      petal.rotateX(Math.PI / 2).translate(0.132 * Math.cos(a), 0.34, 0.132 * Math.sin(a));
      strands.push(petal);
    }
  } else if (kind === 2) {
    const yolk = new T.SphereGeometry(0.2, 24, 14).scale(1, 0.83, 1).translate(0, 0.43, 0);
    node.add(new T.Mesh(yolk, new T.MeshBasicMaterial({ color: 0xffb619 })));
    const dots = Array.from({ length: 24 }, (_, i) => {
      const a = (i * Math.PI) / 12;
      return new T.SphereGeometry(0.047, 8, 6).translate(
        0.32 * Math.cos(a),
        0.22 - 0.49 * (1 + 0.24 * Math.cos(5 * a)),
        0.32 * Math.sin(a),
      );
    });
    node.add(new T.Mesh(mergeGeometries(dots), new T.MeshBasicMaterial({ color: 0x9836ff })));
  } else {
    strands.push(new T.SphereGeometry(0.245, 24, 14).scale(1, 0.66, 1).translate(0, 0.26, 0));
  }
  node.add(
    new T.Mesh(
      mergeGeometries(strands),
      new T.MeshPhongMaterial({ color: tint, emissive: tint, emissiveIntensity: 1.35, transparent: true, opacity: 0.85 }),
    ),
  );
}

function mantaWings(node: T.Mesh) {
  // The exported wing has only three vertices along each leading edge.
  // Sample the span densely enough for a wave to travel through the fins.
  const body = new T.SphereGeometry(1, 48, 56);
  body.rotateZ(Math.PI / 2);
  const p = body.getAttribute("position"),
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.abs(p.getX(i))),
      v = p.getY(i),
      z = p.getZ(i);
    const chord = 0.95 * (1 - u) ** 0.7 + 0.045;
    p.setXYZ(i, p.getX(i) * 1.85, 0.09 + v * (0.055 + 0.18 * Math.exp(-u * 7)) + 0.06 * u, z * chord + 0.17 * u);
    const shoulder = Math.exp(-(((u - 0.39 + 0.2 * z) / 0.12) ** 2 + ((z + 0.24) / 0.42) ** 2));
    const c = new T.Color(0x194771).lerp(new T.Color(0xb6e6ed), 0.83 * shoulder + 0.16 * u);
    if (v < 0) c.setHex(0xc5edf2);
    colors.push(...c.toArray());
  }
  body.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  body.computeVertexNormals();
  node.add(new T.Mesh(body, new T.MeshStandardMaterial({ vertexColors: true, emissive: 0x10293c })));
  for (const side of [-1, 1]) {
    const eye = new T.Mesh(new T.SphereGeometry(0.052, 12, 8), new T.MeshPhongMaterial({ color: 0x041120 }));
    eye.position.set(side * 0.34, 0.17, -0.63);
    node.add(eye);
  }
}
