import * as T from "three";

export function flightWing(side: number, h: number, color: number) {
  const shoulder = new T.Bone(),
    elbow = new T.Bone(),
    wrist = new T.Bone();
  shoulder.name = "shoulder";
  elbow.name = "elbow";
  wrist.name = "wrist";
  shoulder.position.set(side * h * 0.08, h * 0.06, 0);
  shoulder.add(elbow);
  elbow.position.x = side * h * 0.2;
  elbow.add(wrist);
  wrist.position.x = side * h * 0.16;
  // Overlapping coverts and longer primaries have independent flex at the wrist.
  for (const [i, joint] of [shoulder, elbow, wrist].entries()) {
    const length = [0.24, 0.21, 0.38][i] * h;
    const fan = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6), new T.MeshStandardMaterial({ color, roughness: 0.82 }), 7);
    const tr = new T.Object3D();
    for (let j = 0; j < 7; j++) {
      const u = j / 6,
        l = length * (1 - (i === 2 ? 0.43 : 0.13) * u * u);
      tr.rotation.y = -side * (0.06 + u * (i === 2 ? 0.63 : 0.14));
      tr.position.set(side * l * 0.42, -0.016 * h * u, h * (-0.115 + u * 0.27 + i * 0.014));
      tr.scale.set(l * 0.64, 0.029 * h, h * 0.071);
      tr.updateMatrix();
      fan.setMatrixAt(j, tr.matrix);
      fan.setColorAt(j, new T.Color().setScalar((1.23 - i * 0.2) * (1 - 0.17 * u)));
    }
    joint.add(fan);
  }
  return { shoulder, elbow, wrist, side };
}

export function branch(glb: T.Group, x: number, y: number, z: number) {
  const wood = new T.MeshStandardMaterial({ color: 0x815639 });
  const limb = new T.Mesh(new T.CylinderGeometry(0.044, 0.072, 1.64, 10), wood);
  limb.rotation.z = Math.PI / 2;
  limb.position.set(x, y - 0.052, z);
  limb.castShadow = true;
  const stem = new T.Mesh(new T.CylinderGeometry(0.084, 0.146, y, 10), wood);
  stem.position.set(x - 0.66, y / 2 - 0.07, z);
  glb.add(stem, limb);
  const leaves = new T.InstancedMesh(new T.SphereGeometry(1, 10, 6), new T.MeshStandardMaterial({ color: 0x66a438 }), 8);
  const tr = new T.Object3D();
  for (let i = 0; i < 8; i++) {
    tr.position.set(x + (i % 2 ? -0.67 : 0.69), y + 0.035 * (i % 3), z + 0.16 * Math.sin(i));
    tr.rotation.set(i, 0.5 * i, i * 0.47);
    tr.scale.set(0.19, 0.036, 0.085);
    tr.updateMatrix();
    leaves.setMatrixAt(i, tr.matrix);
  }
  glb.add(leaves);
}
