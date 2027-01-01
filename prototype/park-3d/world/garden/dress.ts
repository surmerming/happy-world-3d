import { icefall } from "../water/icefall";
import {pavement} from "../realm/finishes"
import { playCourt } from "../surfaces/play-court";
import type { TideShow } from "./tide";
import { rapidsSurface, cascades, meltwater } from "../water/rapids";
/* garden 园区外观处理：地面投影 AO、草地纹理、溪流/瀑布着色器与局部材质微调。 */
import * as THREE from "three";
import { gardenSurfaces } from "../surfaces";

// Projected ground cover, soft contact shadows and a cutaway island silhouette.
export function dressGarden(root: THREE.Group, trees: number[][], tide: TideShow) {
  const time = { value: 0 };
  const surface = gardenSurfaces();
  let seed = 335;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 2048, 2048);
  ctx.translate(1024, 1024);
  ctx.scale(4, 4);
  for (const [kind, x, , z, size] of trees) {
    const r = (kind === 3 ? 2.2 : 5.8) * size;
    const shade = ctx.createRadialGradient(x, z, 0, x, z, r);
    shade.addColorStop(0, "rgba(12,14,24,.85)");
    shade.addColorStop(1, "rgba(24,22,20,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  const ao = new THREE.CanvasTexture(canvas);
  const grain = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < grain.length; i += 4) {
    const v = 174 + 81 * random();
    const x = (i / 4) % 256,
      y = Math.floor(i / 1024);
    const patch = Math.sin((x * Math.PI) / 64 + Math.sin((y * Math.PI) / 32)) * Math.cos((y * Math.PI) / 128);
    grain.set([v * (0.89 + patch * 0.1), v, v * (0.84 - patch * 0.13), 255], i);
  }
  const map = new THREE.DataTexture(grain, 256, 256);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const name = obj.name;
    if (name.startsWith("LAKE__")) return;
    if (name === "ENV__meltwater") {
      obj.material = meltwater(time, tide.night);
      obj.castShadow = false;
      return;
    }
    if (name === "ENV__rapids") {
      rapidsSurface(obj,time,false).mat.uniforms.night = tide.night;
      return;
    }
    if (name === "ENV__river_cascades") {
      obj.material=cascades(time, tide.night);
      return;
    }
    if (name === "ENV__falls") {
      obj.material = new THREE.ShaderMaterial({
        uniforms: { time, tide: tide.phase, night: tide.night },
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec3 p;
          void main(){
            p=position;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec3 p;
          uniform float time, tide, night;
          float riverHash(vec2 q){
            vec3 s=fract(q.xyx*vec3(.1031,.1030,.0973));
            s+=dot(s,s.yzx+33.33);
            return fract((s.x+s.y)*s.z);
          }
          float flowNoise(vec2 q){
            vec2 f=fract(q),i=floor(q);
            f=f*f*(3.-2.*f);
            return mix(mix(riverHash(i),riverHash(i+vec2(1.,0.)),f.x),
                       mix(riverHash(i+vec2(0.,1.)),riverHash(i+1.),f.x),f.y);
          }
          void main(){
            vec2 flow=vec2(p.x*2.3,(p.y-p.z*.38+time*8.)*.26);
            flow.x+=.65*flowNoise(flow*.43);
            float froth=.55*flowNoise(flow)+.31*flowNoise(flow*2.7)+.14*flowNoise(flow*5.);
            vec3 col=mix(vec3(.21,.55,.66),vec3(.91,.99,1.),smoothstep(.2,.77,froth));
            float impact=1.-smoothstep(.3,4.2,p.y+froth*2.);
            float ribbons=smoothstep(.61,.83,froth+.18*impact);
            col=mix(col,vec3(.85,.985,1.),.42*impact+.45*ribbons);
            float front=3.+(33.-p.y)*.087;
            float beam=(1.-smoothstep(.0,.86,abs(tide-front)))*(1.-smoothstep(5.,9.,abs(p.x+10.)));
            col=mix(col*(1.-.49*night),vec3(.02,.94,1.)+froth*.32,beam);
            gl_FragColor=vec4(col,1.);
          }`,
      });
      obj.castShadow = false;
      return;
    }
    // Cloning a live shader disconnects its uniforms from the animation loop.
    if (!(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const mat = obj.material.clone();
    obj.material = mat;
    obj.receiveShadow = true;
    if (name.startsWith("POI__")) mat.roughness = 0.62;
    if (name === "ENV__palms" || name === "ENV__river_plants") mat.side = THREE.DoubleSide;
    if (/crags|ledge|polar_world|river_rafting|market|gate|underwater_restaurant|petting_zoo|roads|center_lake/.test(name)) {
      surface(obj, mat);
      if(name.startsWith("ENV__roads"))pavement(mat)
      return;
    }
    if (name.startsWith("ENV__tide") || name === "POI__ocean_wonder") {
      tide.style(name === "POI__ocean_wonder" ? "Facade" : name.slice("ENV__tide".length), mat);
      if (name === "ENV__tideGem" || name === "ENV__tidePearl") tide.halo(obj);
      return;
    }
    if (name.startsWith("POI__cinema_5d")) {
      mat.color.setRGB(1.36, 1.32, 1.26);
      return;
    }
    if (name.startsWith("POI__") && !/polar_world|river_rafting|wetlands|gate|center_lake/.test(name)) {
      mat.color.setRGB(0.98, 0.93, 0.89);
    }
    if (name !== "ENV__terrain") return;
    const pos = obj.geometry.attributes.position;
    const uv = new Float32Array(pos.count * 2);

    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (pos.getX(i) + pos.getY(i) * 0.48) / 512 + 0.5;
      uv[i * 2 + 1] = 0.5 - (pos.getZ(i) + pos.getY(i) * 0.84) / 512;
    }
    obj.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    mat.map = map;
    map.repeat.setScalar(11);
    mat.color.multiplyScalar(1.13);
    {
      mat.aoMap = ao;
      mat.aoMapIntensity = 0.73;
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), new THREE.ShadowMaterial({ opacity: 0.19 }));
      // The terrain itself casts the silhouette on the cream page.
      obj.castShadow = true;

      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -9;
      // Composite the silhouette behind translucent coastal water.
      shadow.material.depthWrite = false;
      shadow.renderOrder = -1;
      // Do not project the paper backdrop shadow across the falling river.
      shadow.material.onBeforeCompile = (shader) => {
        shader.vertexShader = "varying vec2 page;\n" + shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\npage=(modelMatrix*vec4(position,1.)).xz;",
        );
        shader.fragmentShader = "varying vec2 page;\n" + shader.fragmentShader.replace(
          "#include <tonemapping_fragment>",
          "gl_FragColor.a*=smoothstep(10.,16.,length(page-vec2(-207.,45.)));\n#include <tonemapping_fragment>",
        );
      };
      shadow.receiveShadow = true;
      root.parent?.add(shadow);
    }
  });
  playCourt(root);
  icefall(root,time,tide);
  return time;
}
