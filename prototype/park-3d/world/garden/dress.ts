import { rapidsSurface, cascades } from "../water/rapids";
/* garden 园区外观处理：地面投影 AO、草地纹理、溪流/瀑布着色器与局部材质微调。 */
import * as THREE from "three";
import { gardenSurfaces } from "../surfaces";

// Projected ground cover, soft contact shadows and a cutaway island silhouette.
export function dressGarden(root: THREE.Group, trees: number[][]) {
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
    if (name === "ENV__rapids") {
      rapidsSurface(obj,time,false);
      return;
    }
    if (name === "ENV__river_cascades") {
      obj.material=cascades(time);
      return;
    }
    if (name === "ENV__falls") {
      obj.material = new THREE.ShaderMaterial({
        uniforms: { time },
        side: THREE.DoubleSide,
        vertexShader: `
          varying vec3 p;
          void main(){
            p=position;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`,
        fragmentShader: `
          varying vec3 p;
          uniform float time;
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
            gl_FragColor=vec4(col,1.);
          }`,
      });
      obj.castShadow = false;
      return;
    }
    const mat = obj.material.clone() as THREE.MeshStandardMaterial;
    obj.material = mat;
    obj.receiveShadow = true;
    if (name.startsWith("POI__")) mat.roughness = 0.62;
    if (name === "ENV__palms" || name === "ENV__river_plants") mat.side = THREE.DoubleSide;
    if (/crags|ledge|polar_world|river_rafting|market|gate|underwater_restaurant|petting_zoo|roads|center_lake/.test(name)) {
      surface(obj, mat);
      return;
    }
    if (name === "ENV__whale" || name === "POI__ocean_wonder") {
      mat.roughness = 0.32;
      if (name === "ENV__whale") {
        mat.emissive.setHex(0x0d3450);
        mat.color.multiplyScalar(1.75);
      }
      mat.metalness = 0.09;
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
      mat.aoMapIntensity = 0.88;
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), new THREE.ShadowMaterial({ opacity: 0.19 }));
      // The terrain itself casts the silhouette on the cream page.
      obj.castShadow = true;

      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -9;
      shadow.receiveShadow = true;
      root.parent?.add(shadow);
    }
  });
  return time;
}
