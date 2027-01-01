import * as T from "three";
import { buildTreeGeometries } from "../../world/props";
import { quality } from "../../core/quality";

// Locations are in the imported scene's Y-up, metre-based coordinate system.
type Placement = [number, number, number, number, number, number, number, string];
function scatter(group: T.Group, geo: T.BufferGeometry, items: Placement[], shadow = false) {
  if (!items.length) {
    geo.dispose();
    return;
  }
  const m = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: !!geo.getAttribute("color"), roughness: 0.94 }),
    items.length,
  );
  const transform = new T.Object3D();
  items.forEach(([x, y, z, w, h, d, angle, tint], i) => {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.y = angle;
    transform.updateMatrix();
    m.setMatrixAt(i, transform.matrix);
    m.setColorAt(i, new T.Color(tint));
  });
  m.receiveShadow = true;
  m.castShadow = shadow;
  group.add(m);
}

const margins: Record<string, number> = {
  carousel: 31,
  polar_teacups: 29,
  coaster: 48,
  river_rafting: 60,
  drop_tower: 49,
  kids_driving_school: 39,
  center_lake: 52,
  cheer_playland: 20,
  splash_pad: 20,
  fossil_dig: 21,
  family_service: 22,
  gate: 27,
  forest: 25,
  bird_paradise: 27,
  petting_zoo: 27,
};
export function landscape(root: T.Group, id: string, treeItems?: number[][]) {
  // Polar ice and the submerged floor are built by iceLandscape and deepenPools.
  if (id === "polar_world") return;
  const radius = margins[id] ?? 36;
  const cold = /polar|beluga/.test(id);
  const wild = /forest|coaster|rafting|bird/.test(id);
  const low = quality === "low";
  let seed = 10497 + id.length;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const park = new T.Group();
  root.add(park);
  const outfield = new T.Mesh(
    new T.CircleGeometry(260, 96),
    new T.MeshStandardMaterial({ color: cold ? 0xd4ebf5 : wild ? 0x679953 : 0x8eb563 }),
  );
  outfield.rotation.x = -Math.PI / 2;
  outfield.position.y = id === "river_rafting" ? -3.2 : -0.38;
  outfield.receiveShadow = true;
  park.add(outfield);

  const hills: Placement[] = [],
    rocks: Placement[] = [],
    forest: Placement[][] = [[], [], [], []];
  for (let i = 0; i < 54; i++) {
    const a = 2.4 * i,
      d = radius + 47 + rnd() * 85;
    const h = (0.45 + rnd()) * (d - radius) * 0.26;
    hills.push([
      d * Math.cos(a),
      -4,
      d * Math.sin(a),
      16 + rnd() * 21,
      h,
      17 + rnd() * 12,
      a,
      cold ? "#cbe6f5" : d > radius + 90 ? "#638b99" : "#528679",
    ]);
  }
  scatter(park, new T.SphereGeometry(1, 20, 12), hills);
  const n = Math.ceil(radius * (low ? 2.4 : 4.8));
  for (let i = 0; i < n; i++) {
    const angle = i * 2.39996,
      d = radius + Math.pow(rnd(), 1.7) * 23;
    const size = 0.46 + rnd() * 0.6;
    const x = d * Math.sin(angle),
      z = d * Math.cos(angle);
    const k = cold ? 1 : rnd() < 0.16 ? 2 : wild && rnd() < 0.44 ? 1 : 0;

    forest[k].push([
      x,
      -0.45,
      z,
      size,
      size * (0.86 + 0.32 * rnd()),
      size,
      angle,
      cold ? "#b3dfea" : i % 3 ? "#ffffef" : "#c4e9d8",
    ]);
    const r = 1.4 + rnd() * 2.8;
    const inner = radius - 1 + rnd() * 3;
    const px = inner * Math.cos(angle),
      pz = inner * Math.sin(angle);
    if (cold || i % 4 === 0)
      rocks.push([px, -0.54, pz, r, r * (cold ? 0.94 : 0.6), r * 0.83, angle, cold ? "#e9f9ff" : "#879088"]);
    else forest[3].push([px, -0.38, pz, r * 0.63, r * 0.47, r * 0.56, angle, i % 3 ? "#fff2a5" : "#aedcba"]);
  }
  if (treeItems) {
    forest.forEach((list, kind) => {
      for (const [x, y, z, width, height, , angle] of list) {
        treeItems.push([kind, x, y + 0.1, z, (width + height) / 2, angle]);
      }
    });
  } else {
    const trees = buildTreeGeometries(true);
    forest.forEach((list, i) => scatter(park, trees[i], list, !low && i === 3));
  }
  scatter(park, new T.IcosahedronGeometry(1, 1), rocks, true);
}

// Project paving and turf in world space so large merged meshes have a consistent texel scale.
export function groundFinish(root: T.Group) {
  const materials = new Map<T.Material, T.MeshStandardMaterial>();
  root.traverse((o) => {
    if (o.name.startsWith("ENV__fossil_")) return;
    if (!(o instanceof T.Mesh) || !/^ENV__.*(ground|plaza|theater|floor|station|scenery|barn|arch|hall|deco)/.test(o.name))
      return;
    if (!(o.material instanceof T.MeshStandardMaterial) || !o.material.vertexColors || o.material.name.includes("Glow")) return;
    const src = o.material;
    if (!materials.has(src)) {
      const mat = src.clone();
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 worldPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\nworldPoint=(modelMatrix*vec4(position,1.)).xyz;",
          );
        shader.fragmentShader =
          `varying vec3 worldPoint;
          float grain(vec2 p){vec3 a=fract(p.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
          float mottling(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
            return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);}
          ` +
          shader.fragmentShader.replace(
            "#include <color_fragment>",
            `#include <color_fragment>
          vec2 uvGround=worldPoint.xz;
          float detail=1.-smoothstep(.025,.14,length(fwidth(uvGround)));
          float grass=smoothstep(.018,.11,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));
          float fleck=mottling(uvGround*.46)*.27+.15*mottling(uvGround*2.7)+detail*.19*(grain(floor(uvGround*23.))-.5);
          vec2 p=uvGround*vec2(.72,1.32);
          p.x+=.5*mod(floor(p.y),2.);
          vec2 dist=min(fract(p),1.-fract(p));
          vec2 seam=1.-smoothstep(vec2(.003),vec2(.018)+fwidth(p),dist);
          float tile=1.-.22*max(seam.x,seam.y)*detail+.081*(grain(floor(p))-.5);
          float horizontal=1.-smoothstep(.25,.5,worldPoint.y);
          diffuseColor.rgb*=mix(.99, mix(tile, .69+fleck,grass),horizontal);
          diffuseColor.rgb*=.82+.18*smoothstep(.0,1.5,worldPoint.y);
          `,
          );
      };
      materials.set(src, mat);
    }
    o.material = materials.get(src)!;
  });
}

// Fresnel highlights preserve the animals' silhouettes at the centre of curved glass.
export function galleryGlass(root: T.Group, theme?: string) {
  const globe = root.getObjectByName("ENV__globe");
  if (!globe && theme !== "aquarium" && theme !== "restaurant") return;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec3 eye; varying vec3 norm;
    void main(){vec4 v=modelViewMatrix*vec4(position,1.);
    eye=-v.xyz;norm=normalMatrix*normal;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec3 eye; varying vec3 norm;
    void main(){vec3 n=normalize(norm),e=normalize(eye);
    float edge=pow(1.-abs(dot(n,e)),3.);
    float streak=pow(max(0.,dot(reflect(-e,n),normalize(vec3(.4,.85,.2)))),45.);
    gl_FragColor=vec4(.31,.81,.99,.035+.46*edge+.33*streak);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`,
  });
  if (globe) {
    globe.add(new T.Mesh(new T.SphereGeometry(4.29, 64, 36), material));
  } else if (theme === "restaurant") {
    const dome = new T.Mesh(new T.SphereGeometry(1, 72, 28, 0, Math.PI * 2, 0, Math.PI / 2), material);
    dome.name = "ENV__restaurant_dome_glass";
    dome.position.y = 0.12;
    dome.scale.set(15.18, 10.87, 15.18);
    root.add(dome);
  } else {
    const shell = new T.Mesh(new T.CylinderGeometry(1, 1, 32.8, 52, 1, true, Math.PI * 1.5, Math.PI), material);
    shell.rotation.x = -Math.PI / 2;
    shell.scale.set(1.74, 1, 3.25);
    shell.position.y = 0.08;
    root.add(shell);
  }
}
