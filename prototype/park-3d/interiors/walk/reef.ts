import * as T from "three";

export function reef(glb: T.Group) {
  const clock = { value: 0 };
  coralGarden(glb, clock);
  const sand = rippleSand(clock);
  const bed = new T.Mesh(new T.CircleGeometry(28, 90), sand);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = -2.86;
  glb.add(bed);
  const rock = new T.InstancedMesh(new T.SphereGeometry(1, 12, 8), new T.MeshStandardMaterial(), 240);
  const tr = new T.Object3D();
  for (let i = 0; i < rock.count; i++) {
    const a = i * 2.4,
      r = 8 + 16 * Math.sin(i * 14) ** 2;
    const s = 0.3 + Math.sin(i * 18) ** 4;
    tr.position.set(Math.sign(Math.cos(a)) * (3 + Math.abs(r * Math.cos(a))), -2.76, r * Math.sin(a));
    tr.scale.set(s * 1.6, s * (0.4 + 0.5 * Math.cos(i) ** 2), s);
    tr.updateMatrix();
    rock.setMatrixAt(i, tr.matrix);
    rock.setColorAt(i, new T.Color([0x46748a, 0x409d98, 0x9c8199, 0x6298a8][i % 4]));
  }
  glb.add(rock);
  const light = new T.DirectionalLight(0xb3faff, 2.1);
  light.position.set(3, 10, -2);
  glb.add(light);
  return clock;
}

function coralGarden(glb: T.Group, clock: { value: number }) {
  const segments = new T.InstancedMesh(
    new T.CylinderGeometry(0.58, 1, 1, 6),
    new T.MeshStandardMaterial({ roughness: 0.72 }),
    36 * 31,
  );
  const stalk = new T.Object3D(),
    up = new T.Vector3(0, 1, 0);
  let index = 0;
  function sprout(start: T.Vector3, angle: number, heading: number, length: number, level: number, color: T.Color) {
    const dir = new T.Vector3(Math.cos(heading) * Math.sin(angle), Math.cos(angle), Math.sin(heading) * Math.sin(angle));
    const end = start.clone().addScaledVector(dir, length);
    stalk.position.copy(start).lerp(end, 0.5);
    stalk.quaternion.setFromUnitVectors(up, dir);
    const radius = 0.036 + length * 0.088;
    stalk.scale.set(radius, length + 0.065, radius);
    stalk.updateMatrix();
    segments.setMatrixAt(index, stalk.matrix);
    segments.setColorAt(index++, color.clone().multiplyScalar(1.45 - level * 0.15));
    if (level > 0)
      for (const side of [-1, 1]) sprout(end, angle * 0.64 + side * 0.64, heading + 0.22 * side, length * 0.76, level - 1, color);
  }
  for (let i = 0; i < 36; i++) {
    const angle = i * 2.4,
      r = 7 + 12 * Math.cos(i * 8) ** 2;
    sprout(
      new T.Vector3(Math.sign(Math.cos(angle)) * (3.7 + Math.abs(r * Math.cos(angle))), -2.84, r * Math.sin(angle)),
      0.15 * Math.sin(i),
      angle + 1.4,
      0.78 + 0.62 * Math.sin(i) ** 2,
      4,
      new T.Color([0xff6786, 0xffab49, 0xbe8fff, 0x43e9c6][i % 4]),
    );
  }
  segments.name = "ReefFans";
  glb.add(segments);
  lightShafts(glb, clock);
}

export function lightShafts(glb: T.Group, clock: { value: number }) {
  const stalk = new T.Object3D();
  const beams = new T.InstancedMesh(
    new T.CylinderGeometry(0.65, 3.3, 22, 20, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { tide: clock },
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;uniform float tide;void main(){
 float streak=.68+.32*sin(57.*v.x+tide*.47+v.y*2.);
 gl_FragColor=vec4(.34,.86,1.,streak*.16*smoothstep(.04,1.,v.y));}`,
    }),
    14,
  );
  for (let i = 0; i < 14; i++) {
    stalk.position.set(14 * Math.sin(i * 2.4), 8.3, 15 * Math.cos(i * 2.4));
    stalk.rotation.set(0.14, 0, 0.25);
    stalk.scale.setScalar(1);
    stalk.updateMatrix();
    beams.setMatrixAt(i, stalk.matrix);
  }
  beams.name = "ReefLight";
  glb.add(beams);
}

export function rippleSand(clock: { value: number }, color = 0x77b5b6) {
  const sand = new T.MeshStandardMaterial({ color: color });
  sand.onBeforeCompile = (shader) => {
    shader.uniforms.tide = clock;
    shader.vertexShader =
      "varying vec2 floorUV;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n floorUV=position.xy;");
    shader.fragmentShader =
      "uniform float tide;varying vec2 floorUV;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 p=floorUV*1.9;
 p+=.65*sin(p.yx*1.28+tide*.46)+.37*cos(p.xy*2.2-tide*.55);
 float line=abs(sin(p.x)+cos(p.y)+.5*sin(p.x+p.y*.6+tide*.3));
 diffuseColor.rgb*=.65+.32*cos(p.y*.24)+.82*pow(1.-min(line,1.),8.);
 `,
      );
  };
  return sand;
}
