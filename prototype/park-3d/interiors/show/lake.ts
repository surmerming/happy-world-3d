/* 中心湖演艺：环形音乐喷泉 + 巡游花船 + 发光花灯 + 灯柱 + 舞台吉祥物。
   按幕次调节喷泉强度、花船航速与吉祥物舞步，谢幕时花船减速、吉祥物鞠躬。 */
import * as THREE from "three";
import { FountainFx, type FountainJet, getNode, rootNodes, SplashSystem } from "../common";
import type { ShowConfig } from "../../core/types";

interface Boat {
  node: THREE.Object3D;
  ang: number;
  dir: number;
  rx: number;
  rz: number;
  phase: number;
}

interface Float {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
}

interface Mascot {
  node: THREE.Object3D;
  base: THREE.Vector3;
  baseYaw: number;
  phase: number;
}

export class LakeShow {
  private cx = 0;
  private cz = -2;
  private waterY = 0.46;
  private inner: FountainFx | null = null;
  private outer: FountainFx | null = null;
  private front: FountainFx | null = null;
  private boats: Boat[] = [];
  private floats: Float[] = [];
  private mascots: Mascot[] = [];
  private lights: { node: THREE.Object3D; phase: number }[] = [];
  private star: THREE.Object3D | null = null;
  private splashes: SplashSystem | null = null;
  private wakeAcc = 0;
  get sprayPower(): number { return this.power.front; }

  private power = { inner: 0.72, outer: 0.52, front: 0.42 };
  private boatSpeed = 0.26;
  private dance = 0.5;
  private actAt: number[] = [];

  mount(glb: THREE.Group, scene: THREE.Scene, cfg: ShowConfig): void {
    const pool = cfg.pool ?? [0, -2, 18, 16];
    this.cx = pool[0];
    this.cz = pool[1];
    this.waterY = cfg.waterY ?? 0.46;
    this.actAt = cfg.acts.map((a) => a.at);

    // 花船：绕湖心在内外喷泉环之间巡游
    rootNodes(glb, /^ACTOR__boat_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.boats.push({
        node,
        ang: i === 0 ? 0.5 : Math.PI + 0.6,
        dir: i === 0 ? 1 : -1,
        rx: 13.5 + i * 0.4,
        rz: 11.8 + i * 0.3,
        phase: i * 2.1,
      });
    });
    rootNodes(glb, /^FLOAT__\d+$/).forEach((node, i) => {
      this.floats.push({ node, base: node.position.clone(), phase: i * 1.6 });
    });
    rootNodes(glb, /^ACTOR__mascot_\d+$/).forEach((node, i) => {
      node.rotation.setFromQuaternion(node.quaternion, "YXZ");
      this.mascots.push({ node, base: node.position.clone(), baseYaw: node.rotation.y, phase: i * 1.8 });
    });
    rootNodes(glb, /^LIGHT__\d+$/).forEach((node, i) => {
      this.lights.push({ node, phase: i * 1.1 });
    });
    this.star = getNode(glb, "ENV__lake_star");

    // 喷泉粒子：内环、外环与南侧主喷泉
    const ringJets = (r: number, n: number, count: number, vy: number, inward: number, spread: number): FountainJet[] => {
      const jets: FountainJet[] = [];
      for (let k = 0; k < n; k++) {
        const a = (Math.PI * 2 * k) / n + 0.2;
        jets.push({
          base: [this.cx + r * Math.cos(a), this.waterY, this.cz + r * Math.sin(a)],
          count,
          vy,
          vx: -Math.cos(a) * inward,
          vz: -Math.sin(a) * inward,
          spread,
          jitter: 0.1,
        });
      }
      return jets;
    };
    this.inner = new FountainFx(scene, ringJets(12.2, 8, 24, 7.8, 0.5, 0.5), { color: "#e6fbff", size: 0.44 });
    this.outer = new FountainFx(scene, ringJets(15.0, 14, 20, 5.8, 1.3, 0.62), { color: "#dff8ff", size: 0.42 });
    const front: FountainJet[] = [-2.8, -1.4, 0, 1.4, 2.8].map((ox, i) => ({
      base: [this.cx + ox, this.waterY, this.cz - 13.7],
      count: 28,
      vy: [9.2, 10.6, 11.8, 10.6, 9.2][i],
      vx: ox * 0.14,
      vz: 0,
      spread: 0.26,
      jitter: 0.08,
    }));
    this.front = new FountainFx(scene, front, { color: "#f0fdff", size: 0.52 });

    this.splashes = new SplashSystem(scene, 420);
    const mat = this.splashes.points.material as THREE.PointsMaterial;
    mat.color.set("#eafcff");
    mat.size = 0.42;
  }

  private actIndex(t: number): number {
    let idx = 0;
    for (let i = 0; i < this.actAt.length; i++) if (t >= this.actAt[i]) idx = i;
    return idx;
  }

  update(dt: number, time: number, t: number): void {
    const act = this.actIndex(t);
    // 各幕目标：喷泉强度、花船航速、舞步幅度
    let target = { inner: 0.72, outer: 0.52, front: 0.42 };
    let boatTarget = 0.26;
    let danceTarget = 0.5;
    let beat = 0;
    if (act === 1) {
      target = { inner: 0.82, outer: 0.7, front: 0.52 };
      boatTarget = 0.36;
      danceTarget = 0.85;
    } else if (act === 2) {
      target = { inner: 1.12, outer: 0.96, front: 1.24 };
      boatTarget = 0.34;
      danceTarget = 0.9;
    } else if (act === 3) {
      target = { inner: 0.9, outer: 1.1, front: 0.74 };
      boatTarget = 0.3;
      danceTarget = 1.0;
    } else if (act === 4) {
      beat = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.45);
      target = { inner: 0.95 + 0.3 * beat, outer: 0.9 + 0.38 * beat, front: 0.96 + 0.46 * beat };
      boatTarget = 0.42;
      danceTarget = 1.2;
    } else if (act >= 5) {
      target = { inner: 0.68, outer: 0.5, front: 0.42 };
      boatTarget = 0.14;
      danceTarget = 0.35;
    }
    const k = Math.min(1, dt * 2.3);
    this.power.inner += (target.inner - this.power.inner) * k;
    this.power.outer += (target.outer - this.power.outer) * k;
    this.power.front += (target.front - this.power.front) * k;
    this.boatSpeed += (boatTarget - this.boatSpeed) * k;
    this.dance += (danceTarget - this.dance) * k;

    if (this.inner) {
      this.inner.power = this.power.inner;
      this.inner.update(time);
    }
    if (this.outer) {
      this.outer.power = this.power.outer;
      this.outer.update(time);
    }
    if (this.front) {
      this.front.power = this.power.front;
      this.front.update(time);
    }

    // 花船航行与尾迹水花
    this.wakeAcc += dt;
    const wake = this.wakeAcc >= 0.14;
    if (wake) this.wakeAcc = 0;
    for (const b of this.boats) {
      b.ang += b.dir * this.boatSpeed * dt;
      const x = this.cx + b.rx * Math.cos(b.ang);
      const z = this.cz + b.rz * Math.sin(b.ang);
      const dx = -b.rx * Math.sin(b.ang) * b.dir;
      const dz = b.rz * Math.cos(b.ang) * b.dir;
      const yaw = Math.atan2(-dx, -dz);
      b.node.position.set(x, this.waterY - 0.06 + Math.sin(time * 1.7 + b.phase) * 0.07, z);
      b.node.rotation.set(Math.sin(time * 1.4 + b.phase) * 0.03, yaw, Math.sin(time * 1.1 + b.phase) * 0.055 * b.dir);
      if (wake && this.splashes) {
        this.splashes.spawn(x + Math.sin(yaw) * 1.9, this.waterY + 0.04, z + Math.cos(yaw) * 1.9, 3, 0.6);
      }
    }

    // 花灯浮台
    for (const f of this.floats) {
      f.node.position.set(f.base.x, f.base.y + 0.02 + Math.sin(time * 1.2 + f.phase) * 0.07, f.base.z);
      f.node.rotation.y = time * (0.35 + (act === 3 ? 1.1 : 0)) + f.phase;
    }

    // 湖岸灯球
    for (const l of this.lights) {
      const s = 1 + Math.sin(time * 2.3 + l.phase) * 0.12 + (act === 3 ? 0.16 : 0) + (act === 4 ? 0.1 * beat : 0);
      l.node.scale.setScalar(s);
      l.node.rotation.y = time * 0.7 + l.phase;
    }

    // 舞台顶星饰
    if (this.star) {
      const s = 1 + Math.sin(time * 2.4) * 0.08 + (act === 4 ? 0.12 * beat : 0);
      this.star.scale.setScalar(s);
      this.star.rotation.y = time * 0.5;
    }

    // 吉祥物：跳舞、挥手，谢幕鞠躬
    for (const m of this.mascots) {
      const d = this.dance;
      const hop = Math.abs(Math.sin(time * (2.6 + d * 1.8) + m.phase));
      m.node.position.set(m.base.x, m.base.y + hop * 0.06 + hop * 0.2 * d, m.base.z);
      m.node.rotation.y = m.baseYaw + Math.sin(time * 2.2 + m.phase) * 0.28 * d;
      m.node.rotation.z = Math.sin(time * (2.6 + d * 1.8) + m.phase) * 0.1 * d;
      m.node.rotation.x = act >= 5 ? 0.24 + 0.05 * Math.sin(time * 3 + m.phase) : Math.sin(time * 2.2 + m.phase) * 0.05 * d;
    }

    this.splashes?.update(dt);
    // 主喷泉水柱落点的小水花
    if (act === 2 || act === 4) {
      if (Math.random() < 0.35 && this.splashes) {
        const ox = [-2.8, -1.4, 0, 1.4, 2.8][Math.floor(Math.random() * 5)];
        this.splashes.spawn(this.cx + ox + (Math.random() - 0.5) * 1.6, this.waterY + 0.03, this.cz - 13.7 + (Math.random() - 0.5) * 1.6, 4, 0.75);
      }
    }
  }

  dispose(): void {
    this.inner?.dispose();
    this.outer?.dispose();
    this.front?.dispose();
    this.splashes?.dispose();
    this.inner = this.outer = this.front = null;
    this.splashes = null;
  }
}