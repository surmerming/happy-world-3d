/* 小火车轨道与站点：构建闭合 CatmullRom 曲线，并把站点投影到最近轨道弧长。 */
import * as THREE from "three";
import type { Station } from "../../core/types";

export interface StationStop {
  station: Station;
  t: number;
}

export interface TrainRoute {
  curve: THREE.CatmullRomCurve3;
  length: number;
  stations: StationStop[];
}

export function buildRoute(
  trackPoints: THREE.Vector3[],
  stations: Station[],
  stationPos: Map<string, THREE.Vector3>,
): TrainRoute {
  const curve = new THREE.CatmullRomCurve3(trackPoints, true, "centripetal");
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength();

  // 站点投影到轨道曲线（取最近采样点）
  const samples = 900;
  const stops = stations
    .map((station) => {
      const target = stationPos.get(station.id);
      let bestT = 0;
      let bestD = Infinity;
      if (target) {
        for (let i = 0; i < samples; i++) {
          const t = i / samples;
          const p = curve.getPointAt(t);
          const d = p.distanceToSquared(target);
          if (d < bestD) {
            bestD = d;
            bestT = t;
          }
        }
      }
      // 精调：在邻域再采样
      let fine = bestT;
      let fineD = bestD;
      for (let k = -20; k <= 20; k++) {
        const t = (((bestT + k * 0.0004) % 1) + 1) % 1;
        const p = curve.getPointAt(t);
        const d = p.distanceToSquared(target ?? p);
        if (target && d < fineD) {
          fineD = d;
          fine = t;
        }
      }
      return { station, t: fine };
    })
    .sort((a, b) => a.t - b.t);

  return { curve, length, stations: stops };
}