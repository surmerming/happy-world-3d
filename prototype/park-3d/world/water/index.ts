/* 中心演艺湖水体与喷泉：水面着色器 + 喷泉粒子组合。 */
import type * as THREE from "three";
import { plantLilies } from "./lilies";
import { createFountain } from "./fountain";
import { createLakeMaterial, type LakeInfo } from "./shader";

export type { LakeInfo };

export interface WaterHandle {
  readonly lake: LakeInfo;
  readonly ducks: THREE.Vector4[];
  lighting(mode: string, raining: boolean, probe?: THREE.CubeTexture): void;
  update(time: number, dt: number, tide?: number): void;
}

export function createLakeWater(
  lakeMesh: THREE.Mesh,
  lake: LakeInfo,
): WaterHandle {
  const { material, uniforms } = createLakeMaterial(lake);
  lakeMesh.material = material;
  lakeMesh.receiveShadow = false;
  lakeMesh.castShadow = false;
  lakeMesh.renderOrder = 2;

  if (material.defines.GARDEN && lakeMesh.parent)
    plantLilies(lakeMesh.parent, uniforms.uTime);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const updatePoints = createFountain(lakeMesh, lake);

  return {
    lake,
    ducks: uniforms.uDucks.value,
    lighting(mode, raining, probe) {
      uniforms.uRain.value = +raining;
      const night = mode === "night";
      uniforms.uWarm.value = mode === "sunset" ? 1 : mode === "dawn" ? -1 : 0;
      uniforms.uNight.value = +night;
      uniforms.uProbe.value = probe ?? null;
      uniforms.uReflect.value = probe ? (night ? 0.16 : 0.36) : 0;
    },
    update(time: number, _dt: number, tide = -1) {
      uniforms.uTime.value =
        reduced.matches && material.defines.GARDEN ? 0 : time;
      uniforms.uTide.value = tide;
      uniforms.uPressure.value = updatePoints(time, tide, reduced.matches);
    },
  };
}
