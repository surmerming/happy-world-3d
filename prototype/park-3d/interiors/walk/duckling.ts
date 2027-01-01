import * as T from "three";
import { mergePieces, type Piece } from "../../world/props/builder";
import { bout } from "./behavior";

// Integrate the periodic slowdown so a bird can dabble without sliding
// backwards or jumping ahead when the observation clock is scrubbed.
const interval = 11;
const dabble = 7.35;
export function duckPace(time: number, phase: number) {
  const omega = 2 * Math.PI / interval;
  const angle = omega * (time + phase - dabble);
  return {
    pace: time - 0.79 * Math.sin(angle) / omega + 0.09 * Math.sin(1.1 * time),
    paceRate: 1 - 0.79 * Math.cos(angle) + 0.099 * Math.cos(1.1 * time),
  };
}

// Keep the body buoyant while the neck reaches down to dabble.
export function duckling(node: T.Object3D, index: number) {
  node.traverse((n) => {
    if (n instanceof T.Mesh) n.geometry.setDrawRange(0, 0);
  });
  const down = ["#f4c458", "#ffdf8e", "#e4ad45"][index % 3];
  const geo = new T.SphereGeometry(1, 16, 12);
  const body: Piece[] = [
    { geo, color: down, pos: [0, 0.21, 0], scale: [0.177, 0.146, 0.298] },
    { geo, color: "#ffe6ad", pos: [0, 0.187, -0.135], scale: [0.155, 0.149, 0.176] },
    { geo, color: down, pos: [0, 0.254, 0.236], scale: [0.094, 0.062, 0.136], rot: [-0.47, 0, 0] },
  ];
  const head: Piece[] = [
    { geo, color: down, pos: [0, 0.127, -0.067], scale: [0.139, 0.139, 0.15] },
    { geo, color: "#ffe6ad", pos: [0, 0.081, -0.094], scale: [0.127, 0.087, 0.124] },
    { geo, color: "#c66a32", pos: [0, 0.064, -0.24], scale: [0.066, 0.018, 0.092] },
    { geo, color: "#ed9140", pos: [0, 0.081, -0.236], scale: [0.068, 0.027, 0.101] },
  ];
  for (const side of [-1, 1]) {
    body.push({
      geo,
      color: "#db983e",
      pos: [side * 0.142, 0.24, 0.048],
      scale: [0.047, 0.086, 0.192],
      rot: [-0.14, -side * 0.19, 0],
    });
    head.push(
      { geo, color: "#301e19", pos: [side * 0.108, 0.144, -0.157], scale: [0.022, 0.025, 0.022] },
      { geo, color: "#fffbea", pos: [side * 0.119, 0.154, -0.173], scale: [0.006, 0.006, 0.006] },
      { geo, color: "#774329", pos: [side * 0.029, 0.104, -0.244], scale: [0.006, 0.003, 0.012] },
    );
  }
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 });
  const trunk = new T.Mesh(mergePieces(body), material);
  const neck = new T.Mesh(mergePieces(head), material);
  neck.position.set(0, 0.287, -0.16);
  trunk.castShadow = neck.castShadow = true;
  node.add(trunk, neck);
  const wake = new T.Mesh(
    new T.RingGeometry(0.956, 1, 48),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.46, depthWrite: false }),
  );
  wake.rotation.x = -Math.PI / 2;
  const ripple = new T.Mesh(wake.geometry, wake.material.clone());
  ripple.name = "BILL_RIPPLE__" + index;
  ripple.rotation.x = -Math.PI / 2;
  node.parent!.add(wake, ripple);
  return (time: number, speed: number, attention: number) => {
    const dip = Math.max(attention, bout(time % interval, dabble - 1, dabble + 1, 0.52));
    neck.rotation.set(-dip * 0.82 + 0.052 * Math.sin(4 * time), (1 - dip) * 0.43 * Math.sin(time * 1.8), 0, "YXZ");
    // Project the lower bill through both joints, including feeding tilt.
    const tip = ripple.position.set(0, 0.064, -0.317)
      .applyQuaternion(neck.quaternion).add(neck.position)
      .applyQuaternion(node.quaternion).add(node.position);
    const contact = 1 - T.MathUtils.smoothstep(tip.y, 0.122, 0.145);
    const pulse = (time * 1.7) % 1;
    ripple.visible = contact > 0;
    ripple.position.y = 0.146;
    ripple.scale.setScalar(0.068 + pulse * 0.17);
    ripple.material.opacity = contact * (1 - pulse) * 0.79;
    const age = time % 1;
    wake.position.copy(node.position);
    wake.position.y = 0.144;
    const trail = 0.12 + age * speed * 0.35;
    wake.position.x += Math.sin(node.rotation.y) * trail;
    wake.position.z += Math.cos(node.rotation.y) * trail;
    wake.rotation.set(-Math.PI / 2, node.rotation.y, 0, "YXZ");
    wake.scale.set(0.17 + age * 0.2, 0.29 + age * 0.22, 1);
    wake.material.opacity = 0.55 * (1 - age) * T.MathUtils.smoothstep(speed, 0.04, 0.63);
  };
}
