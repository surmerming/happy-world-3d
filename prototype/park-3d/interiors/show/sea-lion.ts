import * as T from "three";

// The atlas animal is seated. Keep its planted foreflippers for the stage,
// but extend the spine from shoulders to hind flippers for the two swimmers.
export function installSeaLions(root: T.Group, source: T.Mesh) {
  const base = source.geometry;
  // Align the new ground-based mesh to -Z and the shoulder pivot used below.
  base.rotateY(-1.8);
  base.translate(0, -0.31, 0);
  const seated = base.clone();
  const p = seated.attributes.position;
  const point = new T.Vector3();
  const nose = new T.Vector3(0, -Infinity, 0);
  let noseIndex = 0;
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i);
    const neck = T.MathUtils.smoothstep(point.y, 0.05, 0.27);
    const a = neck * 0.85;
    const y = point.y - 0.13,
      z = point.z + 0.29;
    point.y = y * Math.cos(a) - z * Math.sin(a) + 0.13;
    point.z = z * Math.cos(a) + y * Math.sin(a) - 0.29;
    point.multiplyScalar(2.28);
    point.y += 0.31 * 2.28;
    if (point.y > nose.y) {
      nose.copy(point);
      noseIndex = i;
    }
    p.setXYZ(i, point.x, point.y, point.z);
  }
  seated.computeVertexNormals();
  seated.computeBoundingSphere();

  const q = base.attributes.position;
  for (let i = 0; i < q.count; i++) {
    point.fromBufferAttribute(q, i);
    const along = point.z * 0.84 - point.y * 0.54;
    const height = point.y * 0.84 + point.z * 0.54;
    const flipper = T.MathUtils.smoothstep(Math.abs(point.x), 0.19, 0.39);
    // Streamline the hindquarters without stretching the tip of the tail.
    const hind = T.MathUtils.smoothstep(along, .12, .52);
    q.setXYZ(
      i,
      point.x * 2.3,
      (height + 0.06) * 1.36 - .095 * hind,
      along * 2.12 + 0.25 * flipper,
    );
  }
  base.computeVertexNormals();
  base.computeBoundingSphere();

  preparePoses(seated, true);
  preparePoses(base, false);
  root.traverse((node) => {
    if (!(node instanceof T.Mesh) || !/^ACTOR__sealion_\d+$/.test(node.name))
      return;
    const lead = node.name.endsWith("_0");
    node.geometry.dispose();
    node.geometry = lead ? seated : base;
    node.updateMorphTargets();
    node.material = source.material;
    node.userData.animalModel = "sealion";
    if (lead) {
      node.userData.nose = nose;
      node.userData.noseIndex = noseIndex;
      node.position.set(0, 3.08, -7.32);
      node.rotation.set(0, Math.PI, 0);
      const ball = root.getObjectByName("BALL__0");
      if (ball) {
        ball.position
          .copy(nose)
          .applyQuaternion(node.quaternion)
          .add(node.position);
        ball.position.y += 0.54;
      }
    }
  });
  // Level the jagged summit directly beneath the seated animal.
  const ledge = new T.Mesh(
    new T.CylinderGeometry(1.25, 1.51, 0.55, 32),
    new T.MeshStandardMaterial({ color: 0x92a6b1, roughness: 0.94 }),
  );
  ledge.position.set(0, 3.08 - 0.275, -7.32);
  ledge.receiveShadow = true;
  root.add(ledge);
}

// Independent weights let the shoulders drive the stroke while the hindquarters
// trail it. Compute the surface normals once, then blend both on the GPU.
function preparePoses(g: T.BufferGeometry, seated: boolean) {
  const s = T.MathUtils.smoothstep;
  const pos = g.attributes.position;
  const positions = [],
    normals = [];
  const temp = new T.BufferGeometry().setIndex(g.index);
  for (let pose = 0; pose < 5; pose++) {
    const target = pos.clone();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const neck = seated ? s(y, 0.47, 1.24) : s(-z, 0.12, 0.86);
      const rear = s(z, 0.14, 0.96);
      const fin =
        s(Math.abs(x), 0.31, 0.65) *
        (1 - s(z, 0.24, 0.82)) *
        (1 - s(y, seated ? 0.09 : -0.18, seated ? 0.38 : 0.05));
      let dx = 0,
        dy = 0,
        dz = 0;
      if (pose === 0) {
        // Turn the muzzle and bend the neck from the chest.
        dx = neck * (seated ? 0.19 : 0.095);
        dz = x * neck * 0.24;
      } else if (pose === 1) {
        dy = neck * (seated ? 0.085 : 0.12);
        dz = neck * (seated ? 0.13 : 0.035);
      } else if (pose === 2) {
        dx = 0.19 * rear;
        dy = seated ? 0 : 0.14 * rear;
      } else if (pose === 3) {
        dy = fin * (seated ? 0.23 : 0.32);
        dx = -Math.sign(x) * fin * 0.065;
      } else {
        dz = fin * (seated ? -0.12 : 0.28);
        dx = Math.sign(x) * fin * 0.105;
      }
      target.setXYZ(i, x + dx, y + dy, z + dz);
    }
    temp.setAttribute("position", target);
    temp.computeVertexNormals();
    normals.push(temp.attributes.normal.clone());
    positions.push(target);
  }
  g.morphAttributes.position = positions;
  g.morphAttributes.normal = normals;
  g.computeBoundingSphere();
}

export function poseSeaLion(
  node: T.Mesh,
  phase: number,
  jump: number,
  dance: number,
) {
  const w = node.morphTargetInfluences!;
  const { sin, cos } = Math;
  if (node.userData.nose) {
    const lift = (0.5 + 0.5 * sin(phase * 2.2)) ** 3;
    w[0] = 0.76 * sin(phase) + 0.21 * sin(phase * 2.4);
    w[1] = 0.85 * cos(phase * 1.8);
    w[2] = 0.19 * sin(phase - 0.7);
    w[3] = lift * (0.32 + 0.68 * dance);
    w[4] = lift * 0.65;
  } else {
    const effort = 1 - 0.8 * jump;
    w[0] = 0.75 * sin(phase * 0.51);
    w[1] = 0.6 * sin(phase + 0.8) + 0.4 * jump;
    w[2] = 0.82 * sin(phase - 1.3) - 0.15 * jump;
    w[3] = effort * (0.72 * sin(phase) + 0.26 * dance);
    w[4] = effort * 0.92 * cos(phase);
  }
}
