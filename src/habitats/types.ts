import type * as T from "three";

export type Habitat = {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Orbit offsets from the default composition, driven by drag and auto-rotate. */
  setOrbit(yaw: number, pitch: number): void;
  /** Advances every living detail (wind, water, panda, particles) to `time` seconds. */
  update(time: number): void;
  render(width: number, height: number, panelOpen: boolean): void;
  dolly(factor: number): void;
  resetZoom(): void;
  hit(clientX: number, clientY: number): boolean;
  dispose(): void;
};

export type HabitatBuilder = (renderer: T.WebGLRenderer) => Promise<Habitat>;