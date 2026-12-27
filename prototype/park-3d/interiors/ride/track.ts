/* 轨道曲线加载与车厢编组定位（过山车 / 雨林漂流 / 驾校共用）。 */
import * as THREE from "three";
import { getNode } from "../common";
import { RidePath } from "./path";

export interface TrackCurve {
  curve: THREE.CatmullRomCurve3 | null;
  path: RidePath | null;
  length: number;
  maxY: number;
}

export function loadTrackCurve(glb: THREE.Group, name: string, bankMax = 0.34): TrackCurve {
  const track = getNode(glb, name);
  let pts: THREE.Vector3[] = [];
  try {
    const raw = JSON.parse(String(track?.userData.path ?? "[]")) as number[][];
    pts = raw.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  } catch {
    pts = [];
  }
  let curve: THREE.CatmullRomCurve3 | null = null;
  let path: RidePath | null = null;
  let length = 1;
  let maxY = 1;
  if (pts.length > 6) {
    curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
    curve.arcLengthDivisions = 2000;
    // 预烘等弧长采样表：车厢与镜头都从这张表取姿态，位置/朝向都是连续可导的
    path = RidePath.build(curve, bankMax);
    length = path.length;
    maxY = path.maxY;
  }
  return { curve, path, length, maxY };
}

/** 沿轨道弧长摆放车厢（姿态直接取采样表，已含平滑侧倾） */
export function placeCars(cars: THREE.Object3D[], path: RidePath | null, u: number, spacing: number): void {
  if (!path || !cars.length) return;
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  cars.forEach((car, i) => {
    const ui = (((u - (i * spacing) / path.length) % 1) + 1) % 1;
    path.sample(ui, p, q);
    car.position.copy(p);
    car.quaternion.copy(q);
  });
}
