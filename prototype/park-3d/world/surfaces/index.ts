/* 花园建筑与地形表面：按法线生成 UV，并贴上岩层/砖石凹凸贴图与材质参数。 */
import * as THREE from "three";
import { createSurfaceTextures } from "./textures";

export function gardenSurfaces() {
  const { strata, masonry } = createSurfaceTextures();
  return (mesh: THREE.Mesh, mat: THREE.MeshStandardMaterial) => {
    const stone = /crags|ledge|polar_world|river_rafting/.test(mesh.name);
    const { position: p, normal } = mesh.geometry.attributes;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      // Keep strata continuous around bends. Walls have hard normals along corners.
      const top = Math.abs(normal.getY(i)) > 0.7;
      uv[2 * i] = stone ? (x + 0.74 * z) / 15 : (top || Math.abs(normal.getZ(i)) > 0.7 ? x : z) / 14;
      uv[2 * i + 1] = stone ? (y + 0.21 * z - 0.08 * x) / 15 : (top ? z : y) / 14;
    }
    mesh.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    mat.map = mat.bumpMap = stone ? strata : masonry;
    mat.bumpScale = stone ? 0.29 : 0.072;
    mat.roughness = stone ? 0.94 : 0.84;
    mat.color.multiplyScalar(stone ? 1.18 : 1.23);
  };
}