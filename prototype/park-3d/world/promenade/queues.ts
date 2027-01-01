import * as T from "three";
import { Model, pathData, v, ivory, gold, teal, rose, ink } from "../realm/kit";
import type { attendance } from "./attendance";

// Show a sample of each simulated line on the edge of the nearest footpath.
// The combined geometry for each guest is reused across all attractions.
export function queues(
  root: T.Group,
  anchors: Map<string, T.Vector3>,
  crowds: ReturnType<typeof attendance>,
  rail: T.Vector3[],
) {
  const candidates = pathData(root).flatMap((path) =>
    path.slice(1).flatMap(([x, y], i) => {
      const [a, b] = path[i],
        dx = x - a,
        dz = b - y,
        length = Math.hypot(dx, dz);
      if (length < 1) return [];
      const dir = v(dx, 0, dz).normalize();
      return Array.from({ length: Math.ceil(length) }, (_, k) => ({
        pos: v(a, 0.17, -b).addScaledVector(dir, k),
        dir,
      }));
    }),
  );
  // Reserve the entire line, including the overhang of an open umbrella.
  // Check connecting roads as well as the road on which the party waits.
  const used: T.Vector3[] = [];
  const track = new T.CatmullRomCurve3(rail, true).getSpacedPoints(1400);
  const paths = pathData(root).flat();
  const locations = Array.from(crowds.byId).flatMap(([id, site]) => {
    const target = anchors.get(id)!;
    const sorted = candidates
      .map((p) => ({ ...p, d: p.pos.distanceToSquared(target) }))
      .sort((a, b) => a.d - b.d);
    for (const { pos, dir } of sorted) {
      const side = v(dir.z, 0, -dir.x);
      if (side.dot(target.clone().sub(pos)) < 0) side.negate();
      for (const sign of [1, -1]) {
        const base = pos.clone().addScaledVector(side, sign * 2.47);
        const places = Array.from({ length: 4 }, (_, i) =>
          base.clone().addScaledVector(dir, (i - 1.5) * 1.18),
        );
        if (
          places.some(
            (p) =>
              paths.some(([x, b]) => (x - p.x) ** 2 + (b + p.z) ** 2 < 5.2) ||
              track.some((q) => p.distanceToSquared(q) < 10) ||
              used.some((q) => p.distanceToSquared(q) < 3),
          )
        )
          continue;
        used.push(...places);
        return [{ site, base, dir }];
      }
    }
    return [];
  });
  const people = new Model(),
    canopy = new Model(),
    lamp = new Model();
  for (const s of [-1, 1]) {
    people.drum(ink, s * 0.12, 0.3, 0, 0.09, 0.09, 0.6, 6);
    people.oval(ink, s * 0.12, 0.09, 0.045, 0.115, 0.1, 0.18);
    people.oval(0xffbc80, s * 0.3, 0.78, 0, 0.09, 0.27, 0.105);
    people.oval(ink, s * 0.1, 1.39, 0.25, 0.034);
  }
  people.drum(ivory, 0, 0.82, 0, 0.21, 0.29, 0.63, 8);
  people.oval(0xffcc96, 0, 1.37, 0, 0.29, 0.32, 0.29, 1);
  people.oval(0x593838, 0, 1.56, -0.035, 0.32, 0.22, 0.31, 1);
  people.oval(teal, 0, 0.89, -0.22, 0.2, 0.23, 0.12);
  canopy.drum(ink, 0.29, 1.5, 0.1, 0.025, 0.025, 1.5, 5);
  for (let j = 0; j < 8; j++)
    canopy.add(
      new T.CylinderGeometry(
        0.065,
        0.69,
        0.33,
        3,
        1,
        false,
        (j * Math.PI) / 4,
        Math.PI / 4,
      ),
      j % 2 ? rose : ivory,
      0.29,
      2.05,
      0.1,
    );
  lamp.oval(gold, -0.32, 0.62, 0.13, 0.127, 0.17, 0.12, 1);
  const pose = new T.Object3D();
  function batch(m: Model, name: string, lit = false) {
    const mat = lit
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshStandardMaterial({ vertexColors: true });
    const mesh = new T.InstancedMesh(
      m.mesh(mat).geometry,
      mat,
      locations.length * 4,
    );
    mesh.name = name;
    mesh.count = 0;
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  }
  const guests = batch(people, "Queue families"),
    umbrellas = batch(canopy, "Queue umbrellas"),
    lights = batch(lamp, "Queue lanterns", true);
  const colors = [0xffc4bc, 0xa5deff, 0xffe190, 0xbde7b0].map(
    (c) => new T.Color(c),
  );
  let last = -1,
    weather = "";
  return (t: number, rain: boolean, night: boolean) => {
    const mode = String(rain) + night;
    if (Math.floor(t) === last && mode === weather) return;
    last = Math.floor(t);
    weather = mode;
    let n = 0;
    for (const { site, base, dir } of locations)
      for (let i = 0; i < Math.min(4, site.people); i++) {
        pose.position.copy(base).addScaledVector(dir, (i - 1.5) * 1.18);
        pose.rotation.y = Math.atan2(-dir.x, -dir.z);
        pose.scale.setScalar(i % 2 ? 0.72 : 1);
        pose.updateMatrix();
        for (const mesh of [guests, umbrellas, lights])
          mesh.setMatrixAt(n, pose.matrix);
        guests.setColorAt(n, colors[i]);
        n++;
      }
    guests.count = n;
    umbrellas.count = rain ? n : 0;
    lights.count = night ? n : 0;
    if (guests.instanceColor) guests.instanceColor.needsUpdate = true;
    for (const mesh of [guests, umbrellas, lights])
      mesh.instanceMatrix.needsUpdate = true;
  };
}
