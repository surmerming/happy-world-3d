/* 内部场景控制器公共类型。 */
import type * as THREE from "three";
import type { InteriorConfig } from "../../core/types";

export interface InteriorContext {
  root: HTMLElement;
  content: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  glb: THREE.Group;
  cfg: InteriorConfig;
  baseUrl: string;
  exit: () => void;
}

export interface InteriorController {
  mount(ctx: InteriorContext): void | Promise<void>;
  update(dt: number, time: number): void;
  resize?(w: number, h: number): void;
  dispose(): void;
}