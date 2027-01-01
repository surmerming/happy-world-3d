import * as T from "three";
import { mergePieces, type Piece } from "../../world/props/builder";

// Local forward is -Z. The body and forked tail each need just one draw call per shoal.
export function schoolingFish(root: T.Object3D) {
  for (const child of root.children) child.visible = false;
  if (root instanceof T.Mesh) root.material = new T.MeshBasicMaterial({ visible: false });
  const pieces: Piece[] = [];
  function oval(color: string, pos: Piece["pos"], scale: Piece["scale"], tilt = 0) {
    pieces.push({ geo: new T.SphereGeometry(1, 14, 10), color, pos, scale, rot: [tilt, 0, 0] });
  }
  oval("#ff912a", [0, 0, 0], [0.095, 0.165, 0.315]);
  oval("#ffe7a0", [0, -0.064, -0.025], [0.084, 0.113, 0.262]);
  oval("#ff7826", [0, 0.137, 0.048], [0.024, 0.074, 0.155], 0.23);
  for (const side of [-1, 1]) {
    oval("#fff4d4", [0.073 * side, 0.025, -0.17], [0.021, 0.046, 0.045]);
    oval("#172840", [0.09 * side, 0.027, -0.178], [0.013, 0.032, 0.032]);
    oval("#ffffff", [0.101 * side, 0.039, -0.189], [0.006, 0.009, 0.009]);
    oval("#ffc44a", [0.094 * side, -0.018, 0.056], [0.019, 0.05, 0.089], 0.37);
  }
  for (const z of [-0.095, 0.11]) {
    oval("#462f40", [0, 0.012, z], [0.095, 0.158, 0.058]);
    oval("#fff5e9", [0, 0.018, z], [0.097, 0.156, 0.041]);
  }
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, emissive: 0x351402 });
  const bodies = new T.InstancedMesh(mergePieces(pieces), mat, 14);
  const tails = new T.InstancedMesh(
    mergePieces(
      [-1, 1].map((side) => ({
        geo: new T.SphereGeometry(1, 10, 6),
        color: "#ff8318",
        pos: [0, 0.044 * side, 0.08],
        scale: [0.02, 0.058, 0.125],
        rot: [-0.54 * side, 0, 0],
      })),
    ),
    mat,
    14,
  );
  root.add(bodies, tails);
  const body = new T.Object3D(),
    tail = new T.Object3D();
  body.add(tail);
  tail.position.z = 0.258;
  const bounds = new T.Sphere(new T.Vector3(), 3);
  bodies.boundingSphere = tails.boundingSphere = bounds;
  return (time: number) => {
    for (let i = 0; i < 14; i++) {
      const row = Math.floor(i / 3),
        slot = (i % 3) - 1;
      // The shoal changes direction from the front row back. At the
      // tightest point each fish tucks closer to its neighbours.
      const delayed = time - row * 0.19 - Math.abs(slot) * 0.055;
      const phase = delayed * 1.32 + 0.32 * Math.sin(delayed * 0.72);
      const turn = Math.cos(phase);
      const width = 0.57 - 0.12 * turn ** 2;
      const lateral = 0.43 * Math.sin(phase) + 0.18 * Math.sin(delayed * 0.51);
      const beat = time * (8.1 + 0.14 * i) + i * 2.4;
      body.position.set(
        width * slot + lateral,
        0.58 * Math.sin(i * 2.4) + 0.09 * Math.sin(phase),
        0.81 * (row - 2) + slot * 0.18 + 0.055 * Math.sin(phase + i),
      );
      body.rotation.set(0.07 * Math.cos(phase), -0.3 * turn + 0.052 * Math.sin(beat), 0.12 * Math.sin(phase), "YXZ");
      body.scale.setScalar(0.89 + 0.13 * Math.cos(i * 7));
      tail.rotation.y = (0.31 + 0.32 * Math.abs(turn)) * Math.sin(beat - 0.7);
      body.updateMatrixWorld(true);
      bodies.setMatrixAt(i, body.matrixWorld);
      tails.setMatrixAt(i, tail.matrixWorld);
    }
    bodies.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
  };
}

// A distant water column surrounds the dining dome, outside the animal paths.
export function waterColumn(glb: T.Group, tide = { value: 0 }) {
  const water = new T.Mesh(
    new T.SphereGeometry(46, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { tide },
      vertexShader: `varying vec3 p;
    void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float tide;varying vec3 p;
    void main(){
      float depth=smoothstep(-6.,32.,p.y);
      vec3 col=mix(vec3(.002,.034,.113),vec3(.015,.52,.61),depth);
      float x=p.x*.46+p.z*.33-p.y*.19;
      float rays=pow(.5+.5*sin(x+sin(x*1.37+tide*.19)+tide*.16),5.);
      col+=vec3(.09,.2,.18)*depth*depth*rays;
      vec2 uv=p.xz*.27+.6*sin(p.zx*.41+tide*.34);
      float caustic=abs(sin(uv.x)+cos(uv.y)+.55*sin(uv.x+uv.y+tide*.44));
      col+=vec3(.14,.29,.25)*smoothstep(15.,43.,p.y)*pow(1.-min(1.,caustic),4.);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
    }),
  );
  water.renderOrder = -2;
  glb.add(water);
  const flecks = new Float32Array(1500);
  for (let i = 0; i < 500; i++) {
    const radius = 19 + 10 * Math.cos(i * 14) ** 2;
    flecks.set([radius * Math.cos(i * 2.4), 5 + 10 * Math.sin(i * 2.1), radius * Math.sin(i * 2.4)], i * 3);
  }
  const plankton = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(flecks, 3)),
    new T.PointsMaterial({ color: 0xb3f7ff, size: 0.046, transparent: true, opacity: 0.46, depthWrite: false }),
  );
  glb.add(plankton);
  return (time: number) => {
    tide.value = time;
    plankton.rotation.y = time * 0.009;
    plankton.position.y = 0.5 * Math.sin(time * 0.32);
  };
}
