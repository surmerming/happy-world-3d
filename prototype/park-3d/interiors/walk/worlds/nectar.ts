import * as T from "three";
import { mergePieces, type Piece } from "../../../world/props/builder";

// Match the landing point to the pollen cushion. Batch the flower into a single mesh.
export function nectarFlower(glb: T.Group, at: T.Vector3, insect: T.Object3D) {
  const h = at.y - 0.106;
  const parts: Piece[] = [{ geo: new T.CylinderGeometry(0.012, 0.022, h, 9), color: "#518739", pos: [0, h / 2, 0] }];
  const oval = new T.SphereGeometry(1, 16, 10);
  for (let i = 0; i < 9; i++) {
    const a = (i * 2 * Math.PI) / 9;
    parts.push({
      geo: oval,
      color: i % 2 ? "#fff2ba" : "#fff9de",
      pos: [0.122 * Math.sin(a), h, 0.122 * Math.cos(a)],
      scale: [0.048, 0.022, 0.12],
      rot: [0, a, 0],
    });
  }
  for (const side of [-1, 1]) {
    parts.push({
      geo: oval,
      color: "#7fb744",
      pos: [0.125 * side, h * (0.56 + 0.13 * side), 0],
      scale: [0.18, 0.024, 0.065],
      rot: [0, 0.32, side * 0.54],
    });
  }
  parts.push({ geo: oval, color: "#ffab1d", pos: [0, h + 0.018, 0], scale: [0.109, 0.046, 0.109] });
  const plant = new T.Mesh(mergePieces(parts), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }));
  plant.position.set(at.x, 0, at.z);
  plant.receiveShadow = plant.castShadow = true;
  glb.add(plant);

  const legs: number[] = [];
  for (const side of [-1, 1]) {
    for (const z of [-0.067, 0, 0.067]) {
      const knee = [side * 0.041, -0.008, z];
      legs.push(0, 0, z * 0.72, ...knee, ...knee, side * 0.059, -0.055, z * 0.88);
    }
  }
  insect.add(
    new T.LineSegments(
      new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(legs, 3)),
      new T.LineBasicMaterial({ color: 0x302034 }),
    ),
  );
}
