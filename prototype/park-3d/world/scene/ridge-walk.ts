import { RIDGE_RISE } from "../garden/elevation";
import * as T from "three";
import { tr } from "../../locale";
import { pathHeight } from "../garden/ridge";

// The two lanes through the flower beds meet at the outer edge of the lookout.
export function ridgeWalk(start: string, deckRail: T.Group) {
  const points = [
    [-94, -134],
    [-94, -128],
    [-32, -128],
    [0, -128],
    [36, -128],
    [56, -128],
    [64, -128],
    [65, -117],
    [68, -109],
    [71, -117],
    [72, -128],
    [94, -128],
    [94, -134],
  ];
  const distances = [0];
  for (let i = 1; i < points.length; i++) {
    distances.push(
      distances[i - 1] +
        Math.hypot(
          points[i][0] - points[i - 1][0],
          points[i][1] - points[i - 1][1],
        ),
    );
  }
  const stops = [
    ["cable_west", distances[0], tr("松林站", "Pine")],
    ["ridge_bridge", distances[2], tr("玻璃吊桥", "Glass Bridge")],
    ["ridge_garden", distances[5] + 1, tr("云顶花园", "Sky Garden")],
    ["ridge_view", distances[8], tr("悬崖观景台", "Cliff Deck")],
    ["cable_east", distances[12], tr("樱花站", "Sakura")],
  ] as const;
  const last = distances[12];
  let distance = stops.find((s) => s[0] === start)![1],
    dir = start === "cable_east" ? -1 : 1;
  let azimuth = 0,
    reset = true;
  function sample(d: number) {
    const i = distances.findIndex((x, i) => i > 0 && d <= x);
    const t = (d - distances[i - 1]) / (distances[i] - distances[i - 1]);
    const x = T.MathUtils.lerp(points[i - 1][0], points[i][0], t);
    const z = T.MathUtils.lerp(points[i - 1][1], points[i][1], t);
    return new T.Vector3(x, pathHeight(x) + RIDGE_RISE + 1.82, z);
  }
  const walk = {
    paused: start.startsWith("ridge_"),
    get station() {
      return distance === 0
        ? "cable_west"
        : distance === last
          ? "cable_east"
          : null;
    },
    get nearGarden() {
      return distance >= distances[5] - 3;
    },
    get place() {
      if (distance < 9) return stops[0][2];
      if (distance > last - 9) return stops[4][2];
      if (Math.abs(distance - distances[8]) < 10) return stops[3][2];
      if (distance >= distances[5] && distance <= last - 20) return stops[2][2];
      if (distance >= distances[2] - 4 && distance <= distances[4])
        return stops[1][2];
      return tr("山间栈道", "Boardwalk");
    },
    board(skip = false) {
      if (!skip) return;
      const next =
        dir > 0
          ? stops.find((s) => s[1] > distance)
          : [...stops].reverse().find((s) => s[1] < distance);
      if (next) distance = next[1];
      if (walk.station) dir = distance === 0 ? 1 : -1;
      walk.paused = true;
      reset = true;
    },
    leave() {
      deckRail.visible = true;
    },
    seat(out: T.Vector3) {
      out.copy(sample(distance));
    },
    advance(dt: number) {
      if (!walk.paused) {
        const prev = distance;
        distance = T.MathUtils.clamp(distance + dir * dt * 3.3, 0, last);
        if (
          (prev - distances[8]) * (distance - distances[8]) <= 0 &&
          prev !== distances[8]
        ) {
          distance = distances[8];
          walk.paused = true;
        }
        if (walk.station) {
          walk.paused = true;
          dir *= -1;
        }
      }
      const pos = sample(distance),
        aim = sample(T.MathUtils.clamp(distance + dir * 4, 0, last));
      // Hide the near rail throughout the semicircular deck, from either direction.
      deckRail.visible = pos.z < -116;
      const deck = Math.abs(distance - distances[8]) < 1;
      const target = deck ? 2.42 : Math.atan2(pos.x - aim.x, pos.z - aim.z);
      const delta = target - azimuth;
      azimuth = reset
        ? target
        : azimuth +
          Math.atan2(Math.sin(delta), Math.cos(delta)) *
            (1 - Math.exp(-dt * 5));
      reset = false;
      return {
        azimuth,
        pitch: deck ? 0.045 : Math.atan2(aim.y - pos.y, 4) - 0.13,
      };
    },
  };
  return walk;
}
