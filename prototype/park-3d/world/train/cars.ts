/* 小火车编组定位：按弧长间距沿轨道摆放车头与车厢，并模拟弯道侧倾。 */
import * as THREE from "three";
import { garden } from "../garden";

// 车头与车厢的弧长间距（米）
export const CAR_OFFSETS = garden ? [0, 6.1, 11.4, 16.7, 22] : [0, 8.9, 16.4];

export function placeTrainCars(
  curve: THREE.CatmullRomCurve3,
  length: number,
  trainT: number,
  engine: THREE.Object3D,
  carriages: THREE.Object3D[],
): void {
  const cars: THREE.Object3D[] = [engine, ...carriages];
  for (let i = 0; i < cars.length; i++) {
    const t = (((trainT - CAR_OFFSETS[i] / length) % 1) + 1) % 1;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t);
    const yaw = Math.atan2(tangent.x, tangent.z);
    const car = cars[i];
    car.position.copy(p);
    car.position.y += garden ? 0.30 : 0.34;
    car.rotation.set(0, yaw, 0);
    // 花园版轨道没有超高，保持两侧车轮都落在钢轨上
    const ahead = curve.getTangentAt((t + 3 / length) % 1);
    const turn = tangent.x * ahead.z - tangent.z * ahead.x;
    car.rotation.z = garden ? 0 : THREE.MathUtils.clamp(turn * 2.6, -0.12, 0.12);
    car.rotation.order = "YXZ";
    car.rotation.x = -Math.asin(tangent.y);
  }
}