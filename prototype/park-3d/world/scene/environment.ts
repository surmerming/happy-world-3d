import { shadowSize } from "../../core/quality";
/* 外围场景环境：天空渐变贴图、日光/半球光、远景云层与材质微调。 */
import * as THREE from "three";
import { garden } from "../garden";

export function makeSkyTexture(evening = false): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (evening) {
    g.addColorStop(0, "#b9b6da");
    g.addColorStop(0.55, "#ffd2ac");
    g.addColorStop(1, "#f2b38c");
  } else {
    g.addColorStop(0, "#fdf7ec");
    g.addColorStop(0.45, "#f8efe0");
    g.addColorStop(0.8, "#f2e6d2");
    g.addColorStop(1, "#ecdfc8");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 材质微调：让发光件更亮、顶点色材质更柔和 */
export function tuneMaterials(mesh: THREE.Mesh): void {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats) {
    const mat = m as THREE.MeshStandardMaterial;
    if (!mat) continue;
    if (mat.name && mat.name.includes("ParkGlow")) {
      mat.emissive = new THREE.Color(0xffe3a0);
      mat.emissiveIntensity = 0.85;
      mat.roughness = 0.4;
    } else if (mat.vertexColors) {
      mat.roughness = Math.max(mat.roughness ?? 0.8, 0.72);
    }
    mat.shadowSide = THREE.FrontSide;
  }
}

export function setupLights(scene: THREE.Scene) {
  const sky = makeSkyTexture(),
    dusk = makeSkyTexture(true);
  scene.background = sky;
  const skyPower = garden ? 1.02 : 1.25;
  const hemi = new THREE.HemisphereLight(0xe4f4ff, garden ? 0xffe3c9 : 0x93c982, skyPower);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d4, 2.35);
  sun.position.set(garden ? 166 : 135, garden ? 163 : 185, garden ? -52 : 105);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const cam = sun.shadow.camera;
  cam.left = -205;
  cam.right = 205;
  cam.top = 195;
  cam.bottom = -185;
  cam.near = 20;
  cam.far = 560;
  sun.shadow.bias = garden ? -0.00036 : -0.0006;
  if (garden) sun.shadow.radius = 1.45;
  sun.shadow.normalBias = garden ? 0.135 : 0.7;
  scene.add(sun);
  scene.add(sun.target);
  const fillPower = garden ? 0.68 : 0.93;
  const fill = new THREE.DirectionalLight(0xcdeaff, fillPower);
  if (garden) {
    fill.position.set(-86, 76, 160);
    scene.add(fill);
    Object.assign(cam, { left: -245, right: 245, top: 230, bottom: -230 });
    cam.updateProjectionMatrix();
  }
  const daylight = sun.position.clone();
  const blue = new THREE.Color(0x12203c);
  const day = garden ? new THREE.Color(0xfff8ea) : sky;
  return (evening: boolean, night = false, dawn = false) => {
    scene.userData.lightMode = night ? "night" : evening ? "sunset" : "day";
    scene.background = night ? blue : evening ? dusk : day;
    hemi.intensity = night ? .46 : skyPower;
    hemi.groundColor.setHex(night ? 0x635687 : garden ? 0xffe3c9 : 0x93c982);
    fill.intensity = night ? (garden ? .39 : .32) : fillPower;
    if (scene.fog) scene.fog.color.setHex(evening ? 0xffc398 : 0xf5ebda);
    hemi.color.setHex(evening ? 0xb9c5ff : 0xe4f4ff);
    sun.color.setHex(evening ? 0xffad67 : 0xfff0d4);
    if (evening) sun.position.set(-218, 106, 84);
    else sun.position.copy(daylight);
    sun.intensity = evening ? 2.05 : 2.35;
    if(dawn){ scene.userData.lightMode="dawn"; scene.background=new THREE.Color(0xffe0bf); scene.fog?.color.setHex(0xffefde); sun.position.set(192,89,105); sun.color.setHex(0xffc38a); sun.intensity=1.92; hemi.color.setHex(0xb6dffa) }
    if (night) {
      hemi.color.setHex(0x708de5);
      sun.color.setHex(0xa1b8ff);
      sun.intensity = garden ? .89 : .76;
      sun.position.set(-110,185,40);
      scene.fog?.color.setHex(0x172544);
    }
  };
}

export function setupClouds(scene: THREE.Scene): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    emissive: 0xdcefff,
    emissiveIntensity: 0.22,
    fog: false,
  });
  const geo = new THREE.IcosahedronGeometry(1, 1);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 11; i++) {
    const cluster = new THREE.Group();
    const a = (Math.PI * 2 * i) / 11 + rnd() * 0.4;
    const rad = 300 + rnd() * 110;
    cluster.position.set(Math.cos(a) * rad, 82 + rnd() * 55, Math.sin(a) * rad);
    const n = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(geo, mat);
      const s = 14 + rnd() * 16;
      m.scale.set(s * 1.5, s * 0.62, s);
      m.position.set((k - n / 2) * s * 1.05, rnd() * 5, (rnd() - 0.5) * s * 0.7);
      cluster.add(m);
    }
    group.add(cluster);
  }
  scene.add(group);
  return group;
}
