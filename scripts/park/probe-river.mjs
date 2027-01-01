import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5358, hmr: false },
  logLevel: "error",
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 200));
    }
  });
  await p.goto(server.resolvedUrls.local[0] + "?quality=low");
  await p.waitForFunction(() => window.__park?.world.train, null, {
    timeout: 90000,
  });
  const report = [];
  for (const level of [0, 0.24])
    report.push(
      await p.evaluate(
        async ([level, PORTRAIT]) => {
          const w = __park.world,
            T = await import("/node_modules/three/build/three.module.js"),
            { boat } = await import("/prototype/park-3d/world/realm/river.ts");
          w.setActive(false);
          const dock = w.scene.getObjectByName("Bay landing");
          dock.position.y = -4.65 + 0.39 + level;
          dock.userData.align(dock.position.y);
          w.scene.updateMatrixWorld(true);
          const cam = w.camera.clone(),
            scene = new T.Scene();
          scene.userData.hydro = {
            level,
            flow: level ? [3.5, 3.5, 7] : [2, 2, 4],
          };
          cam.aspect = PORTRAIT ? 390 / 844 : 1440 / 900;
          const ferry = boat(scene, cam),
            samples = [],
            hits = {};
          const add = (point, r, label) => samples.push({ point, r, label });
          const ends = [],
            sightlines = [];
          const ray = new T.Raycaster();
          const targets = [];
          w.scene.traverseVisible((o) => {
            if (
              !o.isMesh ||
              o.isInstancedMesh ||
              /^Estuary [012]|Drifting blossom/.test(o.name)
            )
              return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const box = o.geometry.boundingBox
              .clone()
              .applyMatrix4(o.matrixWorld);
            if (
              box.max.x >= -203 &&
              box.min.x <= -174 &&
              box.max.z >= 40 &&
              box.min.z <= 53 &&
              box.max.y >= -5 &&
              box.min.y <= 6
            )
              targets.push(o);
          });
          for (const route of [0, 1])
            for (const steer of [-1, 0, 1]) {
              ferry.reset(route);
              const ship = ferry.ship;
              for (let i = 0; i < 400; i++) {
                ferry.update(0.05, i * 0.05, steer);
                ship.updateMatrixWorld();
                add(cam.position.clone(), 0.35, "camera");
                if (ship.position.x < -184) {
                  const eye = cam.position;
                  for (const z of [-0.9, 0, 1.65]) {
                    const aim = new T.Vector3(
                      0,
                      z > 1 ? 1.94 : 0.7,
                      z,
                    ).applyMatrix4(ship.matrixWorld);
                    ray.far = eye.distanceTo(aim);
                    ray.set(eye, aim.sub(eye).normalize());
                    const hit = ray.intersectObjects(targets, false)[0];
                    if (hit)
                      hits[hit.object.name + " sight"] ??= hit.point.toArray();
                  }
                  sightlines.push(eye.toArray());
                }
                for (const [z, y, r] of [
                  [0, 0.38, 0.97],
                  [-1, 0.38, 0.72],
                  [1, 0.38, 0.72],
                  [1.6, 1.35, 0.37],
                  [1.7, 2, 0.38],
                ])
                  add(
                    new T.Vector3(0, y, z).applyMatrix4(ship.matrixWorld),
                    r,
                    "boat",
                  );
                if (ship.position.x < -199) {
                  ends.push(i);
                  break;
                }
              }
            }
          const a = new T.Triangle(),
            q = new T.Vector3(),
            bounds = new T.Box3();
          w.scene.traverseVisible((o) => {
            if (
              !o.isMesh ||
              o.isInstancedMesh ||
              /^Estuary|Drifting blossom/.test(o.name)
            )
              return;
            const g = o.geometry,
              p = g.attributes.position,
              index = g.index;
            if (!p) return;
            const point = (v, i) =>
              v
                .fromBufferAttribute(p, index ? index.getX(i) : i)
                .applyMatrix4(o.matrixWorld);
            for (let i = 0; i < (index?.count ?? p.count); i += 3) {
              point(a.a, i);
              point(a.b, i + 1);
              point(a.c, i + 2);
              bounds.setFromPoints([a.a, a.b, a.c]);
              if (
                bounds.min.y > (PORTRAIT ? 6 : -0.45) ||
                bounds.max.y < -5.4 ||
                bounds.min.x > -119 ||
                bounds.max.x < -203 ||
                bounds.max.z < 30 ||
                bounds.min.z > 60
              )
                continue;
              bounds.expandByScalar(1);
              for (const { point: p, r, label } of samples) {
                if (!bounds.containsPoint(p)) continue;
                a.closestPointToPoint(p, q);
                if (q.distanceToSquared(p) < r * r)
                  hits[o.name + " " + label] ??= q.toArray();
              }
            }
          });
          return {
            level,
            aspect: cam.aspect,
            views: sightlines.length,
            rays: 3 * sightlines.length,
            ends,
            samples: samples.length,
            hits,
          };
        },
        [level, process.argv.includes("--portrait")],
      ),
    );
  console.log(report);
  for (const r of report) {
    assert.equal(r.ends.length, 6);
    assert.ok(r.views > 200);
    assert.deepEqual(r.hits, {});
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    process.argv[2] ?? "docs/park-3d/v2/97/clearance.json",
    JSON.stringify(report, null, 2),
  );
} finally {
  await b.close();
  await server.close();
}
