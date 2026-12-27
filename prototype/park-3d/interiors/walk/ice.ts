import * as T from "three";
import { softDotTexture } from "../common";

export function iceLandscape(glb: T.Group) {
  // Share geometry and materials across the skyline, keeping the trail clear.

  const sphere = new T.SphereGeometry(1, 28, 14);
  const layer = (g: T.BufferGeometry, color: number, items: number[][]) => {
    const mesh = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color }), items.length);
    const transform = new T.Object3D();
    items.forEach(([x, y, z, w, h, d], i) => {
      transform.position.set(x, y, z);
      transform.scale.set(w, h, d);
      transform.rotation.y = i * 0.47;
      transform.updateMatrix();
      mesh.setMatrixAt(i, transform.matrix);
    });
    mesh.receiveShadow = true;
    glb.add(mesh);
  };
  const banks: number[][] = [];
  for (let i = 0; i < 42; i++) {
    const a = i * 2.4,
      r = 35 + 4 * Math.cos(i * 4),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (Math.hypot(x * 0.76 + 15.5, z * 0.76 + 15) < 6.5) continue;
    banks.push([x * 0.76, -0.4, z * 0.76, 5, 1 + 2 * Math.sin(i) ** 2, 5]);
  }

  layer(sphere, 0xe2f5ff, banks);
  const dot = softDotTexture();
  const mat = new T.MeshBasicMaterial({ map: dot, color: 0x244f76, transparent: true, opacity: 0.47, depthWrite: false });
  const plane = new T.PlaneGeometry(1, 1);
  plane.rotateX(-Math.PI / 2);
  const animals: T.Object3D[] = [];
  glb.traverse((n) => {
    if (/^ANIMAL__(penguin|seal|bear)_\d+$/.test(n.name)) animals.push(n);
  });
  for (const n of animals) {
    const shade = new T.Mesh(plane, mat);
    const size = n.name.includes("penguin") ? 0.72 : n.name.includes("seal") ? 1.45 : n.name.endsWith("1") ? 1 : 2.25;
    shade.scale.set(size, 1, size * 1.45);
    shade.position.y = 0.024;
    n.add(shade);
  }
  // Narrow strips along the boundary of each pool catch the light.
  for (const [x, z, w, d] of [
    [8, -1, 5.66, 4.26],
    [-7.5, 0, 6.24, 4.44],
  ]) {
    for (let j = 0; j < 3; j++) {
      const rim = new T.Mesh(
        new T.TorusGeometry(1, 0.008 + j * 0.007, 8, 96),
        new T.MeshStandardMaterial({ color: [0xd5ffff, 0x66cce3, 0xb4e5fa][j] }),
      );
      rim.rotation.x = -Math.PI / 2;
      rim.scale.set(w + j * 0.15, d + j * 0.15, 2.9);
      rim.position.set(x, 0.119 + j * 0.048, z);
      glb.add(rim);
    }
  }
}

// The exported park has a continuous ground disc just below the water.
// Cut only the shallow floor inside each pool, retaining the raised islands.
export function deepenPools(glb: T.Group) {
  for (const name of ["ground", "penguin_pool", "beluga_pool"]) {
    glb.getObjectByName("ENV__polar_" + name)?.traverse((mesh) => {
      if (!(mesh instanceof T.Mesh)) return;
      const cut = (source: T.Material) => {
        const mat = source.clone();
        mat.onBeforeCompile = (shader) => {
          shader.vertexShader =
            "varying vec3 poolCoord;\n" +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n poolCoord=(modelMatrix*vec4(position,1.)).xyz;",
            );
          shader.fragmentShader =
            "varying vec3 poolCoord;\n" +
            shader.fragmentShader.replace(
              "#include <clipping_planes_fragment>",
              `#include <clipping_planes_fragment>
 if(poolCoord.y<.09 && (length((poolCoord.xz-vec2(8.,-1.))/vec2(5.65,4.25))<1. || length((poolCoord.xz-vec2(-7.5,0.))/vec2(6.23,4.43))<1.)) discard;`,
            );
        };
        return mat;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(cut) : cut(mesh.material);
      mesh.castShadow = false;
    });
  }
  const floor = new T.Mesh(new T.CircleGeometry(19, 64), new T.MeshBasicMaterial({ color: 0x097599 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1.6;
  glb.add(floor);
}

// Translucent ice seams and pockets of granular snow on the floes.
export function floeDetails(glb: T.Group) {
  const islands = [
    [-9.6, -1.9, 2, 1.4],
    [-6.4, -2.7, 1.5, 1.1],
    [-5.2, 1.9, 1.8, 1.2],
    [-11, 1.6, 1.4, 1],
    [11.8, -3.4, 1.9, 1.4],
    [5.4, 1.6, 1.3, 0.95],
  ];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d")!;
  const edge = ctx.createRadialGradient(256, 256, 60, 256, 256, 256);
  edge.addColorStop(0, "#f6fcff");
  edge.addColorStop(0.74, "#e4f4fc");
  edge.addColorStop(0.94, "#b8e6f9");
  edge.addColorStop(1, "#7bccdf");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 512, 512);
  let seed = 151;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 19; i++) {
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(i * 2.4);
    ctx.beginPath();
    ctx.moveTo(257, 0);
    for (let j = 0; j < 6; j++) ctx.lineTo(252 - (j + 1) * (7 + rnd() * 7), rnd() * 19);
    ctx.strokeStyle = "#68b1da6b";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.translate(1, 1);
    ctx.restore();
  }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 3 ? "#ffffff66" : "#78afd82b";
    ctx.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1.5);
  }
  // Impressions of alternating three-toed feet along the penguin crossing.
  const ice = new T.CanvasTexture(canvas);
  ice.colorSpace = T.SRGBColorSpace;
  const sheet = new T.InstancedMesh(new T.CircleGeometry(1, 48), new T.MeshStandardMaterial({ map: ice }), islands.length);
  const tr = new T.Object3D();
  islands.forEach(([x, z, w, d], i) => {
    tr.position.set(x, 0.263, z);
    tr.rotation.set(-Math.PI / 2, 0, 0);
    tr.scale.set(w * 0.991, d * 0.991, 1);
    tr.updateMatrix();
    sheet.setMatrixAt(i, tr.matrix);
  });
  sheet.receiveShadow = true;
  glb.add(sheet);
  const prints = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 5),
    new T.MeshBasicMaterial({ color: 0xa3c6db, transparent: true, opacity: 0.43 }),
    36,
  );
  for (let i = 0; i < 12; i++) {
    const x = -5.2 + (i - 5.5) * 0.093,
      z = 1.8 - (i - 5.5) * 0.032 + (i % 2 ? -0.087 : 0.087);
    for (let j = -1; j <= 1; j++) {
      tr.position.set(x, 0.265, z + j * 0.025);
      tr.rotation.set(0, 0.33 + j * 0.32, 0);
      tr.scale.set(0.054, 0.002, 0.015);
      tr.updateMatrix();
      prints.setMatrixAt(i * 3 + j + 1, tr.matrix);
    }
  }
  glb.add(prints);
  const crystals = new T.InstancedMesh(
    new T.CylinderGeometry(0.12, 1, 1, 6),
    new T.MeshStandardMaterial({ color: 0x8cddf7, roughness: 0.24 }),
    72,
  );
  for (let i = 0; i < 72; i++) {
    const a = Math.floor(i / 6) * 2.4,
      r = 18 + rnd() * 2,
      h = 0.45 + 2.4 * rnd() ** 2;
    tr.position.set(Math.cos(a) * r + rnd(), h * 0.4, Math.sin(a) * r + rnd());
    tr.rotation.set(0.35 * rnd(), a, 0.5 - rnd());
    tr.scale.set(0.35, h, 0.35);
    tr.updateMatrix();
    crystals.setMatrixAt(i, tr.matrix);
  }
  glb.add(crystals);
}
