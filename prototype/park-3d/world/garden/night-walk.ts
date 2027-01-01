import * as T from "three";
import { quality } from "../../core/quality";
import { Parts } from "./parts";

// Light only the promenade edge, keeping the lake and its reflections unobstructed.
export function nightWalk(lights: T.Group, halo: T.Texture) {
  const trim = new Parts();
  const pools = new Parts();
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const z = 31 + 13 * i;
      trim.box(i % 2 ? 0xffbf62 : 0xffdc8c, 13 * s, 0.267, z, 0.18, 0.015, 10.8);
      for (const d of [-5.5, 5.5]) trim.drum(0xffedbf, 13 * s, 0.269, z + d, 0.23, 0.23, 0.02, 8);
      pools.add(new T.PlaneGeometry(8, 14).rotateX(-Math.PI / 2), 0xffb861, 12 * s, 0.28, z);
    }
  }
  const inlay = trim.mesh(new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const glow = pools.mesh(
    new T.MeshBasicMaterial({
      vertexColors: true,
      map: halo,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  inlay.castShadow = glow.castShadow = false;
  lights.add(inlay, glow);

  const count = quality === "high" ? 160 : quality === "medium" ? 88 : 48;
  const offsets = new Float32Array(count * 3);
  const groups = [
    [-117, 75],
    [-90, 88],
    [161, 13],
    [177, 10],
  ];
  for (let i = 0; i < count; i++) {
    const [x, z] = groups[i % groups.length],
      a = 2.4 * i,
      r = 1 + 5 * ((0.618 * i) % 1);
    offsets[3 * i] = x + r * Math.cos(a);
    offsets[3 * i + 1] = 1.2 + 2.6 * ((0.377 * i) % 1);
    offsets[3 * i + 2] = z + r * Math.sin(a);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(offsets, 3));
  const clock = { value: 0 },
    reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const motes = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { clock },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float clock;
      varying float power;
      void main(){
        float seed=position.x*2.3+position.z;
        vec3 p=position+.58*vec3(sin(clock*.5+seed),sin(clock*.83+seed),cos(clock*.61+seed));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(420./max(1.,-eye.z),2.,18.);
        power=(.18+.82*pow(.5+.5*cos(seed+clock*1.75),3.))*smoothstep(2.,7.,-eye.z);
      }`,
      fragmentShader: `
      varying float power;
      void main(){
        float d=length(gl_PointCoord-.5);
        float glow=1.-smoothstep(.02,.5,d);
        gl_FragColor=vec4(1.,.91,.38,power*glow*glow);
      }`,
    }),
  );
  motes.name = "OrchardFireflies";
  lights.add(motes);
  return (time: number, night: boolean) => {
    motes.visible = night;
    clock.value = reduced.matches ? 0 : time;
  };
}
