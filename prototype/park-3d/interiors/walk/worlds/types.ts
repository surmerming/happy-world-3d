/* 新步行主题（入口广场 / 餐厅 / 森林 / 戏水 / 儿童乐园 / 考古 / 服务中心）世界模块接口。 */
import type * as THREE from "three";

export { rootNodes } from "../../common";

export interface WalkThemeWorld {
  setup(scene: THREE.Scene, glb: THREE.Group): void;
  update(dt: number, time: number, actionUntil: Map<string, number>): void;
  /** 点击讲解卡互动按钮时的粒子/镜头反馈 */
  trigger(id: string, pos: THREE.Vector3): void;
  seek?(time:number):void;
  dispose(): void;
}

/** 是否有任意讲解卡正在播放互动动画 */
export function isActing(actionUntil: Map<string, number>, time: number): boolean {
  for (const until of actionUntil.values()) if (until > time) return true;
  return false;
}