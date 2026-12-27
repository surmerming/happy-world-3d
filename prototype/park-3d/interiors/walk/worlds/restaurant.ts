import { diningReef } from "../coral";
import { schoolingFish, waterColumn } from "../school";
/* 海底观察餐厅：穹顶外的蝠鲼、海龟、礁鲨、鱼群与水母巡游，吊灯轻摆，厨师晃动招呼。 */
import * as THREE from "three";
import { getNode, SplashSystem } from "../../common";
import type { OrbitActor } from "../types";
import { isActing, rootNodes, type WalkThemeWorld } from "./types";

interface Lamp {
  node: THREE.Object3D;
  phase: number;
}

// 用同一张径向渐变给桌椅和伞座补接触阴影，避免在穹顶内启用多盏投影灯。
function diningShadows(glb: THREE.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const fill = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, "#081525bb");
  fill.addColorStop(0.48, "#0a132876");
  fill.addColorStop(1, "#07151200");
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, 64, 64);
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }),
    43,
  );
  mesh.name = "ENV__restaurant_shadows";
  mesh.count = 0;
  const tr = new THREE.Object3D();
  const shadow = (x: number, y: number, z: number, r: number, w = r) => {
    tr.position.set(x, y, z);
    tr.scale.set(r, 1, w);
    tr.updateMatrix();
    mesh.setMatrixAt(mesh.count++, tr.matrix);
  };
  [
    [0, -4.45],
    [-4.7, -2.6],
    [4.7, -2.6],
    [-4.3, 2.2],
    [4.3, 2.2],
    [-11, -1.2],
    [11, -1.2],
    [-8, 7],
    [8, 7],
  ].forEach(([x, z], i) => {
    const y = i < 5 ? 0.155 : 0.109;
    shadow(x, y, z, 1.58);
    for (let j = 0; j < 3; j++) {
      const a = (j * Math.PI * 2) / 3 + 0.27 + i * 0.47;
      shadow(x + 1.36 * Math.cos(a), y, z - 1.36 * Math.sin(a), 0.65);
    }
  });
  shadow(0, 0.11, -9.6, 5, 1.7);
  for (const x of [-7.8, 7.8]) {
    shadow(x, 0.069, 16.7, 2.45);
    for (const d of [-1.56, 1.56]) shadow(x + d, 0.07, 16.7, 0.71);
  }
  glb.add(mesh);
}

export class RestaurantWorld implements WalkThemeWorld {
  private water?: (time: number) => void;
  private school?: (time: number) => void;
  private swimTime = 0;
  private meal: THREE.Object3D | null = null;
  private serving = 0;
  private orbit: OrbitActor[] = [];
  private lamps: Lamp[] = [];
  private jellies: { node: THREE.Object3D; base: THREE.Vector3; phase: number; scale: number }[] = [];
  private chef: THREE.Object3D | null = null;
  private chefY = 0;
  private chefYaw = Math.PI;
  private sparkle: SplashSystem | null = null;

  seek(t: number) {
    this.swimTime = t;
  }
  setup(scene: THREE.Scene, glb: THREE.Group): void {
    const tide = { value: 0 };
    this.water = waterColumn(glb, tide);
    diningReef(glb, tide);
    diningShadows(glb);
    this.meal = getNode(glb, "MEAL__kids");
    if (this.meal) this.meal.visible = false;
    rootNodes(glb, /^ACTOR__manta_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      node.scale.setScalar(1.7);
      this.orbit.push({
        node,
        cx: 0,
        cz: 0,
        rx: 18.8 + i * 0.9,
        rz: 16.8 + i * 0.7,
        y: 5.8 - i * 1.6,
        bob: 1.0,
        speed: 0.15 + i * 0.03,
        phase: i * 2.4,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.16,
      });
    });
    rootNodes(glb, /^ACTOR__turtle_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      node.scale.setScalar(1.5);
      this.orbit.push({
        node,
        cx: 0,
        cz: 0,
        rx: 17.4 + i * 0.8,
        rz: 15.6 + i * 0.7,
        y: 2.2 + i * 0.9,
        bob: 0.35,
        speed: 0.2 + i * 0.04,
        phase: 1.1 + i * 2.8,
        dir: i % 2 === 0 ? -1 : 1,
        bank: 0.1,
      });
    });
    rootNodes(glb, /^ACTOR__shark_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      node.scale.setScalar(1.6);
      this.orbit.push({
        node,
        cx: 0,
        cz: 0,
        rx: 20.2 + i * 0.6,
        rz: 18.0 + i * 0.6,
        y: 4.8 + i * 1.1,
        bob: 0.25,
        speed: 0.24 + i * 0.05,
        phase: 2.0 + i,
        dir: i === 0 ? 1 : -1,
        bank: 0.08,
        wiggle: 0.28,
      });
    });
    rootNodes(glb, /^SCHOOL__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      node.scale.setScalar(1.5);
      if (node.name === "SCHOOL__0") this.school = schoolingFish(node);
      this.orbit.push({
        node,
        cx: 0,
        cz: 0,
        rx: 17.8 + i * 0.75,
        rz: 17.4 + i * 0.7,
        y: 2.7 + (i % 2) * 1.5 + i * 0.55,
        bob: 0.45,
        speed: 0.3 + (i % 3) * 0.08,
        phase: i * 1.7 + 2.8,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.1,
        wiggle: 0.32,
      });
    });
    rootNodes(glb, /^ACTOR__jelly_\d+$/).forEach((node, i) => {
      this.jellies.push({ node, base: node.position.clone(), phase: i * 1.8, scale: 1.5 });
    });
    rootNodes(glb, /^LAMP__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.lamps.push({ node, phase: i * 1.5 });
    });
    this.chef = getNode(glb, "STAFF__chef");
    if (this.chef) {
      this.chef.rotation.setFromQuaternion(this.chef.quaternion, "YXZ");
      this.chefY = this.chef.position.y;
      this.chefYaw = this.chef.rotation.y;
    }
    this.sparkle = new SplashSystem(scene, 220);
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set("#ffd166");
    mat.size = 0.4;
  }

  update(dt: number, time: number, actionUntil: Map<string, number>): void {
    const acting = isActing(actionUntil, time);
    this.swimTime += dt * (acting ? 1.25 : 1);
    this.school?.(this.swimTime);
    this.water?.(time);
    this.sparkle?.update(dt);
    if (this.meal?.visible) {
      this.serving = Math.min(this.serving + dt, 1);
      this.meal.position.z = -9.94 + THREE.MathUtils.smoothstep(this.serving, 0, 0.94);
    }
    for (const a of this.orbit) {
      const ang = a.phase + this.swimTime * a.speed * a.dir;
      const x = a.cx + a.rx * Math.cos(ang);
      // 南侧绕过露台，保持过渡处速度连续。
      const south = Math.max(0, Math.sin(ang));
      const z = a.cz + a.rz * Math.sin(ang) + 7.6 * south ** 3;
      const y = a.y + Math.sin(time * 0.4 + a.phase) * a.bob;
      const dx = -a.rx * Math.sin(ang) * a.dir;
      const dz = (a.rz + 22.8 * south ** 2) * Math.cos(ang) * a.dir;
      const dy = Math.cos(time * 0.4 + a.phase) * 0.4 * a.bob;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1) * 0.8;
      a.node.position.set(x, y, z);
      a.node.rotation.set(pitch, yaw, a.bank * a.dir * Math.sin(ang + 0.6));
      if (a.wiggle) a.node.rotation.z += Math.sin(time * 3.4 + a.phase) * a.wiggle * 0.2;
    }
    for (const j of this.jellies) {
      j.node.position.set(
        j.base.x + Math.sin(time * 0.3 + j.phase) * 0.8,
        j.base.y + Math.sin(time * 0.75 + j.phase) * 0.75,
        j.base.z + Math.cos(time * 0.26 + j.phase) * 0.6,
      );
      j.node.rotation.y = time * 0.22 + j.phase;
      const s = (1 + Math.sin(time * 1.9 + j.phase) * 0.08) * j.scale;
      j.node.scale.set(s, (1 + Math.sin(time * 1.9 + j.phase + 1) * 0.1) * j.scale, s);
    }
    for (const l of this.lamps) {
      l.node.rotation.x = Math.sin(time * 0.9 + l.phase) * 0.07;
      l.node.rotation.z = Math.cos(time * 1.15 + l.phase) * 0.06;
    }
    if (this.chef) {
      this.chef.position.y = this.chefY + Math.abs(Math.sin(time * 2.1)) * 0.045;
      this.chef.rotation.y = this.chefYaw + Math.sin(time * 1.5) * 0.16;
    }
  }

  trigger(_id: string, pos: THREE.Vector3): void {
    if (this.meal) {
      this.meal.visible = true;
      this.serving = 0;
      this.meal.position.z = -9.94;
    }
    if (!this.sparkle) return;
    const y = Math.min(pos.y, 2.6);
    this.sparkle.spawn(pos.x, y, pos.z, 24, 0.9);
    window.setTimeout(() => this.sparkle?.spawn(pos.x, y + 0.2, pos.z, 14, 0.75), 260);
  }

  dispose(): void {
    this.sparkle?.dispose();
    this.sparkle = null;
  }
}
