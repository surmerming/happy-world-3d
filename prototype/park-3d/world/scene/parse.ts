/* 解析 Blender 导出的外围 GLB 约定对象：POI / 锚点 / 轨道 / 湖面 / 植被散布。 */
import * as THREE from "three";
import { tuneMaterials } from "./environment";

export interface LakeInfo {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

export interface ExteriorParse {
  lakeMesh: THREE.Mesh | null;
  lakeData: LakeInfo | null;
  trackPoints: THREE.Vector3[];
  stationPos: Map<string, THREE.Vector3>;
  treeItems: number[][];
  propItems: number[][];
}

export function parseExterior(
  root: THREE.Group,
  poiObjects: THREE.Object3D[],
  anchors: Map<string, THREE.Vector3>,
): ExteriorParse {
  let lakeMesh: THREE.Mesh | null = null;
  let lakeData: LakeInfo | null = null;
  let trackPoints: THREE.Vector3[] = [];
  const stationPos = new Map<string, THREE.Vector3>();
  let treeItems: number[][] = [];
  let propItems: number[][] = [];

  root.traverse((obj) => {
    const name = obj.name;
    if (name === "ENV__bamboo") {
      obj.castShadow = true;
      obj.userData.poiId = "forest";
      poiObjects.push(obj);
    } else if (name.startsWith("ENV__tide") || name === "ENV__rapids" || name === "ENV__glazing") {
      obj.castShadow = true;
      poiObjects.push(obj);
    } else if (name.startsWith("POI__")) {
      // 多材质对象会被 GLTFLoader 拆成 Group + 子 Mesh（POI__x_1/_2），只按父级识别一次
      if (obj.userData.poiId) return;
      const id = name.slice(5);
      obj.traverse((child) => {
        child.userData.poiId = id;
        if ((child as THREE.Mesh).isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
        }
      });
      poiObjects.push(obj);
    } else if (name.startsWith("anchor_")) {
      anchors.set(name.slice("anchor_".length), obj.getWorldPosition(new THREE.Vector3()));
    } else if (name.startsWith("STATION__")) {
      stationPos.set(name.slice("STATION__".length), obj.getWorldPosition(new THREE.Vector3()));
    } else if (name.startsWith("TRACK__")) {
      try {
        const raw = JSON.parse(String(obj.userData.track_points ?? "[]")) as number[][];
        trackPoints = raw.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      } catch {
        trackPoints = [];
      }
      obj.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) c.castShadow = true;
      });
    } else if (name.startsWith("LAKE__")) {
      lakeMesh = obj as THREE.Mesh;
      try {
        lakeData = JSON.parse(String(obj.userData.lake ?? "{}"));
      } catch {
        lakeData = null;
      }
    } else if (name === "SCATTER__trees") {
      try {
        treeItems = JSON.parse(String(obj.userData.items ?? "[]"));
      } catch {
        treeItems = [];
      }
    } else if (name === "SCATTER__props") {
      try {
        propItems = JSON.parse(String(obj.userData.items ?? "[]"));
      } catch {
        propItems = [];
      }
    } else if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      m.castShadow = !name.startsWith("ENV__terrain") && !name.startsWith("LAKE__");
      m.receiveShadow = true;
      tuneMaterials(m);
    }
  });

  // 材质微调：让发光件更亮、顶点色材质更柔和
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) tuneMaterials(obj as THREE.Mesh);
  });

  return { lakeMesh, lakeData, trackPoints, stationPos, treeItems, propItems };
}