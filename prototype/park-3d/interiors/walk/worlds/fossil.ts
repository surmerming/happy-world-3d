/* 恐龙考古沙地：骨架尾巴轻摆、头骨微微点头，刷沙子时扬起沙尘。 */
import * as THREE from "three";
import { getNode, SplashSystem } from "../../common";
import { isActing, type WalkThemeWorld } from "./types";

export class FossilWorld implements WalkThemeWorld {
  private tail: THREE.Object3D | null = null;
  private skull: THREE.Object3D | null = null;
  private skullY = 0;
  private dust: SplashSystem | null = null;

  setup(scene: THREE.Scene, glb: THREE.Group): void {
    this.tail = getNode(glb, "ENV__fossil_tail");
    this.skull = getNode(glb, "ENV__fossil_skull");
    for (const node of [this.tail, this.skull]) {
      if (!node) continue;
      node.rotation.setFromQuaternion(node.quaternion, "YXZ");
    }
    if (this.skull) this.skullY = this.skull.position.y;
    this.dust = new SplashSystem(scene, 340);
    const mat = this.dust.points.material as THREE.PointsMaterial;
    mat.color.set("#f0d79c");
    mat.size = 0.5;
  }

  update(_dt: number, time: number, actionUntil: Map<string, number>): void {
    const acting = isActing(actionUntil, time);
    if (this.tail) {
      this.tail.rotation.y = Math.sin(time * 1.4) * 0.1 + (acting ? Math.sin(time * 5.6) * 0.12 : 0);
    }
    if (this.skull) {
      this.skull.rotation.z = Math.sin(time * 1.05) * 0.03 + (acting ? Math.sin(time * 5.2 + 0.8) * 0.09 : 0);
      this.skull.position.y = this.skullY + (acting ? Math.abs(Math.sin(time * 4.2)) * 0.05 : 0);
    }
  }

  trigger(id: string, pos: THREE.Vector3): void {
    if (!this.dust) return;
    const puff = (x: number, y: number, z: number, n: number) => this.dust?.spawn(x, y, z, n, 0.82);
    puff(pos.x, Math.max(0.7, Math.min(pos.y - 0.5, 2.0)), pos.z, 26);
    if (id === "skeleton" || id === "skull") puff(0, 1.5, -1.0, 22);
    window.setTimeout(() => {
      const y = Math.max(0.7, Math.min(pos.y - 0.5, 2.0));
      this.dust?.spawn(pos.x, y, pos.z, 16, 0.7);
    }, 280);
  }

  dispose(): void {
    this.dust?.dispose();
    this.dust = null;
  }
}