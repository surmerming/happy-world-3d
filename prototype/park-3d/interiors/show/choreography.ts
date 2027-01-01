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
  waitingAngle?: number;
  duration: number;
  node: THREE.Object3D;
  a0: number;
  dir: number;
  radius: number;
  baseY: number;
}

export interface SwimSeed {
  a0: number;
  dir: number;
}

export function actorPrefix(type: ShowType): string {
  return type === "dolphin" ? "ACTOR__dolphin_" : type === "beluga" ? "ACTOR__beluga_" : "ACTOR__sealion_";
}

export function actorSeeds(type: ShowType): SwimSeed[] {
  if (type === "dolphin") {
    return [
      { a0: 4.8332, dir: 1 },
      { a0: 2.6583, dir: 1 },
      { a0: 1.0875, dir: 1 },
      { a0: 3.6249, dir: 1 },
    ];
  }
  if (type === "beluga") {
    return [
      { a0: 0, dir: 1 },
      { a0: 1.5708, dir: 1 },
      { a0: 2.6583, dir: 1 },
      { a0: 3.6249, dir: 1 },
    ];
  }
  return [
    { a0: 0, dir: 1 },
    { a0: 5.7596, dir: 1 },
    { a0: 2.7489, dir: 1 },
  ];
}

const gravity = 9.81;
export const ballRadius = 0.54;
export const ballSpot = [0, -1.6] as const;

// Keep the musical and observation cues at the apex. The waterline determines flight time.
export function buildJumps(type: ShowType, waterY: number): JumpSpec[] {
  return jumpCues(type).map(({ peak, ...jump }) => {
    const rise = jump.viaHoop ? jump.viaHoop[1] - waterY : jump.height;
    const dur = Math.sqrt((8 * rise) / gravity);
    return { ...jump, at: peak - dur / 2, dur };
  });
}

function jumpCues(type: ShowType): (Omit<JumpSpec, "at" | "dur"> & { peak: number })[] {
  if (type === "dolphin") {
    const hoop0: [number, number, number] = [-3.2, 3.0, -4.3];
    const hoop1: [number, number, number] = [3.2, 3.3, -4.3];
    return [
      { actor: 0, peak: 7.25, height: 3.0, viaHoop: hoop0, span: 3.65 },
      { actor: 1, peak: 10.45, height: 3.3, viaHoop: hoop1, span: 3.65 },
      { actor: 2, peak: 13.7, height: 2.8, fromA: 0.6, toA: 1.9, spin: 1 },
      { actor: 3, peak: 16.3, height: 2.6, fromA: 3.4, toA: 4.7, spin: 1 },
      { actor: 1, peak: 23.45, height: 2.5, fromA: 4.9, toA: 5.9 },
      { actor: 0, peak: 27.5, height: 3.1, fromA: 0.1, toA: 0.95, spin: 1 },
      { actor: 1, peak: 28.9, height: 3.0, fromA: 2.2, toA: 3.05, spin: 1 },
      { actor: 2, peak: 30.2, height: 2.6, fromA: 4.1, toA: 4.95 },
      { actor: 3, peak: 31.6, height: 2.6, fromA: 5.5, toA: 6.3 },
      { actor: 0, peak: 33.0, height: 2.8, fromA: 0.7, toA: 1.45 },
      { actor: 1, peak: 34.0, height: 2.6, fromA: 3.0, toA: 3.85 },
    ];
  }
  if (type === "beluga") {
    return [
      // 同步跃水：左右对称的两只白鲸同时跃出水面
      { actor: 0, peak: 6.8, height: 3.1, fromA: 0.6, toA: 1.27 },
      { actor: 1, peak: 6.8, height: 3.1, fromA: Math.PI - 1.27, toA: Math.PI - 0.6 },
      { actor: 2, peak: 7.6, height: 2.8, fromA: 3.05, toA: 4.29 },
      { actor: 3, peak: 8.2, height: 2.8, fromA: 5.4, toA: 6.6 },
      // 高空触环
      { actor: 0, peak: 19.0, height: 3.0, viaHoop: [-3.2, 3.1, -4.3], span: 3.65 },
      { actor: 1, peak: 21.4, height: 3.3, viaHoop: [3.2, 3.4, -4.3], span: 3.65 },
      { actor: 2, peak: 23.05, height: 2.8, fromA: 3.25, toA: 4.05 },
      // 双鲸共舞：两两镜像旋转跳
      { actor: 0, peak: 25.4, height: 3.2, fromA: 0.54, toA: 1.29, spin: 1 },
      { actor: 1, peak: 25.4, height: 3.2, fromA: Math.PI - 1.29, toA: Math.PI - 0.54, spin: 1 },
      { actor: 2, peak: 26.3, height: 2.7, fromA: 3.0, toA: 3.8, spin: 1 },
      { actor: 3, peak: 26.3, height: 2.7, fromA: 5.19, toA: 6.08, spin: 1 },
      { actor: 0, peak: 28.65, height: 3.0, fromA: 0.45, toA: 1.3 },
      { actor: 1, peak: 28.65, height: 3.0, fromA: Math.PI - 1.3, toA: Math.PI - 0.45 },
    ];
  }
  return [
    { actor: 1, peak: 15.2, height: 2.7, viaHoop: [-5.1, 2.7, -3.0], span: 2.43 },
    { actor: 2, peak: 17.6, height: 2.3, fromA: 0.7, toA: 1.8 },
    { actor: 1, peak: 25.75, height: 2.4, fromA: 2.25, toA: 1.36 },
    { actor: 2, peak: 27.4, height: 2.6, viaHoop: [-5.1, 2.7, -3.0], span: 2.43 },
    { actor: 1, peak: 29.35, height: 2.2, fromA: 1.9, toA: 2.8 },
    { actor: 2, peak: 31.15, height: 2.2, fromA: 0.45, toA: 1.28 },
    { actor: 1, peak: 32.85, height: 2.4, fromA: 0.2, toA: 1.1 },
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
  const reach = pool[2] < 10 ? 0.66 : 0.8;
  const p0 = ellipsePoint(pool, fromA, reach, waterY);
  const p1 = ellipsePoint(pool, toA, reach, waterY);
  return { p0, p1, apexY: waterY + j.height };
}

/** 海豚/海狮/白鲸在池中巡游的基础姿态 */
export function swimPose(pool: PoolRect, waterY: number, actor: SwimActor, i: number, t: number): void {
  // Whole laps prevent faster swimmers from catching up to the next animal.
  const phase = (2 * Math.PI * t) / actor.duration;
  const laps = actor.node.name.startsWith("ACTOR__dolphin") ? 3 : 2;
  const pulse = 0.13 * (Math.sin(phase * 3 + i) - Math.sin(i));
  const ang = actor.a0 + (actor.waitingAngle ?? 0) + (phase * laps + pulse) * actor.dir;
  const seaLion = actor.node.name.startsWith("ACTOR__sealion");
  const radius = seaLion ? 0.68 : actor.radius;
  const p = ellipsePoint(pool, ang, radius, 0);
  // Leave the rock stage clear along the far edge of the sea lion pool.
  const rz = seaLion ? 2.38 : pool[3] * actor.radius;
  if (seaLion) p.z = -2.05 + rz * Math.sin(ang);
  const yaw = Math.atan2(pool[2] * radius * Math.sin(ang) * actor.dir, -rz * Math.cos(ang) * actor.dir);
  const bob = Math.sin(phase * 12 + i * 1.7);
  actor.node.position.set(p.x, actor.baseY + 0.02 + bob * 0.05, p.z);
  actor.node.rotation.set(-0.04 + bob * 0.03, yaw, Math.sin(phase * 9 + i) * 0.08);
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
  wrapped = false,
): void {
  const beluga = type === "beluga";
  const approach = 1.85;
  actors.forEach((actor, i) => {
    const jump = jumps.find((j) => j.actor === i && t >= j.at && t < j.at + j.dur);
    if (type === "sealion" && i === 0) {
      if (actor.node.userData.nose) {
        actor.node.position.set(0, 3.08, -7.32);
        actor.node.rotation.set(0, Math.PI, 0);
        return;
      }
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
    let previous: JumpSpec | undefined;
    for (const j of jumps) if (j.actor === i && j.at + j.dur <= t) previous = j;
    const next = jumps.find((j) => j.actor === i && j.at > t);
    // A late dive may still be underwater when the next show starts.
    let eventTime = t;
    if (wrapped && !previous && t < approach) {
      eventTime += actor.duration;
      for (const j of jumps) if (j.actor === i) previous = j;
    }
    const since = previous ? eventTime - previous.at - previous.dur : Infinity;
    const until = next ? next.at - t : Infinity;
    // Link successive jumps directly when there is no time for a full circuit.
    if (previous && next && since + until <= 2 * approach) {
      const u = since / (since + until);
      jumpPose(pool, waterY, previous, 1, actor.node);
      const end = actor.node.position.clone();
      const rotation = actor.node.quaternion.clone();
      jumpPose(pool, waterY, next, 0, actor.node);
      const mix = 1 - THREE.MathUtils.smoothstep(u, 0, 1);
      actor.node.position.lerp(end, mix);
      actor.node.position.y -= 1.2 * Math.sin(Math.PI * u);
      actor.node.quaternion.slerp(rotation, mix);
      return;
    }
    swimPose(pool, waterY, actor, i, t);
    const blend = (amount: number, pose: () => void) => {
      const pos = actor.node.position.clone();
      const rot = actor.node.quaternion.clone();
      pose();
      actor.node.position.lerp(pos, 1 - amount);
      actor.node.quaternion.slerp(rot, 1 - amount);
    };
    if (type === "dolphin" && i === 0 && t > 17.5 && t < 23.2) {
      // Surface nose first under the floating ball and recoil after contact.
      const dt = t - DOLPHIN_HIT;
      const depth = Math.max(-0.86, (dt < 0 ? 6.8 : 5.9) * dt - 0.5 * gravity * dt * dt);
      const weight = THREE.MathUtils.smoothstep(t, 17.5, 19.55) * (1 - THREE.MathUtils.smoothstep(t, 21.1, 23.2));
      blend(weight, () => {
        actor.node.rotation.set(Math.PI / 2, Math.PI, 0);
        const nose = actor.node.userData.rostrum ?? new THREE.Vector3(0, 0, -1.65);
        actor.node.position
          .set(ballSpot[0], waterY + 0.15 - ballRadius + depth, ballSpot[1])
          .sub(nose.clone().applyQuaternion(actor.node.quaternion));
      });
    }
    if (beluga && t >= 10 && t < 19.3 && (i === 2 || i === 3))
      blend(THREE.MathUtils.smoothstep(t, 10, 11.9) * (1 - THREE.MathUtils.smoothstep(t, 17.4, 19.3)), () => {
        // 喷水绝技：两只白鲸立出水面，从喷气孔喷出高高的水柱
        const a = i === 2 ? 1.16 : Math.PI - 1.16;
        const p = ellipsePoint(pool, a, 0.77, waterY + 0.32 + Math.sin(t * 4.2 + i) * 0.07);
        actor.node.position.copy(p);
        actor.node.rotation.set(0.86 + Math.sin(t * 5.2 + i) * 0.05, Math.PI + (i === 2 ? -0.28 : 0.28), 0);
      });
    // The inner pair dive under the outer pair on their way into the bow.
    if (beluga && i >= 2 && t > 17.4 && t < 19.3)
      actor.node.position.y -= 3.18 * Math.sin((Math.PI * (t - 17.4)) / 1.9);
    const farewell =
      THREE.MathUtils.smoothstep(t, 29.7, 32.45) *
      (1 - THREE.MathUtils.smoothstep(t, actor.duration - 3.6, actor.duration));
    if (beluga && farewell > 0)
      blend(farewell, () => {
        // 挥手谢幕：四只白鲸排成一排立在水面，左右摇摆向观众致意
        const a = Math.PI / 2 + ([3, 0, 1, 2][i] - 1.5) * 0.43;
        const p = ellipsePoint(pool, a, 0.64, waterY + 0.36 + Math.sin(t * 3.6 + i * 1.3) * 0.08);
        actor.node.position.copy(p);
        actor.node.rotation.set(
          0.38 + Math.sin(t * 2.4 + i) * 0.12,
          Math.PI + Math.sin(t * 2.0 + i * 1.7) * 0.42,
          Math.sin(t * 4.2 + i) * 0.16,
        );
      });
    if (beluga && i >= 2 && farewell > 0) actor.node.position.y -= 2.3 * Math.sin(Math.PI * farewell);
    const danceEnd = DANCE_START + 2 * TURN_SECONDS;
    if (type === "sealion" && t > DANCE_START - 0.9 && t < danceEnd + 1.85)
      blend(
        THREE.MathUtils.smoothstep(t, DANCE_START - 0.9, DANCE_START) *
          (1 - THREE.MathUtils.smoothstep(t, danceEnd, danceEnd + 1.85)),
        () => {
          // 转圈舞：一只立在水面旋转，一只摇摆挥手
          if (i === 1) {
            const u = THREE.MathUtils.clamp((t - DANCE_START) / (2 * TURN_SECONDS), 0, 1);
            actor.node.position.set(3.4, waterY + 0.62 + Math.sin(t * 6) * 0.05, -2.2);
            actor.node.rotation.set(1.02, u * Math.PI * 4, 0);
          } else if (i === 2) {
            actor.node.position.set(-3.4, waterY + 0.56 + Math.sin(t * 5 + 1) * 0.05, -2.2);
            actor.node.rotation.set(0.96, Math.PI + Math.sin(t * 2.4) * 0.2, Math.sin(t * 6.5) * 0.18);
          } else {
            swimPose(pool, waterY, actor, i, t);
          }
        },
      );
    const pass = until < since ? next : previous;
    const dt = Math.min(until, since);
    if (pass && dt < approach) {
      blend(1 - THREE.MathUtils.smoothstep(dt, 0, approach), () =>
        jumpPose(pool, waterY, pass, until < since ? 0 : 1, actor.node),
      );
      actor.node.position.y -= 1.3 * Math.sin((Math.PI * dt) / approach);
    }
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
    ball.rotation.x = 0;
    if (t >= tHit) {
      const tt = t - tHit;
      const up = Math.max(0, 7.1 * tt - 0.5 * gravity * tt * tt);
      ball.position.y = ballBase.y + up;
      ball.rotation.x = Math.min(tt, 14.2 / gravity) * 6;
    }
  } else if (type === "sealion" && lead) {
    if (lead.userData.nose) {
      ball.position.copy(lead.userData.nose);
      if (lead instanceof THREE.Mesh && lead.userData.noseIndex !== undefined)
        lead.getVertexPosition(lead.userData.noseIndex, ball.position);
      ball.position.applyQuaternion(lead.quaternion).add(lead.position);
      ball.position.y += ballRadius;
    } else {
      ball.position.set(0, 0.364, -1.257).multiplyScalar(1.25).applyQuaternion(lead.quaternion).add(lead.position);
      ball.position.y += 0.62;
    }
    ball.rotation.y = Math.max(0, t - SEALION_BALANCE) * 1.8;
  }
}

/** 白鲸喷水幕次窗口与参与喷水的白鲸序号 */
export const SPOUT_WINDOW = { from: 11.9, to: 17.4 };
export const SPOUT_ACTORS = [2, 3];
