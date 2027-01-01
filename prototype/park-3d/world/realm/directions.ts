import * as T from "three";
import { v } from "./kit";

// Rasterise the same path centre samples as free walk. Only the entrance's
// connected component is eligible, including at the lake and the elevated rides.
export function directions(paths: T.Vector3[]) {
  const width = 461,
    size = width * 361;
  const key = (x: number, z: number) => (z + 180) * width + x + 230;
  const xOf = (i: number) => (i % width) - 230,
    zOf = (i: number) => Math.floor(i / width) - 180;
  const road = new Uint8Array(size),
    parent = new Int32Array(size).fill(-1);
  for (const p of paths)
    for (let z = Math.ceil(p.z - 2); z <= p.z + 2; z++)
      for (let x = Math.ceil(p.x - 2); x <= p.x + 2; x++)
        if ((x - p.x) ** 2 + (z - p.z) ** 2 < 4) road[key(x, z)] = 1;
  for (let z = -42; z < 142; z++)
    for (let x = -65; x <= 65; x++) {
      const radius = Math.hypot(x / 54, (z + 12) / 34);
      if (
        (Math.abs(x) < 10 && z >= 20) ||
        (radius > 0.97 && radius < 1.12 && z > -40)
      )
        road[key(x, z)] = 1;
      if (
        Math.hypot(x - 8, z - 78) < 4 ||
        (Math.abs(x + 9) < 3 && Math.abs(z - 51) < 3)
      )
        road[key(x, z)] = 0;
    }
  const start = key(0, 103),
    queue = [start];
  parent[start] = start;
  for (const i of queue)
    for (const step of [
      -width,
      1,
      -1,
      width,
      -width - 1,
      -width + 1,
      width - 1,
      width + 1,
    ]) {
      const n = i + step;
      if (!road[n] || parent[n] !== -1) continue;
      if (Math.abs(step) > 1 && Math.abs(step) !== width) {
        const dz = step < 0 ? -width : width;
        if (!road[i + dz] || !road[n - dz]) continue;
      }
      parent[n] = i;
      queue.push(n);
    }
  return (anchor: T.Vector3) => {
    const distance = (i: number) =>
      (xOf(i) - anchor.x) ** 2 + (zOf(i) - anchor.z) ** 2;
    let i = queue.reduce(
      (best, n) => (distance(n) < distance(best) ? n : best),
      start,
    );
    const points: T.Vector3[] = [];
    while (true) {
      points.push(v(xOf(i), 0, zOf(i)));
      if (i === start) break;
      i = parent[i];
    }
    // A moving average removes grid jitter at turns without cutting across plazas.
    points.reverse();
    return points.map((p, i) =>
      i === 0 || i === points.length - 1
        ? p
        : p
            .clone()
            .multiplyScalar(2)
            .add(points[i - 1])
            .add(points[i + 1])
            .multiplyScalar(0.25),
    );
  };
}

export function escort(
  points: T.Vector3[],
  target: T.Vector3,
  avatar: T.Mesh,
  camera: T.PerspectiveCamera,
) {
  const line = new T.CurvePath<T.Vector3>();
  for (let i = 1; i < points.length; i++)
    line.add(new T.LineCurve3(points[i - 1], points[i]));
  const length = line.getLength();
  let distance = 0;
  const look = v(0, 0, 0);
  return {
    length,
    update(dt: number) {
      distance = Math.min(length, distance + dt * 9);
      const point = line.getPoint(distance / length);
      const along =
        (point.x + 55.8) * Math.cos(2.6) - (point.z + 50) * Math.sin(2.6);
      point.y =
        Math.hypot(point.x + 55.8, point.z + 50) < 7
          ? 0.4 + 1.13 * (1 - (along / 7) ** 2)
          : 0.19;
      avatar.position.copy(point);
      const ahead = line.getPoint(Math.min(1, (distance + 5) / length));
      look
        .copy(ahead)
        .lerp(target, T.MathUtils.smoothstep(distance / length, 0.97, 1))
        .sub(point)
        .setY(0);
      if (look.lengthSq() < 0.001)
        look
          .copy(point)
          .sub(line.getPoint(Math.max(0, (distance - 2) / length)))
          .setY(0);
      look.normalize();
      avatar.rotation.y = Math.atan2(-look.x, -look.z);
      camera.position.copy(point).addScaledVector(look, -4.4);
      camera.position.y += 4.3;
      const arrival = T.MathUtils.smoothstep(
        distance,
        length - Math.min(12, length),
        length,
      );
      camera.position.y += arrival * 4;
      camera.lookAt(
        look
          .multiplyScalar(4)
          .add(point)
          .setY(point.y + 1)
          .lerp(target.clone().setY(Math.min(16, target.y * 0.52)), arrival),
      );
      return Math.ceil(length - distance);
    },
  };
}
