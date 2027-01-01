import { bout, variation } from "./behavior";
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
  // A tapered rump, flattened ear tips and a darker dorsal coat.
  function coat(profile: "body" | "ear" | "head") {
    const shape = new T.SphereGeometry(1, 42, 30);
    const pos = shape.attributes.position;
    const colors = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (profile === "body") pos.setXYZ(i, x * (1 + 0.24 * z), y * (1 + 0.15 * z) + 0.1 * z, z);
      if (profile === "ear") pos.setXYZ(i, x * (1 + 0.25 * y), y, z * 0.78 + 0.15 * y * y);
      if (profile === "head") pos.setXYZ(i, x * (1 + 0.16 * z), y + 0.14 * z, z);
      const shade = 1 - (white ? 0.11 : 0.31) * T.MathUtils.smoothstep(y, -0.26, 0.98);
      const grain = 0.96 + 0.08 * variation(x + y, z);
      colors.setXYZ(i, grain * shade, grain * shade ** 1.2, grain * shade ** 1.32);
    }
    shape.setAttribute("color", colors);
    shape.computeVertexNormals();
    return shape;
  }
  const earShape = coat("ear");
  const materials = new Map<number, T.MeshStandardMaterial>();
  function part(parent: T.Object3D, color: number, x: number, y: number, z: number, w: number, h: number, d: number, shape = geo) {
    const key = shape === geo ? color : -color;
    if (!materials.has(key))
      materials.set(key, new T.MeshStandardMaterial({ color, vertexColors: shape !== geo, roughness: color === 0x241a18 ? 0.24 : 0.9 }));
    const m = new T.Mesh(shape, materials.get(key));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const body = part(node, skin, 0, 0.265, 0.052, 0.20, 0.218, 0.345, coat("body"));
  part(node, cream, 0, 0.24, 0.374, 0.086, 0.094, 0.088);
  const head = new T.Group();
  node.add(head);
  head.position.set(0, 0.4, -0.218);
  head.name = "RabbitHead";
  part(head, skin, 0, 0, 0, 0.165, 0.151, 0.19, coat("head"));
  part(head, cream, 0, -0.035, -0.153, 0.099, 0.075, 0.07);
  const nose = part(head, 0xb76461, 0, -0.015, -0.222, 0.028, 0.016, 0.014);
  const sides = [-1, 1].map((side) => {
    const ear = new T.Group();
    head.add(ear);
    ear.position.set(side * 0.074, 0.119, 0.03);
    part(ear, skin, 0, 0.17, 0, 0.053, 0.202, 0.037, earShape);
    part(ear, 0xe39191, 0, 0.182, -0.018, 0.032, 0.167, 0.023, earShape);
    const eye = part(head, 0x241a18, side * 0.116, 0.019, -0.105, 0.029, 0.032, 0.028);
    const glint = part(head, 0xffffff, side * 0.127, 0.03, -0.128, 0.006, 0.006, 0.005);
    part(head, cream, side * 0.058, -0.061, -0.172, 0.05, 0.04, 0.042);
    const leg = part(node, skin, side * 0.155, 0.203, 0.124, 0.097, 0.17, 0.146);
    const foot = part(node, cream, side * 0.155, 0.039, 0.049, 0.075, 0.043, 0.146);
    part(node, skin, side * 0.086, 0.132, -0.134, 0.052, 0.138, 0.052);
    part(node, cream, side * 0.086, 0.034, -0.191, 0.054, 0.039, 0.093);
    const strands = [0, -0.023, -0.224, 0, -0.052, -0.222, 0, -0.052, -0.222, side * 0.023, -0.065, -0.216];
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
  return (t: number, hop: number, attention: number, rest: number) => {
    const listen = rest * bout(t % 8, 5.1, 7.93, 0.52) * (1 - attention);
    const sniff = rest * (1 - listen) + attention * (1 - rest);
    const turn = listen * (variation(white ? 1 : 2, Math.floor(t / 8)) > 0.5 ? 1 : -1);
    body.scale.y = 0.218 + 0.004 * Math.sin(t * 4.8);
    head.position.y = 0.4 + 0.045 * listen - 0.115 * sniff;
    head.position.z = -0.218 - 0.048 * sniff;
    head.rotation.set(0.16 * listen - 0.62 * sniff + 0.042 * Math.sin(t * 11) * sniff, turn * 0.49, -0.085 * turn, "YXZ");
    nose.position.y = -0.015 + (0.002 + 0.004 * sniff) * Math.sin(t * 21);
    for (const { ear, eye, glint, leg, foot, side } of sides) {
      ear.rotation.z = -side * (0.21 + 0.09 * Math.sin(t * 1.67 + side) + 0.12 * turn * side);
      ear.rotation.y = 0.5 * turn + 0.19 * side * Math.sin(t * 2 + side);
      ear.rotation.x = 0.19 + 0.57 * hop + 0.72 * sniff - 0.15 * listen + 0.2 * Math.max(0, Math.sin(t * 3 + side)) ** 8;
      const blink = Math.max(0, Math.cos(t * 1.7)) ** 110;
      eye.scale.y = 0.032 * (1 - 0.94 * blink);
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
  const seed = [...key].reduce((sum, char) => sum * 1.17 + char.charCodeAt(0), 0);
  const period = 6.8 + 1.7 * variation(seed, 2);
  return (t: number, _hop: number, attention: number) => {
    const cycle = Math.floor(t / period);
    const local = t % period;
    const biteEnd = period * (0.51 + 0.18 * variation(seed, cycle));
    const grazing = bout(local, 0, biteEnd, 0.94) * (1 - attention);
    const watch = bout(local, biteEnd - 0.3, period, 0.65) * (1 - attention);
    const turn = watch * (variation(seed + 3, cycle) - 0.5);
    const chewing = Math.max(attention, bout(local, 0.85, biteEnd + 0.92, 0.4));
    const bite = Math.sin(t * (wool ? 8.9 : 10.2) + 0.32 * Math.sin(t * 3.1));
    neck.rotation.x = -angle * grazing + 0.031 * Math.sin(t * 2.4);
    neck.rotation.y = 0.1 * Math.sin(t * 1.1) * (1 - 0.7 * grazing) + turn * 0.6;
    head.rotation.x = 0.034 * Math.sin(t * 3) + grazing * (angle - 1.02) + attention * 0.16;
    head.rotation.y = 0.105 * Math.sin(t * 1.43) + turn * 0.47;
    jaw.rotation.x = -(0.07 + 0.067 * bite) * chewing;
    jaw.position.x = 0.006 * Math.sin(t * 10 + 0.7) * chewing;
    left.rotation.z = 0.32 * Math.max(0, Math.cos(t * 2.4)) ** 18 + Math.max(0, turn);
    right.rotation.z = -0.3 * Math.max(0, Math.cos(t * 1.7 + 2)) ** 21 + Math.min(0, turn);
    head.rotation.z = (wool ? 0.066 : 0.042) * Math.sin(t * 1.38);
  };
}
