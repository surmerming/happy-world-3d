import { SwingRide } from "./swing";
/* 儿童欢乐天地：彩球池小球轻轻起伏、秋千前后摆动、气球飘荡，一起玩球时彩球蹦跳。 */
import * as THREE from "three";
import { SplashSystem } from "../../common";
import { isActing, rootNodes, type WalkThemeWorld } from "./types";

interface Ball {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
}

export class PlaylandWorld implements WalkThemeWorld {
  private balls: Ball[] = [];
  ride?: SwingRide;
  private swings: { node: THREE.Object3D; phase: number }[] = [];
  private balloons: Ball[] = [];
  private sparkle: SplashSystem | null = null;

  setup(scene: THREE.Scene, glb: THREE.Group): void {
    rootNodes(glb, /^BALL__\d+$/).forEach((node, i) => {
      this.balls.push({ node, base: node.position.clone(), phase: i * 0.73 });
    });
    rootNodes(glb, /^SWING__\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      if (node.name === "SWING__0") this.ride = new SwingRide(node);
      else this.swings.push({ node, phase: i * 1.35 });
    });
    rootNodes(glb, /^BALLOON__\d+$/).forEach((node, i) => {
      this.balloons.push({ node, base: node.position.clone(), phase: i * 1.6 });
    });
    this.sparkle = new SplashSystem(scene, 260);
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set("#ffd166");
    mat.size = 0.44;
  }

  update(dt: number, time: number, actionUntil: Map<string, number>): void {
    this.ride?.update(dt);
    const acting = isActing(actionUntil, time);
    for (const b of this.balls) {
      const hop = Math.abs(Math.sin(time * (acting ? 6.4 : 1.5) + b.phase));
      b.node.position.set(b.base.x, b.base.y + hop * (acting ? 0.8 : 0.07), b.base.z);
      if (acting) {
        b.node.rotation.set(time * 3.2 + b.phase, time * 2.4 + b.phase, Math.sin(time * 4.5 + b.phase) * 0.5);
      } else {
        b.node.rotation.set(-hop * 0.12, Math.sin(time * 0.6 + b.phase) * 0.35, 0);
      }
    }
    for (const s of this.swings) {
      const amp = acting ? 0.66 : 0.42;
      const speed = acting ? 2.9 : 2.15;
      s.node.rotation.x = Math.sin(time * speed + s.phase) * amp;
    }
    for (const b of this.balloons) {
      b.node.rotation.z = Math.sin(time * 1.2 + b.phase) * 0.09;
      b.node.position.y = b.base.y + Math.sin(time * 1.1 + b.phase) * 0.14 + (acting ? Math.abs(Math.sin(time * 5 + b.phase)) * 0.22 : 0);
    }
  }

  trigger(id: string, pos: THREE.Vector3): void {
    if (!this.sparkle) return;
    const mat = this.sparkle.points.material as THREE.PointsMaterial;
    mat.color.set(id === "ballpit" ? "#ff9ecb" : "#ffd166");
    this.sparkle.spawn(pos.x, Math.min(pos.y, 3.6), pos.z, 26, 0.95);
    if (id === "ballpit") this.sparkle.spawn(6.4, 1.6, 4.6, 22, 1.05);
    else if (id === "swing") this.sparkle.spawn(7.0, 2.2, -6.4, 18, 0.85);
    window.setTimeout(() => this.sparkle?.spawn(pos.x, Math.min(pos.y, 3.0), pos.z, 14, 0.8), 260);
  }

  dispose(): void {
    if (this.ride?.active) this.ride.setActive(false);
    this.sparkle?.dispose();
    this.sparkle = null;
  }
}