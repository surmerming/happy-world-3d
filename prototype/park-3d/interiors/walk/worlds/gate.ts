/* 入口广场与中心大街共用园区场景，旧版保留彩虹拱门和太阳徽章。 */
import * as THREE from "three";
import { isGateProp } from "../../../world/garden/venues";
import { promenade } from "../../../world/promenade";
import { createFountain } from "../../../world/water/fountain";
import { getNode, SplashSystem } from "../../common";
import { isActing, rootNodes, type WalkThemeWorld } from "./types";

interface Balloon {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
}

export class GateWorld implements WalkThemeWorld {
  private walk?: (time: number) => void;
  private fountain?: (time: number) => void;
  private balloons: Balloon[] = [];
  private flags: { node: THREE.Object3D; phase: number }[] = [];
  private sun: THREE.Object3D | null = null;
  private sparkle: SplashSystem | null = null;

  setup(scene: THREE.Scene, glb: THREE.Group): void {
    const garden = scene.getObjectByName("GardenBackdrop");
    if (garden instanceof THREE.Group) {
      // 保留可互动的摊位和相框，建筑与路面来自全景。
      for (const node of glb.children) {
        node.visible = isGateProp(node.name);
      }
      this.walk = promenade(garden);
      const lake = garden.getObjectByName("LAKE__center");
      if (lake instanceof THREE.Mesh && lake.userData.lake)
        this.fountain = createFountain(lake, JSON.parse(lake.userData.lake));
    }
    rootNodes(glb, /^BALLOON__\d+$/).forEach((node, i) => {
      this.balloons.push({ node, base: node.position.clone(), phase: i * 1.9 });
    });
    rootNodes(glb, /^FLAG__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.flags.push({ node, phase: i * 1.4 });
    });
    this.sun = getNode(glb, "ENV__sun_badge");
    this.sparkle = new SplashSystem(scene, 240);
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set("#ffd166");
    mat.size = 0.44;
  }

  update(_dt: number, time: number, actionUntil: Map<string, number>): void {
    this.walk?.(time);
    this.fountain?.(time);
    const acting = isActing(actionUntil, time);
    for (const b of this.balloons) {
      b.node.rotation.z = Math.sin(time * 1.25 + b.phase) * 0.1;
      b.node.rotation.x = Math.cos(time * 0.95 + b.phase) * 0.06;
      b.node.position.y = b.base.y + Math.sin(time * 1.05 + b.phase) * 0.16 + (acting ? Math.abs(Math.sin(time * 5 + b.phase)) * 0.28 : 0);
    }
    for (const f of this.flags) {
      f.node.rotation.y = Math.sin(time * 3.2 + f.phase) * 0.4 + Math.sin(time * 5.1 + f.phase) * 0.12;
    }
    if (this.sun) {
      const s = 1 + Math.sin(time * 2.1) * 0.055 + (acting ? 0.07 * Math.sin(time * 8) : 0);
      this.sun.scale.setScalar(s);
    }
  }

  trigger(id: string, pos: THREE.Vector3): void {
    if (!this.sparkle) return;
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set(id === "photo" || id === "portrait" ? "#ff9ecb" : "#ffd166");
    const y = Math.min(pos.y, 2.6);
    this.sparkle.spawn(pos.x, y, pos.z, 26, 0.95);
    window.setTimeout(() => this.sparkle?.spawn(pos.x, y, pos.z, 16, 0.8), 250);
  }

  dispose(): void {
    this.sparkle?.dispose();
    this.sparkle = null;
  }
}