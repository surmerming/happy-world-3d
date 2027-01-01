import * as T from "three";

import { seeded } from "../realm/kit";
import { quality } from "../../core/quality";

// World XZ bounds [-144,-92] × [92,132]. Bake once, following the actual shoreline.
function lakeBed(shore: T.Vector2[]) {
  const canvas = document.createElement("canvas");
  const scale = quality === "low" ? 8 : quality === "medium" ? 12 : 20;
  canvas.width = 52 * scale;
  canvas.height = 40 * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.translate(144, -92);
  ctx.fillStyle = "#3299ba";
  ctx.fillRect(-144, 92, 52, 40);
  ctx.beginPath();
  for (const p of shore) ctx.lineTo(p.x, -p.y);
  ctx.closePath();
  ctx.lineJoin = "round";
  for (let i = 56; i > 0; i--) {
    const t = 1 - i / 56;
    ctx.lineWidth = i * 0.32;
    ctx.strokeStyle = `rgb(${50 + 135 * t} ${153 + 87 * t} ${186 + 32 * t})`;
    ctx.stroke();
  }
  // Inset clusters towards the basin, leaving open stretches between them.
  const random = seeded(770);
  for (let i = 2; i < shore.length - 1; i += 5 + Math.floor(random() * 6)) {
    const p = shore[i];
    const inset = 1.4 + random() * 2.6;
    const angle = Math.atan2(112 + p.y, -118 - p.x);
    const x = p.x + inset * Math.cos(angle),
      z = -p.y + inset * Math.sin(angle);
    for (let j = 0; j < 14; j++) {
      ctx.save();
      ctx.translate(x + (random() - 0.5) * 4, z + (random() - 0.5) * 3);
      ctx.rotate(random() * Math.PI);
      const r = 0.11 + random() ** 2 * 0.48;
      ctx.scale(r, r * (0.54 + random() * 0.36));
      for (const [dy, color] of [
        [0.26, "#387c865c"],
        [0, j % 2 ? "#669998" : "#729fa1"],
        [-0.22, j % 2 ? "#96bbb1" : "#a3c7bf"],
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(
          0,
          dy,
          1 + Math.min(dy, 0),
          0.92 + Math.min(dy, 0),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    }
    for (let j = 0; j < 4; j++) {
      ctx.save();
      ctx.translate(x + random() * 3 - 1.5, z + random() * 2 - 1);
      ctx.rotate(random() * 6);
      for (let k = 0; k < 10; k++) {
        ctx.rotate(2.4);
        const h = 0.35 + random() * 0.62;
        ctx.fillStyle = ["#287e78", "#42a686", "#77c991"][k % 3];
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-0.07, h * 0.6, 0.23, h);
        ctx.quadraticCurveTo(0.19, h * 0.54, 0, 0);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

// Phase and radii in metres. Lower tiers retain a spread across the basin.
const lanes = [
  [0, 6.8, 2.45],
  [2.7, 5.4, 1.85],
  [4.7, 6.8, 2.45],
  [0.74, 4.9, 1.5],
  [3.46, 6.8, 2.45],
  [1.55, 6.8, 2.45],
  [5.48, 5.2, 1.65],
];
export function swimKoi(koi: T.Vector4[], time: number) {
  koi.forEach((fish, i) => {
    const [phase, w, h] = lanes[i];
    const a = time * 0.16 + phase,
      c = Math.cos(a),
      s = Math.sin(a);
    const speed = Math.hypot(w * s, h * c);
    fish.set(-121 + w * c, 113.9 + h * s, (-w * s) / speed, (h * c) / speed);
  });
}

// The lake mirrors the wheel in its vertical plane, avoiding a second park render.
export function cherryLake(site: T.Group) {
  const bank = new T.CatmullRomCurve3(
    [
      [-141, 109],
      [-136, 104],
      [-132, 97],
      [-126, 94],
      [-117, 99],
      [-112, 105],
      [-102, 107],
      [-95, 113],
      [-95, 120],
      [-102, 123],
      [-108, 121],
      [-112, 125],
      [-120, 129],
      [-129, 125],
      [-133, 118],
      [-140, 115],
    ].map(([x, z]) => new T.Vector3(x, 0.15, z)),
    true,
  );
  const shore = bank.getPoints(144).map((p) => new T.Vector2(p.x, -p.z));
  const rotation = { value: 0 };
  const clock = { value: 0 };
  const koi = Array.from(
    { length: quality === "low" ? 3 : quality === "medium" ? 5 : 7 },
    () => new T.Vector4(),
  );
  function swim(time: number) {
    clock.value = time;
    swimKoi(koi, time);
  }
  const water = new T.Mesh(
    new T.ShapeGeometry(new T.Shape(shore)),
    new T.ShaderMaterial({
      defines: {
        KOI_COUNT: koi.length,
        PETAL_SIZE:
          quality === "low" ? "4.6" : quality === "medium" ? "3.6" : "3.0",
      },
      uniforms: {
        koi: { value: koi },
        time: clock,
        rotation,
        bed: { value: lakeBed(shore) },
        night: { value: 0 },
      },
      vertexShader: `
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
      fragmentShader: `
      varying vec3 world;
      uniform float time, rotation, night;
      uniform sampler2D bed;
      uniform vec4 koi[KOI_COUNT];
      float oval(vec2 q, vec2 radius){
        return 1.-smoothstep(.86,1.08,length(q/radius));
      }
      vec3 carp(vec3 base,vec2 q,float id){
        q.y+=.14*smoothstep(.0,.9,-q.x)*sin(time*5.+id*3.+q.x*3.);
        float shadow=oval(q-vec2(.09,.13),vec2(.72,.24));
        base*=1.-shadow*.23;
        float tail=oval(vec2(q.x+.71,abs(q.y)-.1+.46*(q.x+.71)),vec2(.23,.095));
        float fins=oval(vec2(q.x+.24,abs(q.y)-.22+.5*(q.x+.24)),vec2(.19,.084));
        float body=oval(q-vec2(.06,0.),vec2(.61,.21+.1*q.x));
        vec3 cream=vec3(.94,.92,.76),red=vec3(.95,.105,.025);
        float marking=sin(q.x*12.+id)+.6*cos(q.y*18.+id);
        vec3 pigment=mix(cream,red,smoothstep(.04,.21,marking));
        if(mod(id,3.)==1.)pigment=mix(red,vec3(1.,.6,.05),.6+.35*marking);
        pigment*=1.-.26*abs(q.y)*4.;
        pigment*=1.-.86*oval(vec2(q.x-.46,abs(q.y)-.123),vec2(.044,.036));
        return mix(mix(base,cream,.56*max(tail,fins)),pigment,.88*body);
      }
      float line(float d,float w){return 1.-smoothstep(w,w+max(.05,fwidth(d)),abs(d));}
      void main(){
        vec2 p=world.xz;
        float waves=sin(p.y*3.+sin(p.x*.72+time)+time*1.2)+.6*sin(p.y*6.7+p.x*.84-time);
        vec2 drift=vec2(sin(p.y*2.+time),waves);
        vec3 col=texture2D(bed,(p+vec2(144.,-92.)+.045*drift)/vec2(52.,40.)).rgb;
        col*=1.+.045*waves+.055*sin(p.x*.87+p.y*.62+waves*.35);
        if(abs(p.x+121.)<8. && abs(p.y-113.9)<3.6){
          for(int i=0;i<KOI_COUNT;i++){
            vec2 d=p+.025*drift-koi[i].xy;
            if(dot(d,d)<1.21){
              vec2 dir=koi[i].zw;
              col=carp(col,vec2(dot(d,dir),dot(d,vec2(-dir.y,dir.x))),float(i));
            }
          }
        }
        vec3 ray=world-cameraPosition;
        ray.y=-ray.y;
        vec2 normal=vec2(sin(.16),cos(.16));
        vec2 delta=p-vec2(-146.,95.);
        float denom=dot(ray.xz,normal);
        float t=-dot(delta,normal)/min(-.001,denom);
        if(denom<0. && t>0.){
          vec2 q=vec2(dot(delta+t*ray.xz,vec2(normal.y,-normal.x)),t*ray.y-26.);
          q+=waves*vec2(.28,.42);
          float r=length(q);
          float angle=atan(q.y,q.x)-rotation;
          float spokes=line(sin(angle*9.)*r/9.,.12)*step(r,20.);
          float rim=max(line(r-20.,.42),line(r-18.,.24));
          float legs=line(abs(q.x)+q.y*.36,.6)*step(q.y,0.);
          float cabin=length(vec2(sin(angle*9.)*r/9.,r-20.));
          col=mix(col,vec3(.85,.94,.82),.38*max(max(spokes,rim),legs));
          col=mix(col,vec3(.04,.23,.26),.52*(1.-smoothstep(1.2,1.8,cabin)));
        }
        col+=.19*smoothstep(1.38,1.6,waves);
        // Petals rock in place with the surface current. Keep within the cell.
        vec2 cell=p/PETAL_SIZE;
        vec2 seed=fract(sin(mat2(15.7,79.2,41.4,17.3)*floor(cell))*4375.3);
        vec2 leaf=(fract(cell)-.22-.56*seed)*PETAL_SIZE;
        leaf+=.23*vec2(sin(time*.49+seed.x*23.),cos(time*.36+seed.y*17.));
        if(dot(leaf,leaf)<.14){
          float a=seed.y*6.28+.32*sin(time*.7+seed.x*10.);
          leaf=mat2(cos(a),sin(a),-sin(a),cos(a))*leaf;
          float petal=oval(leaf,vec2(.19,.098+.19*leaf.x));
          col*=1.-.28*oval(leaf-.043,vec2(.21,.12));
          col=mix(col,mix(vec3(.99,.25,.51),vec3(1.,.74,.82),smoothstep(-.16,.16,leaf.x)),petal);
        }
        col*=mix(vec3(1.),vec3(.23,.32,.49),night);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  water.name = "Cherry lake";
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.14;
  const edging = new T.Mesh(
    new T.TubeGeometry(bank, 144, 0.22, 6, true),
    new T.MeshStandardMaterial({ color: 0xc6bb92 }),
  );
  edging.receiveShadow = true;
  site.add(water, edging);
  return { swim, rotation, night: water.material.uniforms.night };
}
