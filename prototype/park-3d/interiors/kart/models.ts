import * as THREE from "three";

import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import { rescueKart, team } from "../../world/props/rescue";
export const kartColors = team;
// Local -Z is forward. Batch rigid parts by finish so the four karts stay cheap to draw.
export function createKart(color: number) {
  const car = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.34,
  });
  const matte = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
  });
  const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const black = 0x101218,
    rubber = 0x141416,
    steel = 0x636b70,
    white = 0xfff9ed;
  function part(
    geometry: THREE.BufferGeometry,
    tint: number,
    x: number,
    y: number,
    z: number,
    finish = matte,
  ) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.translate(x, y, z);
    const rgb = new THREE.Color(tint);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (!batches.has(finish)) batches.set(finish, []);
    batches.get(finish)!.push(g);
  }
  function box(
    tint: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) {
    part(
      r
        ? new RoundedBoxGeometry(w, h, d, 1, r)
        : new THREE.BoxGeometry(w, h, d),
      tint,
      x,
      y,
      z,
      tint === color || tint === white ? paint : matte,
    );
  }
  // Low chassis, nose, seat and engine cover.
  box(black, 0, 0.155, 0, 0.82, 0.105, 1.66);
  box(color, 0, 0.29, 0.33, 0.87, 0.31, 0.98, 0.042);
  box(color, 0, 0.265, -0.57, 0.51, 0.245, 0.87, 0.065);
  box(white, 0, 0.389, -0.65, 0.17, 0.012, 0.59);
  box(color, 0, 0.175, -0.955, 1.19, 0.075, 0.22, 0.018);
  box(black, 0, 0.257, 0.93, 1.18, 0.114, 0.13);
  box(black, 0, 0.505, 0.485, 0.466, 0.19, 0.49, 0.01);
  box(white, 0, 0.604, 0.48, 0.313, 0.027, 0.39);
  box(black, 0, 0.485, 0.117, 0.46, 0.415, 0.115, 0.024);
  part(
    new THREE.SphereGeometry(0.232, 18, 12).scale(0.9, 1.13, 0.85),
    0x252933,
    0,
    0.566,
    -0.108,
  );
  rescueKart(car,color);
  for (const side of [-1, 1]) {
    box(color, side * 0.332, 0.3, -0.193, 0.212, 0.232, 0.69, 0.037);
    box(white, side * 0.332, 0.418, -0.182, 0.078, 0.009, 0.535);
    box(black, side * 0.355, 0.575, 0.672, 0.058, 0.387, 0.08);
    // Wide slicks with inset silver hubs, rear pair larger than the fronts.
    for (const rear of [false, true]) {
      const radius = rear ? 0.276 : 0.218,
        width = rear ? 0.275 : 0.226;
      const x = rear ? 0.605 : 0.577,
        z = rear ? 0.59 : -0.68;
      const axle = (r: number, w: number) =>
        new THREE.CylinderGeometry(r, r, w, 32).rotateZ(Math.PI / 2);
      part(axle(0.047, x), steel, (side * x) / 2, radius, z);
      part(axle(radius, width), rubber, side * x, radius, z);
      part(
        axle(radius * 0.65, width + 0.008),
        steel,
        side * x,
        radius,
        z,
        paint,
      );
      part(axle(radius * 0.44, width + 0.018), black, side * x, radius, z);
      part(
        axle(radius * 0.18, width + 0.025),
        white,
        side * x,
        radius,
        z,
        paint,
      );
    }
    const pipe = (r: number, len: number) =>
      new THREE.CylinderGeometry(r, r, len, 12).rotateX(Math.PI / 2);
    part(pipe(0.074, 0.32), 0x495055, side * 0.243, 0.407, 0.895, paint);
    part(pipe(0.057, 0.012), 0x090d10, side * 0.243, 0.407, 1.056);
  }
  box(color, 0, 0.79, 0.685, 1.165, 0.054, 0.305, 0.008);
  for (const [finish, parts] of batches) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), finish);
    mesh.castShadow = true;
    car.add(mesh);
    parts.forEach((g) => g.dispose());
  }
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1, 32),
    new THREE.MeshBasicMaterial({
      color: 0x080d1f,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.78, 1.05, 1);
  shadow.position.y = 0.011;
  car.add(shadow);
  const jets = new THREE.Group();
  jets.position.set(0, 0.407, 1.06);
  for (const side of [-1, 1]) {
    for (const [radius, length, color, opacity] of [
      [0.147, 1.72, 0x028bff, 0.46],
      [0.106, 1.51, 0x0effff, 0.78],
      [0.068, 1.14, 0xffffff, 1],
    ]) {
      const jet = new THREE.Mesh(
        new THREE.ConeGeometry(radius, length, 12),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      jet.rotation.x = Math.PI / 2;
      jet.position.set(0.243 * side, 0, length / 2);
      jets.add(jet);
    }
  }
  car.add(jets);
  jets.visible = false;
  return { car, jets, finishes: [paint, matte] };
}

export function boostPad() {
  const pad = new THREE.Group();
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(1.32, 0.035, 2.3),
    new THREE.MeshBasicMaterial({ color: 0x009bec }),
  );
  pad.add(tile);
  for (const z of [-0.6, 0, 0.6])
    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.02, 0.18),
        new THREE.MeshBasicMaterial({ color: 0xcaffff }),
      );
      stripe.position.set(side * 0.23, 0.026, z);
      stripe.rotation.y = -side * 0.61;
      pad.add(stripe);
    }
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.036, 2.32),
      new THREE.MeshBasicMaterial({ color: 0x72ffff }),
    );
    rail.position.x = side * 0.65;
    pad.add(rail);
  }
  pad.scale.set(1.6, 1, 1.52);
  return pad;
}
