import { flightProgress, variation } from "../behavior";
import { nectarFlower } from "./nectar";
import { meadow } from "../meadow";
/* 森林乐园：萤火虫飘舞、灯笼轻摆、蝴蝶拍翼绕花飞舞，点亮时撒出金色光点。 */
import * as THREE from "three";
import { SplashSystem } from "../../common";
import { MoteField } from "./particles";
import { isActing, rootNodes, type WalkThemeWorld } from "./types";

interface Lantern {
  node: THREE.Object3D;
  phase: number;
}

interface Butterfly {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
  wings: THREE.Object3D[];
}

export class ForestWorld implements WalkThemeWorld {
  private lanterns: Lantern[] = [];
  private butterflies: Butterfly[] = [];
  private fireflies: MoteField | null = null;
  private sparkle: SplashSystem | null = null;

  setup(scene: THREE.Scene, glb: THREE.Group): void {
    rootNodes(glb, /^LANTERN__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.lanterns.push({ node, phase: i * 1.7 });
    });
    rootNodes(glb, /^BUTTERFLY__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.butterflies.push({
        node,
        base: node.position.clone(),
        phase: i * 1.35,
        // 翅膀是蝴蝶节点的直接子节点（多材质网格的子网格不在此层）
        wings: node.children.filter((c) => c.name.startsWith("WL__") || c.name.startsWith("WR__")),
      });
    });
    meadow(
      glb,
      this.butterflies.map((b) => [b.base.x, b.base.z, 2]),
    );
    for (const b of this.butterflies) {
      nectarFlower(glb, b.base, b.node);
      const tips = new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.Float32BufferAttribute([-0.02, 0.03, -0.22, -0.124, 0.09, -0.4, 0.02, 0.03, -0.22, 0.124, 0.09, -0.4], 3),
      );
      b.node.add(new THREE.LineSegments(tips, new THREE.LineBasicMaterial({ color: 0x412233 })));
    }
    this.fireflies = new MoteField(scene, {
      count: 110,
      color: "#ffe58a",
      size: 0.26,
      opacity: 0.9,
      additive: true,
      rx: 18,
      rz: 18,
      yMin: 0.6,
      yMax: 8.8,
      speedY: 0.05,
      sway: 1.15,
    });
    this.sparkle = new SplashSystem(scene, 240);
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set("#ffe58a");
    mat.size = 0.42;
  }

  update(dt: number, time: number, actionUntil: Map<string, number>): void {
    const acting = isActing(actionUntil, time);
    for (const l of this.lanterns) {
      const k = acting ? 1.7 : 1;
      l.node.rotation.x = Math.sin(time * 0.85 * k + l.phase) * 0.13;
      l.node.rotation.z = Math.cos(time * 1.05 * k + l.phase) * 0.1;
    }
    for (const b of this.butterflies) {
      const flight = 6.6 + 1.9 * variation(b.phase, 1);
      const pause = 2.1 + variation(b.phase, 2);
      const elapsed = (time + b.phase * 2.3 + 1.1) % (flight + pause);
      const u = flightProgress(elapsed, flight);
      const a = Math.PI * 2 * u;
      const air = THREE.MathUtils.smoothstep(Math.min(elapsed, flight - elapsed), 0, 1.1);
      const side = Math.cos(b.phase) < 0 ? -1 : 1;
      b.node.position.set(
        b.base.x + Math.sin(a) * 0.95,
        b.base.y + air * (0.33 + 0.16 * Math.sin(a * 3 + b.phase) + 0.037 * Math.sin(time * 8)),
        b.base.z + side * 0.68 * (1 - Math.cos(a)),
      );
      b.node.rotation.y = Math.atan2(-0.95 * Math.cos(a), -side * 0.68 * Math.sin(a));
      b.node.rotation.z = air * 0.13 * Math.sin(2 * a);
      const rest = 1.16 + 0.15 * Math.sin(time * 2.6 + b.phase);
      const flap = THREE.MathUtils.lerp(rest, 0.32 + Math.sin(time * 13 + b.phase) * 0.72, air);
      for (const w of b.wings) {
        if (w.name.startsWith("WL__")) w.rotation.z = flap;
        else if (w.name.startsWith("WR__")) w.rotation.z = -flap;
      }
    }
    this.fireflies?.update(dt, time, acting ? 1.8 : 1);
  }

  trigger(_id: string, pos: THREE.Vector3): void {
    if (!this.sparkle) return;
    const y = Math.min(pos.y, 3.4);
    this.sparkle.spawn(pos.x, y, pos.z, 26, 0.85);
    window.setTimeout(() => this.sparkle?.spawn(pos.x, y + 0.4, pos.z, 18, 0.75), 260);
  }

  dispose(): void {
    this.fireflies?.dispose();
    this.fireflies = null;
    this.sparkle?.dispose();
    this.sparkle = null;
  }
}
