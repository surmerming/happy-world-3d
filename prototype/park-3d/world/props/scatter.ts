/* 散布设施低模几何：路灯、长椅与景观石。 */
import * as THREE from "three";
import { mergePieces } from "./builder";

/** 散布设施：0 路灯（灯杆）/ 1 长椅 / 2 景观石 */
export function buildPropGeometries(): { solid: THREE.BufferGeometry[]; lampBulb: THREE.BufferGeometry } {
  const lamp = mergePieces([
    { geo: new THREE.CylinderGeometry(0.24, 0.32, 0.42, 8), color: "#3f445e", pos: [0, 0.21, 0] },
    { geo: new THREE.CylinderGeometry(0.085, 0.12, 4.5, 7), color: "#4a4f6a", pos: [0, 2.45, 0] },
    { geo: new THREE.BoxGeometry(0.86, 0.1, 0.1), color: "#4a4f6a", pos: [0.36, 4.66, 0] },
    { geo: new THREE.CylinderGeometry(0.3, 0.2, 0.16, 10), color: "#ffd166", pos: [0.72, 4.58, 0] },
  ]);
  const lampBulb = new THREE.SphereGeometry(0.27, 10, 8).translate(0.72, 4.4, 0);

  const bench = mergePieces([
    { geo: new THREE.BoxGeometry(2.2, 0.16, 0.72), color: "#dba464", pos: [0, 0.78, 0] },
    { geo: new THREE.BoxGeometry(2.2, 0.62, 0.15), color: "#c98d4d", pos: [0, 1.22, -0.36], rot: [-0.16, 0, 0] },
    { geo: new THREE.BoxGeometry(0.18, 0.78, 0.6), color: "#6d5b4c", pos: [-0.92, 0.39, 0] },
    { geo: new THREE.BoxGeometry(0.18, 0.78, 0.6), color: "#6d5b4c", pos: [0.92, 0.39, 0] },
  ]);

  const rock = mergePieces([
    { geo: new THREE.IcosahedronGeometry(1.0, 1), color: "#a7b3bd", pos: [0, 0.5, 0], scale: [1.2, 0.78, 1.0] },
    { geo: new THREE.IcosahedronGeometry(0.62, 1), color: "#96a4b0", pos: [0.82, 0.32, 0.3] },
  ]);
  return { solid: [lamp, bench, rock], lampBulb };
}