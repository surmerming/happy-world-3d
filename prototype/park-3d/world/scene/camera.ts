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
  if (garden) {
    if (["carousel", "cheer_playland", "fossil_dig", "polar_teacups", "splash_pad", "kids_driving_school"].includes(id)) {
      dir.set(id === "carousel" ? -0.55 : 0.32, 0, 1);
      target.y = id === "carousel" ? 7 : 4;
    } else if (id === "underwater_restaurant") {
      target.set(-66, 4, 12);
      dir.set(.64, 0, 1);
    } else if (id === "forest") {
      target.set(53, 5, -84);
      dir.set(0.08, 0, 1);
    } else if (id === "cinema_5d") {
      dir.set(-0.28, 0, 1);
    } else if (id === "jungle_coaster") {
      target.set(121, 23, -64);
      dir.set(-0.28, 0, 1);
    } else if (id.endsWith("_theater") || id === "ocean_wonder" || id === "drop_tower") {
      dir.set(0.15, 0, 1);
      if (id === "drop_tower") target.y = 25;
    } else if (id === "river_rafting") {
      target.set(-102, 2, 3);
      dir.set(0.48, 0, 1);
    } else if (id === "gate") target.z = 127;
  }
  if (dir.lengthSq() < 1) dir.set(0, 0, 1);
  dir.normalize();
  // 设施体量普遍大于锚点半径，聚焦距离取 viewDistance 的 1.8 倍
  const dist =
    (garden && id === "river_rafting" ? 68 : garden && id === "carousel" ? 42 : garden && (id === "forest" || id === "cinema_5d" || id === "underwater_restaurant") ? 49 : (viewDistance ?? 68)) *
    (hero ? 1.7 : 1.8) *
    (compact ? Math.max(1.32, 0.76 / aspect) : 1);
  if (compact) {
    // Reserve the bottom of the screen for the facility sheet.
    target.addScaledVector(dir, dist * 0.18);
  }
  // 极地世界从正南略偏西平视，露出鲸鱼正脸、冰瀑与冰湖
  const polar = garden && id === "river_rafting" ? 0.83 : garden && (id === "carousel" || id === "cinema_5d") ? 1.085 : hero ? 1.06 : 0.93;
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