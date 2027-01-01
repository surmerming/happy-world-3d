import { RIDGE_RISE } from "../garden/elevation";
/* 镜头机位计算：竖屏总览自适应、设施聚焦机位、滚轮缩放。 */
import * as THREE from "three";
import { garden, gardenPose } from "../garden";

export const OVERVIEW_POS = new THREE.Vector3(0, 334, 430);
export const OVERVIEW_TARGET = new THREE.Vector3(0, 0, -4);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** 竖屏（如手机）下自动拉远总览机位，避免园区两侧被裁切 */
export function overviewPose(container: HTMLElement): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const aspect = container.clientWidth / Math.max(1, container.clientHeight);
  if (garden) return gardenPose(aspect);
  const k = aspect < 0.95 ? Math.min(1.22, 0.95 / Math.max(aspect, 0.35)) : 1;
  const pos = OVERVIEW_TARGET.clone().add(OVERVIEW_POS.clone().sub(OVERVIEW_TARGET).multiplyScalar(k));
  return { pos, target: OVERVIEW_TARGET.clone() };
}

export interface FocusPoseArgs {
  id: string;
  anchor: THREE.Vector3;
  viewDistance?: number;
  compact: boolean;
  aspect: number;
}

/** 聚焦到设施：依据设施相对园区中心的方向选择机位，镜头从外侧看向园区 */
export function focusPose(args: FocusPoseArgs): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const { id, anchor, viewDistance, compact, aspect } = args;
  if (id === "zipline" || id === "alpine_slide") {
    const zip = id === "zipline";
    const distance = Math.max(zip ? 82 : 108, (zip ? 76 : 105) / aspect);
    const target = new THREE.Vector3(zip ? 43 : 99, (zip ? 12 : 10) + RIDGE_RISE / 2 - (compact ? distance*.11 : 0), zip ? -100 : -103);
    if (!compact) target.x += distance*.15/aspect;
    return {target,pos:target.clone().addScaledVector(new THREE.Vector3(zip ? .56 : -.41, .65, .61),distance)};
  }
  if (id.startsWith("ridge_")) {
    const bridge = id === "ridge_bridge";
    const distance = bridge ? Math.max(108, 110 / aspect) : Math.max(61, 66 / aspect);
    const target = anchor.clone().setY((bridge ? 26 : 22) + RIDGE_RISE - (compact ? distance * .11 : 0));
    if (!compact) target.x += distance * .15 / aspect;
    const offset = bridge ? new THREE.Vector3(.82, .55, .32) : new THREE.Vector3(.34, .56, .76);
    return { target, pos: target.clone().addScaledVector(offset, distance) };
  }
  if (id.startsWith("cable_")) {
    const distance = Math.max(70, (compact ? 70 : 88) / aspect);
    const target = anchor.clone().setY(24 + RIDGE_RISE - (compact ? distance * .12 : 0));
    if (!compact) target.x += 14 / aspect;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(id === "cable_west" ? .32 : -.32, .34, .89), distance) };
  }
  if (id === "treehouse") {
    const distance = Math.max(97, (compact ? 93 : 128) / aspect);
    const target = new THREE.Vector3(174, 16, 3);
    if (compact) target.y -= distance * .095;
    else target.x += distance * .14 / aspect;
    return {target, pos: target.clone().addScaledVector(new THREE.Vector3(.045,.26,.965),distance)};
  }
  if (id === "lighthouse") {
    const distance = Math.max(compact ? 143 : 104, 94 / aspect);
    const target = anchor.clone().setY(20 - (compact ? distance * .153 : 0));
    if (!compact) target.x += distance * .16 / aspect;
    return { target, pos: target.clone().addScaledVector(compact ? new THREE.Vector3(.08, .47, .879) : new THREE.Vector3(.26, .32, .91), distance) };
  }
  if (id === "balloon") {
    const distance = compact ? Math.max(99, 34 / aspect) : 57;
    const target = anchor.clone().setY(compact ? 14 - distance * .14 : 14);
    if (!compact) target.x += 12 / aspect;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(.32, .29, .91), distance) };
  }
  if (id === "kitty") {
    const distance = Math.max(51, (compact ? 69 : 93) / aspect);
    const target = anchor.clone().setY(4 - (compact ? distance * .16 : 0));
    if (!compact) target.x += distance * .24 / aspect;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(.085, .56, .825), distance) };
  }
  if (id === "flower_wheel") {
    const target = new THREE.Vector3(-121, 16, 103);
    const distance = Math.max(152, (compact ? 234 : 316) / aspect);
    if (compact) target.y -= distance * .095;
    else target.x += 34 / aspect;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(.12, .46, .88), distance) };
  }
  if (garden && id === "tide_eye") {
    const distance = compact ? Math.max(161, 76 / aspect) : Math.max(101, 124 / aspect);
    const target = new THREE.Vector3(compact ? -4 : -4 + 14 / aspect, compact ? 57 - distance * .16 : 57, -85);
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(.14, .19, .972), distance) };
  }
  if (garden && id === "ocean_wonder") {
    // Keep the whole cascade above the bottom sheet on portrait phones.
    const distance = compact ? Math.max(320, 92 / aspect) : Math.max(138, 121 / aspect);
    const target = new THREE.Vector3(compact ? -1 : 24 / aspect, compact ? 32 - distance * .165 : 32, -63);
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(.075, .37, .926), distance) };
  }
  const hero = id === "polar_world";
  const targetY = hero ? (garden ? 26 : 11.0) : id === "cinema_5d" ? 8.5 : 4.5;
  const target = new THREE.Vector3(garden && hero ? -18 : anchor.x, targetY, anchor.z);
  // 部分设施有明确正立面：从入口/正立面一侧取景，避免只看到背面
  const dir =
    id === "polar_world"
      ? new THREE.Vector3(-0.24, 0, 1)
      : id === "cinema_5d"
        ? new THREE.Vector3(-0.86, 0, 0.5)
        : id === "petting_zoo"
          ? new THREE.Vector3(0.18, 0, 1)
          : new THREE.Vector3(anchor.x, 0, anchor.z + 8);
  if (garden && (id === "savanna" || id === "petting_zoo")) {
    const savanna = id === "savanna";
    const forward = savanna ? new THREE.Vector3(.84, .77, .46) : new THREE.Vector3(.53, .86, .82);
    const distance = compact ? Math.max(65, 48 / aspect) : 63;
    target.y = 3;
    if (compact) target.addScaledVector(forward, distance * .21).setY(0);
    else target.addScaledVector(new THREE.Vector3(forward.z, 0, -forward.x), 16 / aspect);
    return { target, pos: target.clone().addScaledVector(forward, distance) };
  }
  if (id === "savanna") {
    const distance = compact ? Math.max(25, 19 / aspect) : 28;
    target.y = compact ? 1 : 4;
    if (!compact) target.x -= 6 / aspect;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(-.26,.39,-1),distance) };
  }
  if (id === "center_lake") {
    // 标签偏在湖心东侧，聚焦时给右侧详情卡留出湖岸的宽度。
    target.set(0, 3, anchor.z);
    dir.set(0.32, 0, 1).normalize();
    if (!compact) target.addScaledVector(new THREE.Vector3(dir.z, 0, -dir.x), 45 / aspect);
  }
  if (id === "fossil_dig") {
    // 从南侧入口看向棚下，让骨架露在屋檐下方。
    if (garden) {
      // Look across the pit from the west side of the station canopy.
      const distance = compact ? 40 : 32;
      target.y = compact ? -2.4 : 2.25;
      target.x += compact ? 1.1 : 8.8 / aspect;
      return {target,pos:target.clone().addScaledVector(new THREE.Vector3(-.28,compact ? .18 : .074,1),distance)};
    }
    const scale = 0.62;
    target.y = 3 * scale;
    if (!compact) target.x += 13 * scale / aspect;
    const distance = scale * (compact ? Math.max(48, 39 / aspect) : 49);
    if (compact) target.y -= distance * 0.13;
    return { target, pos: target.clone().addScaledVector(new THREE.Vector3(0.24, 0.18, 1), distance) };
  }
  const walkPreview = id === "wetlands" || id === "forest" || id === "cheer_playland";
  if (walkPreview) dir.set(0.32, 0, 1);
  if (garden) {
    if (["carousel", "cheer_playland", "polar_teacups", "splash_pad", "kids_driving_school"].includes(id)) {
      dir.set(id === "carousel" ? -0.55 : 0.32, 0, 1);
      target.y = id === "carousel" ? 7 : 4;
    } else if (id === "underwater_restaurant") {
      target.set(-66, 4, 12);
      dir.set(.64, 0, 1);
    } else if (id === "forest") {
      target.set(anchor.x, 6, anchor.z + 3);
      dir.set(0.08, 0, 1);
    } else if (id === "cinema_5d") {
      dir.set(-0.28, 0, 1);
    } else if (id === "jungle_coaster") {
      target.set(121, 23, -64);
      dir.set(-0.28, 0, 1);
    } else if (id === "beluga_theater") {
      target.set(anchor.x, 8, anchor.z);
      dir.set(-.13, 0, 1);
      if (!compact) target.addScaledVector(new THREE.Vector3(1,0,.13),Math.min(16, 21/aspect));
    } else if (id.endsWith("_theater") || id === "ocean_wonder" || id === "drop_tower") {
      dir.set(0.15, 0, 1);
      if (id === "drop_tower") target.y = 25;
    } else if (id === "river_rafting") {
      target.set(compact ? -88 : -77, 8, -32);
      dir.set(-.85, 0, 1);
    } else if (id === "gate") target.z = 127;
  }
  if (dir.lengthSq() < 1) dir.set(0, 0, 1);
  dir.normalize();
  if (walkPreview && !compact) {
    // Keep the entrance and right-hand attractions clear of the detail panel.
    target.addScaledVector(new THREE.Vector3(dir.z, 0, -dir.x), 12 / aspect);
  }
  // 设施体量普遍大于锚点半径，聚焦距离取 viewDistance 的 1.8 倍
  const dist =
    (id === "cheer_playland" || id === "wetlands" ? 48 : garden && id === "beluga_theater" ? 42 : garden && id === "river_rafting" ? 75 : garden && id === "carousel" ? 42 : garden && (id === "forest" || id === "cinema_5d" || id === "underwater_restaurant") ? 49 : (viewDistance ?? 68)) *
    (hero ? 1.7 : 1.8) *
    (compact ? Math.max(1.32, 0.76 / aspect) : 1);
  if (compact) {
    // Reserve the bottom of the screen for the facility sheet.
    target.addScaledVector(dir, dist * 0.18);
  }
  // 极地世界从正南略偏西平视，露出潮汐之眼、冰瀑与冰湖
  const polar = garden && id === "beluga_theater" ? .81 : garden && id === "river_rafting" ? 0.83 : garden && (id === "carousel" || id === "cinema_5d") ? 1.085 : hero ? 1.06 : 0.93;
  const pos = new THREE.Vector3(
    target.x + dir.x * Math.sin(polar) * dist,
    target.y + Math.cos(polar) * dist,
    target.z + dir.z * Math.sin(polar) * dist,
  );
  return { pos, target };
}

/** 缩放按钮：沿视线方向推拉镜头 */
export function zoomCamera(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  min: number,
  max: number,
  factor: number,
): void {
  const offset = camera.position.clone().sub(target).multiplyScalar(factor);
  const dist = Math.max(min, Math.min(max, offset.length()));
  offset.setLength(dist);
  camera.position.copy(target).add(offset);
}