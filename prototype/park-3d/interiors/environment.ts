import { landscape, groundFinish, galleryGlass } from "./common/landscape";
import { quality, shadowSize } from "../core/quality";
/* 内部场景环境：天空渐变、雾效、光照与阴影配置（cinema 由影院控制器自行布光）。 */
import * as THREE from "three";
import type { InteriorConfig } from "../core/types";

function skyTexture(top: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function setupInteriorEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  glb: THREE.Group,
  cfg: InteriorConfig,
  garden = false,
  treeItems?: number[][],
): void {
  const kind = cfg.kind ?? "cinema";
  if (kind === "cinema") return;
  const theme = cfg.walk?.theme;
  const lighting =
    cfg.lighting ??
    (theme === "aquarium" || theme === "ocean" || theme === "restaurant"
      ? "ocean"
      : "day");

  // 材质：发光件提亮，展缸内壁双面可见
  glb.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const raw of mats) {
      const mat = raw as THREE.MeshStandardMaterial;
      if (!mat) continue;
      if (mat.name?.includes("ParkGlow")) {
        mat.emissive = new THREE.Color(0xffeec2);
        mat.emissiveIntensity = 0.95;
        mat.roughness = 0.4;
      }
      if (m.name.startsWith("ENV__tank")) mat.side = THREE.DoubleSide;
    }
  });

  if (lighting === "ocean") {
    if (theme !== "ocean") galleryGlass(glb, theme);
    scene.background = new THREE.Color(cfg.bg ?? "#062338");
    scene.fog = new THREE.FogExp2(0x0b3550, 0.014);
    scene.add(new THREE.HemisphereLight(0x8fd8ff, 0x0a2238, 1.3));
    const ambient = new THREE.AmbientLight(0x4f88b0, 0.55);
    scene.add(ambient);
    const top = new THREE.DirectionalLight(0xbfefff, 1.05);
    top.position.set(2, 26, 8);
    scene.add(top);
    if (theme === "restaurant") {
      scene.fog = new THREE.FogExp2(0x034163, 0.021);
      const fill = new THREE.HemisphereLight(0xffefc9, 0xd07c56, 1.12);
      scene.add(fill);
      for (const [x, z] of [
        [0, -8.6],
        [-5, 1],
        [5, 1],
        [0, 8],
      ]) {
        const glow = new THREE.PointLight(0xffba70, 37, 13, 1.75);
        glow.position.set(x, 3.3, z);
        scene.add(glow);
      }
      return;
    }
    for (const z of [11, 0, -11]) {
      const pl = new THREE.PointLight(0x6fd8ff, 80, 44, 1.5);
      pl.position.set(0, 3.1, z);
      scene.add(pl);
    }
    return;
  }

  const id = cfg.glb.split("/").pop()!.replace(".glb", "");
  groundFinish(glb);
  // day
  scene.background = skyTexture("#8fd0ff", "#eef8ff");
  scene.fog = new THREE.FogExp2(0xdcefff, 0.0105);
  if (garden) {
    renderer.toneMappingExposure = 1.05;
    // 从中心大街望向对岸，鲸鱼和雪山距街口约 200 米。
    scene.fog = theme === "gate"
      ? new THREE.Fog(0xbde1f7, 85, 470)
      : new THREE.Fog(0xe1eee9, 42, 144);
    scene.add(new THREE.HemisphereLight(0xe4f4ff, 0xffdcb6, 0.84));
    const fill = new THREE.DirectionalLight(0xcdeaff, 0.93);
    fill.position.set(0, 100, 160);
    scene.add(fill);
  } else {
    scene.add(new THREE.HemisphereLight(0xdff3ff, 0x9fbf86, 0.95));
    scene.add(new THREE.AmbientLight(0xfff3e6, 0.28));
  }
  const sun = new THREE.DirectionalLight(garden ? 0xfff0d4 : 0xfff2d8, 2.35);
  if (garden) sun.position.set(54, 74, -27.2);
  else sun.position.set(34, 52, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const cam = sun.shadow.camera;
  cam.left = -46;
  cam.right = 46;
  cam.top = 46;
  cam.bottom = -46;
  cam.near = 2;
  cam.far = 170;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = theme === "polar" ? 0.024 : 0.06;
  if (theme === "polar") {
    scene.fog = new THREE.FogExp2(0xb2ddfa, 0.026);
    scene.background = skyTexture("#439be7", "#fff4df");
    const rim = new THREE.DirectionalLight(0x94dfff, 1.55);
    rim.position.set(-8, 5, -12);
    scene.add(rim);
    sun.position.set(38, 31, 12);
    sun.color.setHex(0xffe0bd);
  }
  scene.add(sun);
  scene.add(sun.target);
  renderer.shadowMap.enabled = quality !== "low";
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  glb.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow =
      !m.name.startsWith("WATER__") &&
      !m.name.startsWith("ENV__coaster_ground");
    m.receiveShadow = true;
  });
  if (theme === "savanna") {
    scene.background = skyTexture("#66b8de", "#fff0c9");
    scene.fog = new THREE.FogExp2(0xffe4b3, .019);
    sun.color.setHex(0xffe0ad);
  } else if (!garden) landscape(glb, id, treeItems);
}
