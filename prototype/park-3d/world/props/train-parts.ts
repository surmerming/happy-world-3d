import { snowCoach } from "./snowCoach";
import { rescueEngine, rescueCarriage } from "./rescue";
import { garden } from "../garden/pose";
/* 糖果色小火车：程序化拼装车头与车厢（模型朝 +Z）。 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

function std(color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.58, metalness: 0.04, ...opts });
}

function glowMat(color: string, emissive = color, intensity = 1.1): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive, emissiveIntensity: intensity, roughness: 0.4, metalness: 0.0 });
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, pos?: [number, number, number], rot?: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  m.castShadow = true;
  return m;
}

function addWheels(group: THREE.Group, railGauge: number, zs: number[], radius: number): void {
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, 0.3, 32).rotateZ(Math.PI / 2);
  // 顶点色标出轮缘刻线，转动时无需额外绘制零件。
  const vertices = wheelGeo.getAttribute("position");
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3);
  const tire = new THREE.Color("#2f3550"), stripe = new THREE.Color("#e6b959");
  for (let i = 0; i < vertices.count; i++) {
    const color = vertices.getY(i) > radius * 0.99 ? stripe : tire;
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  wheelGeo.setAttribute("color", colors);
  const hubGeo = new THREE.SphereGeometry(radius * 0.42, 12, 8);
  const wheelMat = std("#ffffff", { vertexColors: true });
  const hubMat = glowMat("#ffd166", "#ffb347", 0.5);
  for (const z of zs) {
    for (const side of [-1, 1]) {
      const wheel = mesh(wheelGeo, wheelMat, [side * railGauge, radius, z]);
      wheel.userData.rollingRadius = radius;
      group.add(wheel);
      group.add(mesh(hubGeo, hubMat, [side * (railGauge + 0.16), radius, z]));
    }
  }
}

/** 小火车车头：模型朝 +Z */
export function buildEngine(): THREE.Group {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(2.2, 0.55, 5.4, 2, 0.22), std("#33406e"), [0, 0.95, 0]));
  // 锅炉
  g.add(mesh(new THREE.CylinderGeometry(0.86, 0.86, 3.3, 18), std("#ee313a", { roughness: 0.45 }), [0, 2.0, 0.85], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.32, 18), std("#ffd166"), [0, 2.0, 2.5], [Math.PI / 2, 0, 0]));
  g.add(mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 16), glowMat("#fff3c4", "#ffe7a8", 1.4), [0, 2.0, 2.68], [Math.PI / 2, 0, 0]));
  rescueEngine(g);
  // 烟囱与汽包
  g.add(mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.15, 12), std("#33406e"), [0, 3.0, 1.75]));
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.22, 12), std("#ffd166"), [0, 3.58, 1.75]));
  g.add(mesh(new THREE.SphereGeometry(0.42, 14, 10), std("#ffd166"), [0, 2.98, 0.75]));
  // 驾驶室
  g.add(mesh(new RoundedBoxGeometry(1.95, 1.95, 1.75, 3, 0.34), std("#1264ef"), [0, 2.25, -1.55]));
  g.add(mesh(new RoundedBoxGeometry(2.25, 0.26, 2.05, 2, 0.12), std("#fff3dc"), [0, 3.34, -1.55]));
  for (const side of [-1, 1]) {
    g.add(mesh(new RoundedBoxGeometry(0.1, 0.7, 0.86, 2, 0.05), glowMat("#d6f1ff", "#9fd8ff", 0.9), [side * 0.94, 2.4, -1.5]));
  }
  g.add(mesh(new RoundedBoxGeometry(1.3, 0.72, 0.1, 2, 0.05), glowMat("#d6f1ff", "#9fd8ff", 0.9), [0, 2.45, -0.66]));
  // 排障器与前灯
  g.add(mesh(new RoundedBoxGeometry(2.1, 0.42, 0.36, 2, 0.12), std("#ffd166"), [0, 0.72, 2.92], [0.45, 0, 0]));
  g.add(mesh(new THREE.SphereGeometry(0.26, 14, 10), glowMat("#fff3c4", "#ffe7a8", 1.8), [0, 2.72, 2.62]));
  addWheels(g, garden ? 1 : 1.02, [-1.5, 1.35], 0.54);
  return g;
}

/** 小火车车厢 */
export function buildCarriage(color: string, roofColor: string, open=false, decorate?: (body: THREE.Group) => void): THREE.Group {
  const g = new THREE.Group();
  if(open){
    g.add(mesh(new THREE.BoxGeometry(2,.78,3.7),std(color),[0,1.36,0]))
    for(const s of [-1,1]){
      g.add(mesh(new THREE.BoxGeometry(2,1.3,.12),std(color),[0,2.27,s*1.76]))
      for(const z of [-1.7,-.75,.75,1.7])
        g.add(mesh(new THREE.BoxGeometry(.12,1.38,.1),std(roofColor),[s*.95,2.26,z]))
    }
  }else g.add(mesh(new RoundedBoxGeometry(2.05, 1.95, 3.7, 3, 0.4), std(color), [0, 1.95, 0]));
  g.add(mesh(new RoundedBoxGeometry(2.18, 0.42, 3.9, 3, 0.2), std(roofColor), [0, 3.12, 0]));
  g.add(mesh(new RoundedBoxGeometry(1.7, 0.2, 1.1, 2, 0.08), std(roofColor), [0, 3.42, 0]));
  g.add(mesh(new THREE.BoxGeometry(2.12, 0.22, 3.74), std("#fff3dc"), [0, 1.12, 0]));
  const winGeo = new RoundedBoxGeometry(0.1, 0.72, 0.8, 2, 0.06);
  const winMat = glowMat("#d6f1ff", "#9fd8ff", 0.85);
  for (const side of [-1, 1]) {
    if(!open)for (const z of [-1.15, -0.36, 0.42, 1.2]) {
      g.add(mesh(winGeo, winMat, [side * 1.0, 2.28, z]));
    }
  }
  g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 8), std("#33406e"), [0, 1.05, 2.42], [Math.PI / 2, 0, 0]));
  rescueCarriage(g);
  if (garden && open) snowCoach(g);
  decorate?.(g);
  const stretch = garden ? 1.18 : 1;
  const carriage = new THREE.Group();
  g.scale.z = stretch;
  carriage.add(g);
  addWheels(carriage, garden ? 1 : 0.95, [-1.18 * stretch, 1.18 * stretch], 0.44);
  return carriage;
}