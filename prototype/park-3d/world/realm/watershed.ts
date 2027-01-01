import { freeboard } from "./landing";
import { reservoirs, reaches, pool } from "./river";
import * as T from "three";
import { Model, v, ivory, rose, mint, sin, cos, seeded, pathData } from "./kit";
import { sculpt } from "./crossing";

// The existing meltwater outlet joins the lake through the rafting basin.
// Continue from the two low bends, through the marsh and under the railway.
export function watershed(root: T.Group) {
  const hydro = reservoirs();
  root.parent!.userData.hydro = hydro.state;
  const surfaces: T.Mesh[] = [];
  const clocks = reaches.map(() => ({ value: 0 }));
  const banks = new Model(),
    petals = new Model(),
    paths = pathData(root).flat(),
    rand = seeded(118);
  const lanes = reaches.flatMap((c) =>
    c.getSpacedPoints(Math.ceil(c.getLength())),
  );
  const samples: { x: number; z: number; r: number }[] = [];

  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      night: { value: 0 },
      time: clocks[0],
      deep: { value: new T.Color() },
    },
    vertexShader: `
 varying vec2 flow; varying float outlet; varying vec2 berth;
 void main(){berth=position.xz-vec2(-197.38,45.);outlet=1.-smoothstep(-208.,-203.,position.x);flow=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float night; uniform vec3 deep;uniform float time;varying vec2 flow; varying float outlet; varying vec2 berth;
 void main(){
 float side=abs(flow.x),s=flow.y-time*1.36;
 float wave=sin(6.*s+sin(14.*flow.x+s*1.2))+sin(7.2*s+flow.x*13.);
 vec3 rgb=mix(deep,vec3(.12,.68,.62),side)+.025*wave;
 rgb+=smoothstep(1.68,2.,wave)*.12+.11*smoothstep(.72,.98,side);
 float foam=smoothstep(.86,.99,side+.045*wave);
 rgb=mix(rgb,vec3(.84,.97,1.),foam*(.38+.26*sin(s*5.)));
 float spray=smoothstep(.12,.97,outlet+.094*wave);
 rgb=mix(rgb,vec3(.82,.96,1.),spray*(.9+.05*wave));
 if(abs(berth.x)<5.5){
   vec2 edge=abs(vec2(berth.x,abs(berth.y)-3.))-vec2(3.56,.77);
   float d=length(max(edge,0.));
   rgb*=.56+.44*smoothstep(0.,1.18,d);
   float wash=abs(d-.17-.055*wave);
   rgb=mix(rgb,vec3(.8,.97,1.),(1.-smoothstep(.02,.12,wash))*(.37+.14*wave));
 }
 rgb*=mix(vec3(1.),vec3(.09,.19,.36),night);
 if(night>0. && abs(berth.x)<4.){
   float dx=min(abs(abs(berth.x-1.88)-.98),abs(berth.x+.62));
   vec2 ray=vec2(dx*3.,abs(berth.y)-6.5);
   rgb+=vec3(.88,.46,.14)*night*(.42+.17*wave)*max(0.,1.-length(ray)*.61);
 }
 gl_FragColor=vec4(rgb,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`,
  });
  for (const [j, curve] of reaches.entries()) {
    const pts = curve.getSpacedPoints(Math.ceil(curve.getLength() * 2));
    const verts: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (const [i, p] of pts.entries()) {
      const t = curve.getTangentAt(i / (pts.length - 1)),
        r =
          3.55 +
          3.2 * T.MathUtils.smoothstep(-p.x, 175, 198) +
          0.22 * sin(i * 0.26) +
          (j === 1 ? 1.15 * Math.exp(-(((p.x + 122) / 6) ** 2)) : 0);
      samples.push({ x: p.x, z: p.z, r });
      if (p.x < -202) p.y -= 7.7 * ((p.x + 202) / 6) ** 2;
      for (const s of [-1, 1]) {
        const x = p.x + t.z * r * s,
          z = p.z - t.x * r * s;
        verts.push(x, p.y + (2 - j) * 0.009, z);
        uv.push(s, i * 0.5);
        if (
          i % 3 === 0 &&
          !lanes.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 10) &&
          x > -191 &&
          p.y > pool - 0.1 &&
          !paths.some(([a, b]) => Math.hypot(x - a, z + b) < 3)
        ) {
          banks.oval(
            i % 2 ? 0x879682 : 0xb2afa0,
            x,
            pool + 0.08,
            z,
            0.92,
            0.43 + rand() * 0.27,
            0.85,
          );
          if (j === 1)
            for (let k = 0; k < 4; k++)
              petals.oval(
                k ? rose : ivory,
                x + rand(),
                pool + 0.07,
                z + rand(),
                0.14,
                0.045,
                0.09,
              );
          if (i % 2) {
            for (let k = -1; k <= 1; k++) {
              const h = 0.8 + rand() * 1.25;
              banks.drum(
                k ? 0x44976a : mint,
                x + k * 0.24,
                pool + h * 0.5,
                z,
                0.025,
                0.11,
                h,
                5,
              );
              banks.oval(
                j === 1 ? rose : 0xffc64a,
                x + k * 0.24,
                pool + h,
                z,
                0.13,
                0.26,
                0.13,
                1,
              );
            }
          }
        }
      }
      if (i) {
        const a = 2 * i;
        idx.push(a - 2, a - 1, a, a, a - 1, a + 1);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const mat = j === 0 ? material : material.clone();
    mat.uniforms.time = clocks[j];
    mat.uniforms.deep.value.setHex([0x086b70, 0x35abae, 0x146795][j]);
    const water = new T.Mesh(g, mat);
    water.name = "Estuary " + j;
    surfaces.push(water);
    root.add(water);
  }
  sculpt(root, "ENV__terrain", (p) => {
    if (p.x > -102 || p.z < 10 || p.z > 71) return 0;
    let d = Infinity;
    for (const q of samples)
      d = Math.min(d, ((q.x - p.x) ** 2 + (q.z - p.z) ** 2) / (q.r * q.r));
    return (
      Math.min(0, pool - 1.5 - p.y) * (1 - T.MathUtils.smoothstep(d, 0.85, 5.4))
    );
  });
  banks.finish(root, "ENV__deltaBanks");
  const blossoms = petals.finish(root, "Drifting blossom");
  let lights: T.Object3D | undefined;
  let dock: T.Object3D | undefined,
    last = 0;
  return (t: number, still: boolean) => {
    const dt = Math.max(0, t - last);
    last = t;
    hydro.step(dt, !!root.parent!.userData.rain);
    // Keep water levels and the floating dock live during rain.
    if (still) clocks.forEach((clock) => (clock.value = 0));
    else
      clocks.forEach(
        (clock, i) =>
          (clock.value += (dt * hydro.state.flow[i]) / (i === 2 ? 4 : 2)),
      );
    const level = hydro.state.level;
    const mode = root.parent!.userData.lightMode;
    const night = mode === "night" ? 1 : mode === "sunset" ? 0.32 : 0;
    surfaces.forEach((s) => {
      s.position.y = level;
      (s.material as T.ShaderMaterial).uniforms.night.value = night;
    });
    lights ??= root.parent!.getObjectByName("Quay lights");
    if (lights) lights.visible = night > 0;
    dock ??= root.parent!.getObjectByName("Bay landing");
    if (dock && dock.position.y !== pool + freeboard + level) {
      dock.position.y = pool + freeboard + level;
      dock.userData.align(dock.position.y);
    }
    blossoms.position.y = level;
    if (still) t = 0;
    blossoms.position.x = -0.58 * sin(t * 0.66);
    blossoms.position.z = 0.31 * cos(t * 0.83);
  };
}
