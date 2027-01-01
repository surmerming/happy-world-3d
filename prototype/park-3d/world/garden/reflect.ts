import { quality } from "../../core/quality";
/* garden 园区玻璃展馆环境反射：一次性拍下周围环境并复用 CubeMap。 */
import * as THREE from "three";

// Capture the actual surroundings once. Reuse the cube for all viewing directions.
export function reflectGallery(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const shell = scene.getObjectByName("ENV__glazing");
  if (!(shell instanceof THREE.Mesh)) return;
  const target = new THREE.WebGLCubeRenderTarget(quality === "medium" ? 64 : 128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const eye = new THREE.CubeCamera(10, 490, target);
  eye.position.set(0, 12, -46);
  const original = scene.background;
  shell.visible = false;
  scene.background = new THREE.Color(0xb8e6ff);
  try {
    eye.update(renderer, scene);
  } finally {
    scene.background = original;
    shell.visible = true;
  }
  shell.material = new THREE.MeshPhysicalMaterial({
    color: 0xe8faff,
    vertexColors: true,
    envMap: target.texture,
    envMapIntensity: 1.06,
    metalness: 0.34,
    roughness: 0.17,
    clearcoat: 0.93,
    clearcoatRoughness: 0.13,
    side: THREE.DoubleSide,
  });
  return target;
}