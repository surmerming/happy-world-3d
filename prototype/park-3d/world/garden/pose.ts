/* garden 园区开关与总览机位计算。 */
import * as THREE from "three";

export const garden = new URLSearchParams(location.search).get("v") !== "1";

export function gardenSpan(aspect: number) {
  return Math.max(302, 472 / aspect);
}

export function gardenPose(aspect: number) {
  const target = new THREE.Vector3(0, 0, -8);
  const distance = gardenSpan(aspect) / (2 * Math.tan((13 * Math.PI) / 180));
  return { target, pos: target.clone().addScaledVector(new THREE.Vector3(0, 0.655, 0.756).normalize(), distance) };
}