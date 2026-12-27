import * as T from "three";

// Clumps of curved blades, with pale sunlit tips and dark bases.
export function meadow(glb: T.Group, centres: number[][]) {
  const vertices: number[] = [],
    colors: number[] = [];
  for (let blade = 0; blade < 5; blade++) {
    const a = 2.4 * blade,
      h = 0.086 + 0.067 * Math.cos(blade * 8) ** 2;
    const point = (t: number, side: number) => {
      const d = 0.018 + 0.084 * t * t,
        w = 0.019 * (1 - t * t) * side;
      vertices.push(d * Math.sin(a) + w * Math.cos(a), t * h, d * Math.cos(a) - w * Math.sin(a));
      colors.push(0.31 + 0.84 * t, 0.37 + 0.73 * t, 0.22 + 0.72 * t);
    };
    for (let j = 0; j < 3; j++) {
      const t = j / 3,
        u = (j + 1) / 3;
      point(t, -1);
      point(t, 1);
      point(u, -1);
      if (j < 2) {
        point(u, -1);
        point(t, 1);
        point(u, 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const count = centres.length * 320;
  const leaves = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 1 }),
    count,
  );
  const flower = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshStandardMaterial(), Math.ceil(count / 21) * 6);
  const tr = new T.Object3D();
  let j = 0;
  for (let i = 0; i < count; i++) {
    const [cx, cz, r] = centres[Math.floor(i / 320)],
      a = i * 2.39996 + 0.232 * Math.cos(i * 17),
      d = r * Math.sqrt((i % 320) / 320);
    const x = cx + d * Math.cos(a),
      z = cz + d * Math.sin(a),
      scale = (0.83 + 0.24 * Math.sin(i * 73)) * (1 - 0.51 * (d / r) ** 4);
    tr.position.set(x, 0.002, z);
    tr.rotation.set(0, 3.7 * i, 0);
    tr.scale.setScalar(scale);
    tr.updateMatrix();
    leaves.setMatrixAt(i, tr.matrix);
    leaves.setColorAt(i, new T.Color([0x649342, 0x7daa40, 0x95c455, 0x517f3c][i % 4]));
    if (i % 21 === 0)
      for (let petal = 0; petal < 6; petal++) {
        const u = petal * 1.25664;
        const center = petal === 5;
        tr.position.set(
          x + (center ? 0 : 0.024 * Math.sin(u)),
          (center ? 0.132 : 0.124) * scale,
          z + (center ? 0 : 0.024 * Math.cos(u)),
        );
        tr.rotation.set(-0.28, u, 0, "YXZ");
        tr.scale.set(0.016, 0.009, center ? 0.016 : 0.022).multiplyScalar(scale);
        tr.updateMatrix();
        flower.setMatrixAt(j, tr.matrix);
        flower.setColorAt(j++, new T.Color(center ? 0xffac21 : i % 2 ? 0xffb297 : 0xfffae8));
      }
  }
  leaves.receiveShadow = flower.receiveShadow = true;
  glb.add(leaves, flower);
}

export function rabbit(node: T.Object3D, white: boolean) {
  node.traverse((n) => {
    if (n instanceof T.Mesh) n.geometry.setDrawRange(0, 0);
  });
  const skin = white ? 0xefebe1 : 0xbf8b60,
    cream = 0xffeed8;
  const geo = new T.SphereGeometry(1, 22, 16);
  const materials = new Map<number, T.MeshStandardMaterial>();
  function part(parent: T.Object3D, color: number, x: number, y: number, z: number, w: number, h: number, d: number) {
    if (!materials.has(color))
      materials.set(color, new T.MeshStandardMaterial({ color, roughness: color === 0x241a18 ? 0.24 : 0.9 }));
    const m = new T.Mesh(geo, materials.get(color));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  part(node, skin, 0, 0.275, 0.052, 0.214, 0.227, 0.33);
  part(node, cream, 0, 0.24, 0.374, 0.086, 0.094, 0.088);
  const head = new T.Group();
  node.add(head);
  head.position.set(0, 0.417, -0.207);
  part(head, skin, 0, 0, 0, 0.176, 0.168, 0.191);
  part(head, cream, 0, -0.035, -0.153, 0.099, 0.075, 0.07);
  const nose = part(head, 0xb76461, 0, -0.015, -0.222, 0.028, 0.016, 0.014);
  const sides = [-1, 1].map((side) => {
    const ear = new T.Group();
    head.add(ear);
    ear.position.set(side * 0.074, 0.119, 0.03);
    part(ear, skin, 0, 0.17, 0, 0.062, 0.208, 0.039);
    part(ear, 0xe39191, 0, 0.182, -0.018, 0.042, 0.17, 0.026);
    const eye = part(head, 0x241a18, side * 0.128, 0.025, -0.114, 0.035, 0.039, 0.034);
    const glint = part(head, 0xffffff, side * 0.137, 0.038, -0.144, 0.008, 0.008, 0.007);
    part(head, cream, side * 0.058, -0.061, -0.172, 0.05, 0.04, 0.042);
    const leg = part(node, skin, side * 0.155, 0.203, 0.124, 0.097, 0.17, 0.146);
    const foot = part(node, cream, side * 0.155, 0.039, 0.049, 0.075, 0.043, 0.146);
    part(node, skin, side * 0.086, 0.132, -0.134, 0.052, 0.138, 0.052);
    part(node, cream, side * 0.086, 0.034, -0.191, 0.054, 0.039, 0.093);
    const strands = [];
    for (let j = -1; j <= 1; j++)
      strands.push(side * 0.068, -0.047 + j * 0.012, -0.198, side * 0.238, -0.038 + j * 0.038, -0.225);
    head.add(
      new T.LineSegments(
        new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(strands, 3)),
        new T.LineBasicMaterial({ color: 0x644436, transparent: true, opacity: 0.67 }),
      ),
    );
    return { ear, eye, glint, leg, foot, side };
  });
  return (t: number, hop: number, fed: boolean) => {
    head.rotation.x = (fed ? -0.34 : 0.04) + Math.sin(t * (fed ? 11 : 2.2)) * (fed ? 0.08 : 0.047);
    nose.position.y = -0.015 + 0.004 * Math.sin(t * 17);
    for (const { ear, eye, glint, leg, foot, side } of sides) {
      ear.rotation.z = -side * (0.19 + 0.16 * Math.sin(t * 1.67 + side));
      ear.rotation.x = 0.16 + 0.57 * hop + 0.24 * Math.max(0, Math.sin(t * 3 + side)) ** 8;
      const blink = Math.max(0, Math.cos(t * 1.7)) ** 110;
      eye.scale.y = 0.039 * (1 - 0.94 * blink);
      glint.visible = blink < 0.4;
      foot.position.z = 0.049 + 0.189 * hop;
      foot.rotation.x = 0.56 * hop;
      leg.rotation.x = 0.5 * hop;
    }
  };
}

// Shoulder and poll have different arcs. Grazing should leave the skull rigid.
export function grazer(node: T.Object3D, kind: string) {
  const key = node.name.replace("ANIMAL__", "");
  const find = (part: string) => node.getObjectByName(part + "__" + key);
  const neck = find("NECK"),
    head = find("HEAD"),
    jaw = find("JAW"),
    left = find("LEFT"),
    right = find("RIGHT");
  if (!neck || !head || !jaw || !left || !right) return;
  const wool = kind === "sheep" || kind === "alpaca";
  const angle = kind === "goat" ? 1.79 : kind === "sheep" ? 1.66 : kind === "alpaca" ? 2.25 : 1.51;
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 coatPos;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ncoatPos=position;");
    shader.fragmentShader =
      `varying vec3 coatPos;
      float thread(vec3 p){
        vec3 h=fract(p*.1031);
        h+=dot(h,h.zyx+31.32);
        return fract((h.x+h.y)*h.z);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec3 texel=coatPos*vec3(275.,95.,221.);
      float grain=thread(floor(texel))-.5;
      float detail=1.-smoothstep(.55,2.3,length(fwidth(texel)));
      diffuseColor.rgb*=1.+grain*.31*detail;
    `,
      );
  };
  // Replace only this animal's shared material, without modifying the building palette.
  node.traverse((m) => {
    if (m instanceof T.Mesh) m.material = material;
  });
  return (t: number, _hop: number, fed: boolean) => {
    const grazing = fed ? 0 : T.MathUtils.smoothstep(Math.sin(t * 0.77), -0.14, 0.88);
    const bite = Math.sin(t * 10);
    neck.rotation.x = -angle * grazing + 0.034 * Math.sin(t * 2.4);
    neck.rotation.y = 0.13 * Math.sin(t * 1.1) * (1 - 0.7 * grazing);
    head.rotation.x = 0.037 * Math.sin(t * 3) + grazing * (angle - 1.02) + (fed ? 0.16 : 0);
    head.rotation.y = 0.14 * Math.sin(t * 1.43);
    jaw.rotation.x = -(0.07 + 0.067 * bite) * (fed || grazing > 0.55 ? 1 : 0.28);
    jaw.position.x = 0.006 * Math.sin(t * 10 + 0.7);
    left.rotation.z = 0.32 * Math.max(0, Math.cos(t * 2.4)) ** 18;
    right.rotation.z = -0.3 * Math.max(0, Math.cos(t * 1.7 + 2)) ** 21;
    head.rotation.z = (wool ? 0.066 : 0.042) * Math.sin(t * 1.38);
  };
}
