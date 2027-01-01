import { constrainOcean } from "./ocean";
/* 第一视角步行：按键状态、活动范围约束、行走晃动与相机姿态更新。 */
import * as THREE from "three";
import { constrainShop } from "./shops";
import { LookDrag } from "../common";
import type { WalkConfig } from "../../core/types";
import type { MoveKey } from "./types";

export class WalkMover {
  private look: LookDrag | null = null;
  private cfg: WalkConfig = { theme: "aquarium" };
  private yaw = 0;
  private pitch = 0;
  private pos = new THREE.Vector3(0, 1.62, 0);
  private spawnPos = new THREE.Vector3(0, 1.62, 0);
  private spawnYaw = 0;
  private eyeY = 1.62;
  private bobPhase = 0;
  private moving = 0;
  private keys: Record<MoveKey, boolean> = { fwd: false, back: false, left: false, right: false };
  private run = false;

  init(dom: HTMLElement, cfg: WalkConfig, spawnPos: THREE.Vector3, eyeY: number, spawnYaw: number): void {
    this.cfg = cfg;
    this.spawnPos.copy(spawnPos);
    this.spawnYaw = spawnYaw;
    this.eyeY = eyeY;
    this.pos.copy(spawnPos);
    this.yaw = spawnYaw;
    this.pitch = 0;
    this.look = new LookDrag(dom, { yaw: 1000, pitchMin: -1.05, pitchMax: 0.8 });
  }

  keyDown(ev: KeyboardEvent): void {
    if (ev.target && (ev.target as HTMLElement).tagName === "INPUT") return;
    const k = this.mapKey(ev.code);
    if (k) {
      this.keys[k] = true;
      if (ev.code.startsWith("Arrow")) ev.preventDefault();
    }
    if (ev.key === "Shift") this.run = true;
  }

  keyUp(ev: KeyboardEvent): void {
    const k = this.mapKey(ev.code);
    if (k) this.keys[k] = false;
    if (ev.key === "Shift") this.run = false;
  }

  blur(): void {
    this.keys = { fwd: false, back: false, left: false, right: false };
    this.run = false;
  }

  setKey(k: MoveKey, down: boolean): void {
    this.keys[k] = down;
  }

  reset(): void {
    this.pos.copy(this.spawnPos);
    this.yaw = this.spawnYaw;
    this.look?.reset();
    this.pitch = 0;
  }

  /** 切到自由行走时把游客放到指定位置（向导当前所在处） */
  teleport(pos: THREE.Vector3, yaw?: number): void {
    this.pos.x = pos.x;
    this.pos.z = pos.z;
    this.constrain();
    this.setLook(yaw ?? 0, 0);
  }

  setLook(yaw: number, pitch: number): void {
    this.yaw = yaw;
    this.pitch = pitch;
    if (this.look) {
      this.look.yaw = yaw;
      this.look.pitch = pitch;
    }
  }

  get lookYaw(): number {
    return this.look?.yaw ?? 0;
  }

  get lookPitch(): number {
    return this.look?.pitch ?? 0;
  }

  private mapKey(code: string): MoveKey | null {
    if (code === "KeyW" || code === "ArrowUp") return "fwd";
    if (code === "KeyS" || code === "ArrowDown") return "back";
    if (code === "KeyA" || code === "ArrowLeft") return "left";
    if (code === "KeyD" || code === "ArrowRight") return "right";
    return null;
  }

  private constrain(oldX = this.pos.x, oldZ = this.pos.z): void {
    const b = this.cfg.boundsCircle;
    const street = this.cfg.avenue;
    // 街道两侧与广场圆周的交点以北，沿街边滑动，避免被圆形边界拉回。
    if (street && b && this.pos.z < -Math.sqrt(b[2] ** 2 - street.halfWidth ** 2)) {
      constrainShop(this.pos, oldX, oldZ, street.halfWidth);
      this.pos.z = Math.max(street.endZ, this.pos.z);
    } else if (this.cfg.theme === "savanna" && this.pos.z > 11.2 && Math.abs(oldX) <= 1.55) {
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -1.55, 1.55);
      this.pos.z = Math.min(this.pos.z, 21.5);
    } else if (b) {
      const dx = this.pos.x - b[0];
      const dz = this.pos.z - b[1];
      const d = Math.hypot(dx, dz);
      if (d > b[2]) {
        this.pos.x = b[0] + (dx / d) * b[2];
        this.pos.z = b[1] + (dz / d) * b[2];
      }
    }
    if (this.cfg.theme === "ocean") {
      if (oldZ > 13.9) this.pos.x = THREE.MathUtils.clamp(this.pos.x, -3.99, 3.99);
      Object.assign(this.pos, constrainOcean(this.pos.x, this.pos.z));
    }
    const avoids: [number, number, number, number][] = [];
    if (this.cfg.avoid) avoids.push(this.cfg.avoid);
    if (this.cfg.avoids) avoids.push(...this.cfg.avoids);
    for (const a of avoids) {
      const [cx, cz, rx, rz] = a;
      const nx = (this.pos.x - cx) / rx;
      const nz = (this.pos.z - cz) / rz;
      const v = nx * nx + nz * nz;
      if (v < 1) {
        const s = 1 / Math.max(0.05, Math.sqrt(v));
        this.pos.x = cx + (this.pos.x - cx) * s;
        this.pos.z = cz + (this.pos.z - cz) * s;
      }
    }
  }

  applyCamera(dt: number, camera: THREE.PerspectiveCamera): void {
    // 行走
    const fwd = (this.keys.fwd ? 1 : 0) - (this.keys.back ? 1 : 0);
    const strafe = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
    const active = fwd !== 0 || strafe !== 0;
    this.moving += ((active ? 1 : 0) - this.moving) * Math.min(1, dt * 8);
    if (active) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      let dx = fx * fwd + rx * strafe;
      let dz = fz * fwd + rz * strafe;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const speed = (this.cfg.speed ?? 3.3) * (this.run ? 1.75 : 1);
      const { x, z } = this.pos;
      this.pos.x += dx * speed * dt;
      this.pos.z += dz * speed * dt;
      this.constrain(x, z);
      this.bobPhase += dt * speed * 2.1;
    }
    this.yaw = this.look?.yaw ?? 0;
    this.pitch = this.look?.pitch ?? 0;
    camera.position.set(this.pos.x, this.eyeY + Math.sin(this.bobPhase) * 0.032 * this.moving, this.pos.z);
    camera.rotation.set(this.pitch, this.yaw, 0);
  }

  dispose(): void {
    this.look?.dispose();
    this.look = null;
  }
}