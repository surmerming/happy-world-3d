import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import { shallowReef } from "./coral";
import { lightShafts } from "./reef";

// The glass and swimmers use the same local coordinates as the exported model.
// Scale around the lowest point so the tank stays clear of the coral base.
export const globeScale = 1.3;
const localRadius = 4.3;
export const globeRadius = localRadius * globeScale;
export const globeHeight = 0.8 + globeRadius;

// Keep the guide on the dry ring, including the narrow passage by the reef.
export const oceanRoute = [
  { id: "earth", x: 0, z: 10 },
  { id: "coral", x: -7, z: 7 },
  { id: "manta", x: -9, z: -1 },
  { id: "shark", x: 0, z: -9 },
  { id: "jelly", x: 9, z: 1 },
];

export function oceanTank(glb: T.Group, globe: T.Object3D) {
  const tide = { value: 0 };
  // The original opaque continents and luminous hoops cover the swimmers.
  for (const child of globe.children) child.visible = false;
  const glass = new T.Mesh(
    new T.SphereGeometry(localRadius, 64, 40),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 n,eye,p;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal; eye=-v.xyz; p=normal;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader: `varying vec3 n,eye,p;
      void main(){
        float rim=pow(1.-max(0.,dot(normalize(n),normalize(eye))),2.);
        float meridian=abs(sin(6.*atan(p.x,p.z)));
        float grid=1.-smoothstep(.0,.025,min(meridian,abs(sin(6.283*p.y))));
        float gleam=pow(max(0.,dot(normalize(n),normalize(vec3(-.5,.65,.55)))),48.);
        gl_FragColor=vec4(mix(vec3(.02,.53,.82),vec3(.8,1.,1.),rim+gleam),.13+.82*rim+.48*gleam+.2*grid);
      }`,
    }),
  );
  glass.renderOrder = 2;
  globe.add(glass);

  // Underwater backdrop for tracking shots, independent of the hall doors.
  const blue = new T.Mesh(
    new T.SphereGeometry(12, 48, 32),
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
  // Stop bright ceiling hoops from shining through the back of the tank.
  globe.add(new T.Mesh(glass.geometry, blue.material));
  blue.position.set(0, globeHeight, 0.5);
  blue.name = "OceanDepth";
  blue.visible = false;
  glb.add(blue);
  lightShafts(glb, tide);
  const shoal = shallowReef(glb, tide, blue);
  return { tide, shoal };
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

// A scalloped bell with radial canals and a separate skirt of flexible filaments.
function jellyfish(node: T.Object3D) {
  const tint = new T.Color([0xff69b8, 0xb086ff, 0x57deff, 0xff99a8, 0x967dff][Number(node.name.slice(-1))]);
  for (const child of node.children) child.visible = false;
  const bell = new T.SphereGeometry(0.42, 64, 20, 0, 2 * Math.PI, 0, 1.87);
  const p = bell.getAttribute("position");
  const colors = [];
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      v = 1 - bell.attributes.uv.getY(i);
    p.setY(i, 0.23 + 0.84 * p.getY(i) + 0.021 * Math.sin(16 * a) * v ** 6);
    const glow = 0.29 * Math.abs(Math.cos(8 * a)) ** 12 + 0.62 * v ** 15 + 0.34 * (1 - v) ** 3;
    colors.push(...tint.clone().lerp(new T.Color(0xfffaff), glow).toArray());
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
      opacity: 0.8,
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
          0.22 - t * (0.79 + 0.23 * Math.cos(5 * a)),
          Math.sin(a) * r,
        ),
      );
    }
    strands.push(new T.TubeGeometry(new T.CatmullRomCurve3(path), 16, inner ? 0.024 : 0.006, 5, false));
  }
  const core = new T.SphereGeometry(0.245, 24, 14);
  core.scale(1, 0.66, 1).translate(0, 0.26, 0);
  strands.push(core);
  node.add(
    new T.Mesh(
      mergeGeometries(strands),
      new T.MeshPhongMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.7, transparent: true, opacity: 0.85 }),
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
