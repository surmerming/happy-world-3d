/* 亲子服务中心：红心十字缓缓呼吸发光、工作人员轻晃招呼、气球飘荡，
   领取童车时第一辆童车被推到门口。 */
import * as THREE from "three";
import { getNode, SplashSystem } from "../../common";
import { isActing, rootNodes, type WalkThemeWorld } from "./types";

interface Sway {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
}

export class ServiceWorld implements WalkThemeWorld {
  private staff: { node: THREE.Object3D; baseY: number; baseYaw: number; phase: number }[] = [];
  private balloons: Sway[] = [];
  private strollers: { node: THREE.Object3D; base: THREE.Vector3; yaw: number }[] = [];
  private heart: THREE.Object3D | null = null;
  private deliver = 0;
  private sparkle: SplashSystem | null = null;

  setup(scene: THREE.Scene, glb: THREE.Group): void {
    rootNodes(glb, /^STAFF__\d+$/).forEach((node, i) => {
      node.rotation.setFromQuaternion(node.quaternion, "YXZ");
      this.staff.push({ node, baseY: node.position.y, baseYaw: node.rotation.y, phase: i * 1.8 });
    });
    rootNodes(glb, /^BALLOON__\d+$/).forEach((node, i) => {
      this.balloons.push({ node, base: node.position.clone(), phase: i * 1.5 });
    });
    rootNodes(glb, /^STROLLER__\d+$/).forEach((node) => {
      node.rotation.setFromQuaternion(node.quaternion, "YXZ");
      this.strollers.push({ node, base: node.position.clone(), yaw: node.rotation.y });
    });
    this.heart = getNode(glb, "ENV__heart_sign");
    this.sparkle = new SplashSystem(scene, 240);
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set("#ffd166");
    mat.size = 0.42;
  }

  update(dt: number, time: number, actionUntil: Map<string, number>): void {
    const acting = isActing(actionUntil, time);
    if (this.heart) {
      const s = 1 + Math.sin(time * 2.1) * 0.045 + (acting ? 0.07 * Math.sin(time * 6) : 0);
      this.heart.scale.setScalar(s);
    }
    for (const s of this.staff) {
      const k = acting ? 1.5 : 1;
      s.node.position.y = s.baseY + Math.abs(Math.sin(time * 2.1 * k + s.phase)) * 0.04;
      s.node.rotation.y = s.baseYaw + Math.sin(time * 1.5 * k + s.phase) * 0.15;
    }
    for (const b of this.balloons) {
      b.node.rotation.z = Math.sin(time * 1.25 + b.phase) * 0.09;
      b.node.position.y = b.base.y + Math.sin(time * 1.05 + b.phase) * 0.14;
    }
    this.deliver += ((acting ? 1 : 0) - this.deliver) * Math.min(1, dt * 4.2);
    const first = this.strollers[0];
    if (first) {
      const k = this.deliver;
      first.node.position.set(first.base.x + 0.35 * k, first.base.y, first.base.z + 1.25 * k);
      first.node.rotation.y = first.yaw - 0.18 * k;
    }
  }

  trigger(_id: string, pos: THREE.Vector3): void {
    if (!this.sparkle) return;
    const y = Math.min(pos.y, 2.4);
    this.sparkle.spawn(pos.x, y, pos.z, 24, 0.9);
    window.setTimeout(() => this.sparkle?.spawn(pos.x, y + 0.2, pos.z, 14, 0.75), 260);
  }

  dispose(): void {
    this.sparkle?.dispose();
    this.sparkle = null;
  }
}