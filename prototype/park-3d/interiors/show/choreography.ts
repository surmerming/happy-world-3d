/* 剧场演出剧本与纯姿态函数：巡游、跃水、穿环、顶球、喷水、转圈与谢幕。 */
import * as THREE from "three";
import type { ShowConfig } from "../../core/types";

export type ShowType = ShowConfig["type"];
export type PoolRect = [number, number, number, number];

export interface JumpSpec {
  actor: number;
  at: number;
  dur: number;
  height: number;
  fromA?: number;
  toA?: number;
  viaHoop?: [number, number, number];
  span?: number;
  spin?: number;
}

export interface SwimActor {
  node: THREE.Object3D;
  a0: number;
  speed: number;
  dir: number;
  radius: number;
  baseY: number;
  homeYaw: number;
}

export interface SwimSeed {
  a0: number;
  speed: number;
  dir: number;
}

export function actorPrefix(type: ShowType): string {
  return type === "dolphin" ? "ACTOR__dolphin_" : type === "beluga" ? "ACTOR__beluga_" : "ACTOR__sealion_";
}

export function actorSeeds(type: ShowType): SwimSeed[] {
  if (type === "dolphin") {
    return [
      { a0: 0.2, speed: 0.52, dir: 1 },
      { a0: 1.9, speed: 0.46, dir: 1 },
      { a0: 3.5, speed: 0.55, dir: 1 },
      { a0: 5.0, speed: 0.48, dir: 1 },
    ];
  }
  if (type === "beluga") {
    return [
      { a0: 0.2, speed: 0.4, dir: 1 },
      { a0: 1.7, speed: 0.36, dir: 1 },
      { a0: 3.3, speed: 0.44, dir: 1 },
      { a0: 4.9, speed: 0.38, dir: 1 },
    ];
  }
  return [
    { a0: 0, speed: 0, dir: 1 },
    { a0: 1.4, speed: 0.44, dir: 1 },
    { a0: 4.2, speed: 0.4, dir: 1 },
  ];
}

export function buildJumps(type: ShowType): JumpSpec[] {
  if (type === "dolphin") {
    const hoop0: [number, number, number] = [-3.2, 3.0, -4.3];
    const hoop1: [number, number, number] = [3.2, 3.3, -4.3];
    return [
      { actor: 0, at: 6.0, dur: 2.5, height: 3.0, viaHoop: hoop0, span: 3.65 },
      { actor: 1, at: 9.2, dur: 2.5, height: 3.3, viaHoop: hoop1, span: 3.65 },
      { actor: 2, at: 12.6, dur: 2.2, height: 2.8, fromA: 0.6, toA: 1.9, spin: 1 },
      { actor: 3, at: 15.2, dur: 2.2, height: 2.6, fromA: 3.4, toA: 4.7, spin: 1 },
      { actor: 0, at: 18.6, dur: 2.3, height: 3.4, viaHoop: hoop1, span: 3.6 },
      { actor: 1, at: 22.4, dur: 2.1, height: 2.5, fromA: 4.9, toA: 5.9 },
      { actor: 0, at: 26.4, dur: 2.2, height: 3.1, fromA: 0.1, toA: 0.95, spin: 1 },
      { actor: 1, at: 27.8, dur: 2.2, height: 3.0, fromA: 2.2, toA: 3.05, spin: 1 },
      { actor: 2, at: 29.2, dur: 2.0, height: 2.6, fromA: 4.1, toA: 4.95 },
      { actor: 3, at: 30.6, dur: 2.0, height: 2.6, fromA: 5.5, toA: 6.3 },
      { actor: 0, at: 32.0, dur: 2.0, height: 2.8, fromA: 0.7, toA: 1.45 },
      { actor: 1, at: 33.1, dur: 1.8, height: 2.6, fromA: 3.0, toA: 3.85 },
    ];
  }
  if (type === "beluga") {
    return [
      // 同步跃水：左右对称的两只白鲸同时跃出水面
      { actor: 0, at: 5.6, dur: 2.4, height: 3.1, fromA: 0.6, toA: 1.95 },
      { actor: 1, at: 5.6, dur: 2.4, height: 3.1, fromA: Math.PI - 1.95, toA: Math.PI - 0.6 },
      { actor: 2, at: 6.5, dur: 2.2, height: 2.8, fromA: 2.7, toA: 3.9 },
      { actor: 3, at: 7.1, dur: 2.2, height: 2.8, fromA: 5.4, toA: 6.6 },
      // 高空触环
      { actor: 0, at: 17.8, dur: 2.4, height: 3.0, viaHoop: [-3.2, 3.1, -4.3], span: 3.65 },
      { actor: 1, at: 20.2, dur: 2.4, height: 3.3, viaHoop: [3.2, 3.4, -4.3], span: 3.65 },
      { actor: 2, at: 22.0, dur: 2.1, height: 2.8, fromA: 0.75, toA: 1.75 },
      // 双鲸共舞：两两镜像旋转跳
      { actor: 0, at: 24.2, dur: 2.4, height: 3.2, fromA: 0.95, toA: 1.62, spin: 1 },
      { actor: 1, at: 24.2, dur: 2.4, height: 3.2, fromA: Math.PI - 1.62, toA: Math.PI - 0.95, spin: 1 },
      { actor: 2, at: 25.3, dur: 2.0, height: 2.7, fromA: 3.0, toA: 3.8, spin: 1 },
      { actor: 3, at: 25.3, dur: 2.0, height: 2.7, fromA: 5.8, toA: 6.6, spin: 1 },
      { actor: 0, at: 27.6, dur: 2.1, height: 3.0, fromA: 0.45, toA: 1.3 },
      { actor: 1, at: 27.6, dur: 2.1, height: 3.0, fromA: Math.PI - 1.3, toA: Math.PI - 0.45 },
    ];
  }
  return [
    { actor: 1, at: 14.2, dur: 2.0, height: 2.7, viaHoop: [-5.9, 2.7, -3.84], span: 3.07 },
    { actor: 2, at: 16.6, dur: 2.0, height: 2.3, fromA: 0.7, toA: 1.8 },
    { actor: 1, at: 24.8, dur: 1.9, height: 2.4, fromA: 4.6, toA: 5.5 },
    { actor: 2, at: 26.4, dur: 2.0, height: 2.6, viaHoop: [-5.9, 2.7, -3.84], span: 3.07 },
    { actor: 1, at: 28.4, dur: 1.9, height: 2.2, fromA: 1.9, toA: 2.8 },
    { actor: 2, at: 30.2, dur: 1.9, height: 2.2, fromA: 3.6, toA: 4.5 },
    { actor: 1, at: 31.9, dur: 1.9, height: 2.4, fromA: 0.2, toA: 1.1 },
  ];
}

export function ellipsePoint(pool: PoolRect, a: number, factor: number, y: number): THREE.Vector3 {
  const [cx, cz, rx, rz] = pool;
  return new THREE.Vector3(cx + rx * factor * Math.cos(a), y, cz + rz * factor * Math.sin(a));
}

/** 解析跳跃轨迹在进度 p 处的位置与姿态角度 */
export function resolveJump(
  pool: PoolRect,
  waterY: number,
  j: JumpSpec,
): { p0: THREE.Vector3; p1: THREE.Vector3; apexY: number } {
  if (j.viaHoop) {
    const [hx, hy, hz] = j.viaHoop;
    const span = j.span ?? 4.0;
    return { p0: new THREE.Vector3(hx, waterY, hz + span), p1: new THREE.Vector3(hx, waterY, hz - span), apexY: hy };
  }
  const fromA = j.fromA ?? 0;
  const toA = j.toA ?? 1;
  const p0 = ellipsePoint(pool, fromA, 0.84, waterY);
  const p1 = ellipsePoint(pool, toA, 0.84, waterY);
  return { p0, p1, apexY: waterY + j.height };
}

/** 海豚/海狮/白鲸在池中巡游的基础姿态 */
export function swimPose(pool: PoolRect, waterY: number, actor: SwimActor, i: number, t: number): void {
  const ang = actor.a0 + t * actor.speed * actor.dir;
  const p = ellipsePoint(pool, ang, actor.radius, 0);
  const p2 = ellipsePoint(pool, ang + 0.06 * actor.dir, actor.radius, 0);
  const yaw = Math.atan2(-(p2.x - p.x), -(p2.z - p.z));
  const bob = Math.sin(t * 2.1 + i * 1.7);
  actor.node.position.set(p.x, actor.baseY + 0.02 + bob * 0.05, p.z);
  actor.node.rotation.set(-0.04 + bob * 0.03, yaw, Math.sin(t * 1.6 + i) * 0.08);
}

export function jumpPose(pool: PoolRect, waterY: number, j: JumpSpec, p: number, actorNode: THREE.Object3D): void {
  const { p0, p1, apexY } = resolveJump(pool, waterY, j);
  const x = p0.x + (p1.x - p0.x) * p;
  const z = p0.z + (p1.z - p0.z) * p;
  const rise = apexY - waterY;
  const y = waterY + rise * 4 * p * (1 - p);
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  const yaw = Math.atan2(-dx, -dz);
  const vh = Math.hypot(dx, dz) / j.dur;
  const vy = (rise * 4 * (1 - 2 * p)) / j.dur;
  const pitch = Math.atan2(vy, Math.max(0.4, vh));
  const roll = j.spin ? j.spin * Math.PI * 2 * p : 0;
  actorNode.position.set(x, y, z);
  actorNode.rotation.set(pitch, yaw, roll);
}

export function applyActors(
  type: ShowType,
  pool: PoolRect,
  waterY: number,
  actors: SwimActor[],
  jumps: JumpSpec[],
  t: number,
): void {
  const beluga = type === "beluga";
  actors.forEach((actor, i) => {
    const jump = jumps.find((j) => j.actor === i && t >= j.at && t < j.at + j.dur);
    if (type === "sealion" && i === 0) {
      // 海狮明星常驻中央假山舞台
      const wobble = Math.sin(t * 3.1) * 0.035;
      actor.node.position.set(0, 2.84 + Math.sin(t * 4.6) * 0.06, -7.32);
      actor.node.rotation.set(0.92 + wobble + Math.sin(t * 2.2) * 0.05, Math.PI + Math.sin(t * 1.3) * 0.08, 0);
      return;
    }
    if (jump) {
      jumpPose(pool, waterY, jump, (t - jump.at) / jump.dur, actor.node);
      return;
    }
    // Dive below the surface as the swimmer lines up with a hoop or returns to its circuit.
    const pass = jumps.find((j) => j.actor === i && j.viaHoop && t > j.at - 1.35 && t < j.at + j.dur + 1.35);
    if (pass) {
      const approaching = t < pass.at;
      const dt = approaching ? pass.at - t : t - pass.at - pass.dur;
      const mix = THREE.MathUtils.smoothstep(dt, 0, 1.35);
      swimPose(pool, waterY, actor, i, t);
      const pos = actor.node.position.clone();
      const rot = actor.node.quaternion.clone();
      jumpPose(pool, waterY, pass, approaching ? 0 : 1, actor.node);
      actor.node.position.lerp(pos, mix);
      actor.node.position.y -= 1.3 * Math.sin((Math.PI * dt) / 1.35);
      actor.node.quaternion.slerp(rot, mix);
      return;
    }
    if (beluga && t >= 11.6 && t < 17.6 && (i === 2 || i === 3)) {
      // 喷水绝技：两只白鲸立出水面，从喷气孔喷出高高的水柱
      const a = i === 2 ? 1.16 : Math.PI - 1.16;
      const p = ellipsePoint(pool, a, 0.82, waterY + 0.32 + Math.sin(t * 4.2 + i) * 0.07);
      actor.node.position.copy(p);
      actor.node.rotation.set(0.86 + Math.sin(t * 5.2 + i) * 0.05, Math.PI + (i === 2 ? -0.28 : 0.28), 0);
      return;
    }
    if (beluga && t >= 30.0) {
      // 挥手谢幕：四只白鲸排成一排立在水面，左右摇摆向观众致意
      const a = Math.PI / 2 + (i - 1.5) * 0.34;
      const p = ellipsePoint(pool, a, 0.8, waterY + 0.62 + Math.sin(t * 3.6 + i * 1.3) * 0.08);
      actor.node.position.copy(p);
      actor.node.rotation.set(
        0.92 + Math.sin(t * 2.4 + i) * 0.06,
        Math.PI + Math.sin(t * 2.0 + i * 1.7) * 0.42,
        Math.sin(t * 4.2 + i) * 0.16,
      );
      return;
    }
    if (type === "sealion" && t >= DANCE_START && t < DANCE_START + 2 * TURN_SECONDS) {
      // 转圈舞：一只立在水面旋转，一只摇摆挥手
      if (i === 1) {
        const u = (t - DANCE_START) / (2 * TURN_SECONDS);
        actor.node.position.set(3.4, waterY + 0.62 + Math.sin(t * 6) * 0.05, -2.2);
        actor.node.rotation.set(1.02, u * Math.PI * 4, 0);
      } else if (i === 2) {
        actor.node.position.set(-3.4, waterY + 0.56 + Math.sin(t * 5 + 1) * 0.05, -2.2);
        actor.node.rotation.set(0.96, Math.PI + Math.sin(t * 2.4) * 0.2, Math.sin(t * 6.5) * 0.18);
      } else {
        swimPose(pool, waterY, actor, i, t);
      }
      return;
    }
    swimPose(pool, waterY, actor, i, t);
  });
}

export const DANCE_START = 19.5;
export const TURN_SECONDS = 2.5;
export const DOLPHIN_HIT = 19.8;
export const SEALION_BALANCE = 7.5;

export function applyBall(
  type: ShowType,
  ball: THREE.Object3D | null,
  ballBase: THREE.Vector3,
  t: number,
  lead?: THREE.Object3D,
): void {
  if (!ball) return;
  ball.position.copy(ballBase);
  if (type === "dolphin") {
    const tHit = DOLPHIN_HIT;
    if (t >= tHit && t < tHit + 1.6) {
      const tt = t - tHit;
      const up = Math.max(0, 5.4 * tt - 4.9 * tt * tt);
      ball.position.y = ballBase.y + up;
      ball.rotation.x = tt * 6;
    }
  } else if (type === "sealion" && lead) {
    // Same parent, snout coordinates and scale as sea_lion in interior_actors.py.
    ball.position.set(0, 0.364, -1.257).multiplyScalar(1.25).applyQuaternion(lead.quaternion).add(lead.position);
    ball.position.y += 0.54 + 0.08;
    ball.rotation.y = Math.max(0, t - SEALION_BALANCE) * 1.8;
  }
}

/** 白鲸喷水幕次窗口与参与喷水的白鲸序号 */
export const SPOUT_WINDOW = { from: 11.9, to: 17.4 };
export const SPOUT_ACTORS = [2, 3];
