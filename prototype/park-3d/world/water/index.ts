/* 中心演艺湖水体与喷泉：水面着色器 + 喷泉粒子组合。 */
import type * as THREE from "three";
import { createFountain } from "./fountain";
import { createLakeMaterial, type LakeInfo } from "./shader";

export type { LakeInfo };

export interface WaterHandle {
  update(time: number, dt: number): void;
}

export function createLakeWater(lakeMesh: THREE.Mesh, lake: LakeInfo): WaterHandle {
  const { material, uniforms } = createLakeMaterial(lake);
  lakeMesh.material = material;
  lakeMesh.receiveShadow = false;
  lakeMesh.castShadow = false;
  lakeMesh.renderOrder = 2;

  const updatePoints = createFountain(lakeMesh, lake);

  return {
    update(time: number) {
      uniforms.uTime.value = time;
      updatePoints(time);
    },
  };
}