import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as T from "three";
import {
  applyActors,
  actorSeeds,
  buildJumps,
} from "../../prototype/park-3d/interiors/show/choreography.ts";

const { interiors } = JSON.parse(
  readFileSync("prototype/park-3d/assets/facilities.json", "utf8"),
);
if (import.meta.main)
  for (const { show } of Object.values(interiors)) {
    if (!show || show.type === "lake") continue;
    const { type, duration, pool, waterY } = show;
    const actors = actorSeeds(type).map((seed, i) => {
      const node = new T.Object3D();
      node.name = "ACTOR__" + type + "_" + i;
      node.rotation.order = "YXZ";
      if (type === "sealion" && !i) node.userData.nose = new T.Vector3();
      return { ...seed, node, duration, radius: 0.8, baseY: waterY };
    });
    const jumps = buildJumps(type, waterY);
    assert.ok(jumps.length > 0);
    // Five points along the trunk approximate clearance, excluding fins and tail.
    const previous = actors.map((a) => a.node.position.clone());
    let clearance = Infinity,
      closest = Infinity,
      fastest = 0;
    let closestPair;
    for (let frame = 0; frame <= duration * 60; frame++) {
      const t = frame / 60;
      applyActors(type, pool, waterY, actors, jumps, t, true);
      const spines = actors.map(({ node }) =>
        [-1, -0.5, 0, 0.5, 1].map((z) =>
          new T.Vector3(0, 0, z * (type === "sealion" ? 0.64 : 1.08))
            .applyQuaternion(node.quaternion)
            .add(node.position),
        ),
      );
      actors.forEach(({ node }, i) => {
        if (frame)
          fastest = Math.max(
            fastest,
            node.position.distanceTo(previous[i]) * 60,
          );
        previous[i].copy(node.position);
        for (let j = 0; j < i; j++) {
          const d = node.position.distanceTo(actors[j].node.position);
          closest = Math.min(closest, d);
          const gap = Math.min(
            ...spines[i].flatMap((a) => spines[j].map((b) => a.distanceTo(b))),
          );
          if (gap < clearance) {
            clearance = gap;
            closestPair = i + "/" + j + " at " + t.toFixed(3);
          }
        }
      });
    }
    console.log(type, {
      jumps: jumps.length,
      closest,
      clearance,
      fastest,
      closestPair,
    });
    assert.ok(
      closest > 1.7 && clearance > 1.35,
      type + " swimmers overlap near " + closestPair,
    );
    assert.ok(fastest < 14, type + " abrupt motion " + fastest);
  }

// Run in the mounted theatre via check-tour. Read the actual, morphed atlas
// geometry, including flippers, in pool coordinates.
export function scanPool() {
  const { type, duration } = w.cfg;
  const [cx, cz, rx, rz] = w.pool;
  const worst = {};
  let t;
  function record(key, value, i) {
    if (!worst[key] || value < worst[key][0]) worst[key] = [value, t, i];
  }
  const actors = w.actors.map(({ node }) => {
    if (node.userData.animalModel !== type)
      throw Error("Missing atlas model " + type);
    const p = node.geometry.attributes.position;
    const m = node.geometry.morphAttributes.position[0];
    const data = new Float32Array(p.count * 6);
    for (let j = 0; j < p.count; j++) {
      for (let k = 0; k < 3; k++) {
        data[j * 6 + k] = p.getComponent(j, k);
        data[j * 6 + 3 + k] = m.getComponent(j, k) - data[j * 6 + k];
      }
    }
    // Including the maximum positive and negative morph bounds the whole stroke.
    let extent = 0;
    for (let j = 0; j < data.length; j += 6)
      for (const sign of [-1, 1])
        extent = Math.max(
          extent,
          Math.hypot(
            data[j] + sign * data[j + 3],
            data[j + 1] + sign * data[j + 4],
            data[j + 2] + sign * data[j + 5],
          ),
        );
    return { node, data, extent, points: new Float32Array(p.count * 3) };
  });
  const hoops = w.jumps.filter((j) => j.viaHoop).map((j) => j.viaHoop);
  // Cross-check the loaded Draco meshes against the analytical envelopes.
  // Cast a vertical line through the pool centre to catch an uncut apron.
  const radius = type === "sealion" ? 1.46 : 1.15;
  const torus = w.ctx.glb.getObjectByName("HOOP__set");
  for (const [hx, hy, hz] of hoops) {
    const sectors = new Set();
    torus.traverse((part) => {
      if (!part.isMesh) return;
      const p = part.geometry.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j) - hx,
          y = p.getY(j) - hy,
          z = p.getZ(j) - hz;
        if (Math.abs(Math.hypot(Math.hypot(x, y) - radius, z) - 0.14) < 0.006)
          sectors.add(Math.round((Math.atan2(y, x) * 13) / Math.PI));
      }
    });
    if (sectors.size < 26) throw Error("Hoop does not match jump cue " + hx);
  }
  let floor = -Infinity;
  const shell = w.ctx.glb.getObjectByName(
    "ENV__" + (type === "sealion" ? "sea_lion" : type) + "_theater",
  );
  shell.traverse((part) => {
    if (!part.isMesh) return;
    const {
      index,
      attributes: { position: p },
    } = part.geometry;
    for (let k = 0; k < index.count; k += 3) {
      const a = index.getX(k),
        b = index.getX(k + 1),
        c = index.getX(k + 2);
      const ax = p.getX(a),
        az = p.getZ(a),
        bx = p.getX(b) - ax,
        bz = p.getZ(b) - az,
        dx = p.getX(c) - ax,
        dz = p.getZ(c) - az;
      const det = bx * dz - bz * dx;
      if (Math.abs(det) < 1e-8) continue;
      const u = ((cx - ax) * dz - (cz - az) * dx) / det,
        v = ((cz - az) * bx - (cx - ax) * bz) / det;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = (1 - u - v) * p.getY(a) + u * p.getY(b) + v * p.getY(c);
      if (y < 0.3) floor = Math.max(floor, y);
    }
  });
  if (Math.abs(floor + 5.3) > 0.02) throw Error("Pool floor at " + floor);
  const start = type === "sealion" ? 1 : 0;
  const saved = { t: w.t, wrapped: w.wrapped, waitingTime: w.waitingTime };
  // Negative timestamps identify the 34 s pre-show scan at 15 Hz.
  for (let frame = -34 * 15; frame <= duration * 60; frame++) {
    t = frame < 0 ? frame / 15 : frame / 60;
    w.t = Math.max(0, t);
    w.wrapped = frame >= 0;
    w.waitingTime = frame < 0 ? -t : 0;
    if (frame < 0) w.poseSwimmers();
    else {
      for (const actor of w.actors) actor.waitingAngle = 0;
      w.applyActors(t);
    }
    for (let i = start; i < actors.length; i++) {
      const { node, data, points } = actors[i];
      node.updateMatrix();
      const a = node.matrix.elements,
        f = node.morphTargetInfluences[0];
      let edge = 0,
        bottom = Infinity,
        stage = Infinity,
        ring = Infinity;
      for (let j = 0, k = 0; j < data.length; j += 6) {
        const u = data[j] + f * data[j + 3],
          v = data[j + 1] + f * data[j + 4],
          s = data[j + 2] + f * data[j + 5];
        const x = (points[k++] = a[0] * u + a[4] * v + a[8] * s + a[12]);
        const y = (points[k++] = a[1] * u + a[5] * v + a[9] * s + a[13]);
        const z = (points[k++] = a[2] * u + a[6] * v + a[10] * s + a[14]);
        edge = Math.max(
          edge,
          ((x - cx) / (rx - 0.44)) ** 2 + ((z - cz) / (rz - 0.44)) ** 2,
        );
        bottom = Math.min(bottom, y);
        if (y > 0.8)
          for (const [hx, hy, hz] of hoops) {
            if (Math.abs(z - hz) < 0.35)
              ring = Math.min(
                ring,
                Math.sqrt(
                  (Math.sqrt((x - hx) ** 2 + (y - hy) ** 2) - radius) ** 2 +
                    (z - hz) ** 2,
                ) - 0.14,
              );
          }
        if (z < -4.5) {
          if (type === "dolphin")
            stage = Math.min(
              stage,
              Math.max(Math.abs(x) - 6, z + 12.05, -y, y - 1.1),
              Math.max(Math.abs(x) - 3.2, z + 11.05, 0.05 - y, y - 0.65),
            );
          if (type === "beluga")
            stage = Math.min(
              stage,
              Math.sqrt((x / 7) ** 2 + ((z + 13.7) / 2.45) ** 2) - 1,
            );
          if (type === "sealion")
            for (const [dx, dz, r, d, h, b] of [
              [-2.6, 7.4, 2.45, 1.64, 1.7, 0.55],
              [2.4, 7.6, 2.45, 1.68, 1.4, 0.45],
              [0, 7.6, 2.1, 2, 2, 1],
            ])
              stage = Math.min(
                stage,
                Math.sqrt(
                  ((x - dx) / r) ** 2 +
                    ((z + dz) / d) ** 2 +
                    ((y - b) / h) ** 2,
                ) - 1.07,
              );
        }
      }
      record("rim", 1 - Math.sqrt(edge), i);
      record("bottom", bottom, i);
      record("stage", stage, i);
      record("ring", ring, i);
      for (let j = start; j < i; j++) {
        const dir = node.position.clone().sub(actors[j].node.position);
        if (dir.length() > actors[i].extent + actors[j].extent + 0.2) continue;
        function project(p, n, sign) {
          let hi = -Infinity;
          for (let k = 0; k < p.length; k += 3)
            hi = Math.max(
              hi,
              sign * (p[k] * n.x + p[k + 1] * n.y + p[k + 2] * n.z),
            );
          return hi;
        }
        dir.normalize();
        let gap = -project(points, dir, -1) - project(actors[j].points, dir, 1);
        if (gap < 0.1) {
          // Try additional separating planes when the centre axis runs along a tail.
          for (const owner of [node, actors[j].node]) {
            for (const axis of [
              [0, 0, 1],
              [1, 0, 0],
              [0, 1, 0],
            ]) {
              const n = dir
                .clone()
                .fromArray(axis)
                .applyQuaternion(owner.quaternion);
              n.multiplyScalar(Math.sign(n.dot(dir)));
              for (const weight of [0, 0.5, 1]) {
                const normal = n
                  .clone()
                  .addScaledVector(dir, weight)
                  .normalize();
                gap = Math.max(
                  gap,
                  -project(points, normal, -1) -
                    project(actors[j].points, normal, 1),
                );
              }
            }
          }
        }
        record("plane", gap, i + "/" + j);
      }
    }
  }
  Object.assign(w, saved);
  w.poseSwimmers();
  return worst;
}
