import * as T from "three";

// Distance remaining before the summit, in metres along the shared water spline.
export const liftSpeed = 4.1;
export function engagement(d: number) {
  return (
    T.MathUtils.smoothstep(d, 7, 14) * (1 - T.MathUtils.smoothstep(d, 59, 69))
  );
}

export function raftLift(root: T.Group, curve: T.CatmullRomCurve3) {
  const length = curve.getLength();
  const group = new T.Group();
  group.name = "RaftConveyor";
  root.add(group);
  const steel = 0x52878a,
    zinc = 0x88b1b2,
    amber = 0xc49454,
    rubber = 0x37666d;
  const frame = new T.Object3D();
  const origin = new T.Vector3();
  const axis = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const piece = new T.Object3D();
  const matrix = new T.Matrix4();
  const boxes: [T.Matrix4, number][] = [],
    drums: typeof boxes = [];
  function at(d: number) {
    curve.getPointAt(1 - d / length, frame.position);
    curve.getTangentAt(1 - d / length, axis).negate();
    matrix.lookAt(axis, origin, up);
    frame.quaternion.setFromRotationMatrix(matrix);
    frame.position.y += 0.64 * engagement(d) - 0.49;
    frame.updateMatrix();
  }
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    color: number,
    round = false,
  ) {
    piece.position.set(x, y, z);
    piece.rotation.z = round ? Math.PI / 2 : 0;
    if (round) piece.scale.set(h, w, h);
    else piece.scale.set(w, h, l);
    piece.updateMatrix();
    (round ? drums : boxes).push([
      matrix.multiplyMatrices(frame.matrix, piece.matrix).clone(),
      color,
    ]);
  }
  for (let i = 0; i <= 60; i++) {
    const d = 68 - i;
    at(d);
    const gap = 3.58 + 0.92 * (1 - engagement(d));
    // Leave open water between the two chains.
    if (i % 3 === 0) part(0, -0.12, 0, 3.8, 0.18, 0, zinc, true);
    for (const s of [-1, 1]) {
      part(s * gap, 0.04, 0, 0.21, 0.42, 1.38, steel);
      part(s * gap, 0.27, 0, 0.19, 0.06, 1.36, zinc);
      part(s * 1.67, -0.035, 0, 0.26, 0.26, 1.24, rubber);
      if (i % 3 === 0) {
        part(s * gap, 0.55, 0, 0.08, 0.69, 0.08, zinc);
        part(s * (gap - 0.16), 0.18, 0, 0.32, 0.37, 0, rubber, true);
      }
      part(s * gap, 0.89, 0, 0.075, 0.075, 1.38, zinc);
      if (i === 0 || i === 60) {
        part(s * gap, 0.49, 0, 1.16, 1.32, 1.95, steel);
        part(s * gap, 1.2, 0, 1.19, 0.15, 2, amber);
        part(s * (gap + 0.65), 0.48, 0, 0.29, 1.08, 0, amber, true);
        part(s * (gap + 0.83), 0.48, 0, 0.14, 0.52, 0, steel, true);
        part(s * gap, 1.48, 0, 0.33, 0.42, 0.33, 0xffdb79);
      }
    }
  }
  const material = new T.MeshStandardMaterial({
    roughness: 0.58,
    metalness: 0.24,
  });
  function batch(geometry: T.BufferGeometry, count: number) {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.userData.poiId = "river_rafting";
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  }
  for (const parts of [boxes, drums]) {
    const mesh = batch(
      parts === boxes
        ? new T.BoxGeometry()
        : new T.CylinderGeometry(0.5, 0.5, 1, 12),
      parts.length,
    );
    parts.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, new T.Color(c));
    });
  }
  // Twin chains carry regularly spaced crossbars up from the submerged drum.
  const bars = batch(new T.BoxGeometry(3.75, 0.13, 0.17), 30);
  bars.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (let i = 0; i < bars.count; i++)
    bars.setColorAt(i, new T.Color(i % 5 === 0 ? zinc : steel));
  function update(distance: number) {
    for (let i = 0; i < bars.count; i++) {
      at(68 - ((2 * i + distance) % 60));
      piece.position.set(0, 0.13, 0);
      piece.rotation.set(0, 0, 0);
      piece.scale.setScalar(1);
      piece.updateMatrix();
      bars.setMatrixAt(i, matrix.multiplyMatrices(frame.matrix, piece.matrix));
    }
    bars.instanceMatrix.needsUpdate = true;
  }
  update(0);
  bars.computeBoundingSphere();
  bars.boundingSphere!.radius += 3;
  return update;
}
