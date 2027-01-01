/* 步行游览内部数据结构。 */
import type * as THREE from "three";
import type { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { HotspotConfig } from "../../core/types";

export type MoveKey = "fwd" | "back" | "left" | "right";

export interface FarmAnimal {
  pose?: (t: number, hop: number, attention: number, rest: number) => void;
  node: THREE.Object3D;
  base: THREE.Vector3;
  baseRotX: number;
  baseRotY: number;
  kind: string;
  phase: number;
  orbit?: { cx: number; cz: number; rx: number; rz: number; speed: number; dir: number };
}

export interface OrbitActor {
  node: THREE.Object3D;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  bob: number;
  speed: number;
  phase: number;
  dir: number;
  bank: number;
  wiggle?: number;
  fins?: { index: number; ray: boolean };
}

export interface BirdActor extends OrbitActor {
  wings: THREE.Object3D[];
  flapSpeed: number;
  flapPhase: number;
}

export interface SwayActor {
  node: THREE.Object3D;
  baseY: number;
  baseRotY: number;
  baseRotZ: number;
  amp: number;
  speed: number;
  phase: number;
}

export interface JellyActor {
  node: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
}

export interface BubbleState {
  points: THREE.Points;
  seeds: { x: number; z: number; y: number; speed: number; phase: number }[];
  arr: Float32Array;
  minY: number;
  maxY: number;
}

export interface SnowState {
  points: THREE.Points;
  seeds: { x: number; z: number; y: number; speed: number; phase: number }[];
  arr: Float32Array;
}

export interface HotspotEntry {
  cfg: HotspotConfig;
  pos: THREE.Vector3;
  obj: CSS2DObject;
  el: HTMLButtonElement;
}