import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const output = "docs/park-3d/" + (process.argv[2] || "rail") + "/";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5234, hmr: false },
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
p.on("console", (m) => {
  if (m.text().startsWith("{")) console.log(m.text());
});
p.on("pageerror", (e) => errors.push(e.message));
try {
  if (process.env.PARK_GARDEN) {
    await p.route("**/garden.glb*", route => route.fulfill({path: process.env.PARK_GARDEN}));
  }
  await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await p.waitForFunction(() => window.__park?.world.train);
  await p.addStyleTag({
    content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
  });
  const { stops, hits } = await p.evaluate(async (queues) => {
    const { world: w } = __park,
      t = w.train;
    w.setActive(false);
    const T = await import("/node_modules/three/build/three.module.js");
    const top = new T.OrthographicCamera(-264, 264, 169, -161, 0.1, 700);
    top.position.set(0, 420, 0);
    top.lookAt(0, 0, 0);
    const camera = w.camera;
    if(queues){
      for(const site of w.crowds.byId.values())site.people=4
      w.sky.weather=1
      w.updateRides(3,0)
      if(w.scene.getObjectByName("Queue umbrellas").count!==148)throw Error("Missing umbrellas")
    }
    // Sweep train, roof camera and footpaths through the rendered meshes.
    // Grid buckets keep large terrain meshes out of unrelated corridor tests.
    w.scene.updateMatrixWorld(true);
    const cells = new Map(),
      local = new T.Triangle();
    function probe(x, z, r, lo, hi, kind, tangent) {
      const key = Math.floor(x / 5) * 1000 + Math.floor(z / 5);
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push({ x, z, r, lo, hi, kind, tangent });
    }
    for (let i = 0; i < 3200; i++) {
      const pt = t.curve.getPointAt(i / 3200),
        tangent = t.curve.getTangentAt(i / 3200);
      probe(pt.x, pt.z, 1.32, pt.y+.15, pt.y+4.15, "rail", tangent);
      probe(pt.x, pt.z, 0.52, pt.y+4.15, pt.y+5.95, "camera", tangent);
    }
    const paths = JSON.parse(
      w.scene.getObjectByName("ENV__roads").userData.paths,
    );
    for (const [k, path] of paths.entries())
      for (const [x, y] of path) {
        // The arched footbridge in meltwater.py rises above the creek.
        const dx = x + 55.8, dy = y - 50;
        const along = dx * Math.cos(2.6) + dy * Math.sin(2.6);
        const across = dy * Math.cos(2.6) - dx * Math.sin(2.6);
        const deck = Math.abs(along) <= 7 && Math.abs(across) < 2.6
          ? 0.405 + 1.13 * (1 - (along / 7) ** 2) : 0.156;
        // Use a cross section on the slope so the uphill planks do not count as walls.
        const axis = Math.abs(along) < 8 && Math.abs(across) < 2.6
          ? { x: Math.cos(2.6), z: -Math.sin(2.6) } : undefined;
        probe(x, -y, 0.82, deck + 0.354, deck + 2.264, "walk" + (k + 1), axis);
      }
    const tri = new T.Triangle(),
      box = new T.Box3(),
      hits = {};
    w.trees?.update(0);
    w.scene.traverseVisible((o) => {
      if (
        !o.isMesh ||
        (!o.isInstancedMesh &&
          !o.userData.poiId &&
          !/^(ENV__|POI__)/.test(o.name))
      )
        return;
      if (["ENV__roads", "ENV__guests"].includes(o.name)) return;
      if (o.isInstancedMesh) {
        const mat = new T.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, mat);
          scan(o, mat.premultiply(o.matrixWorld));
        }
      } else scan(o, o.matrixWorld);
    });
    function scan(o, transform) {
      const geom = o.geometry,
        idx = geom.index,
        attr = geom.attributes.position;
      const at = (out, i) =>
        out
          .fromBufferAttribute(attr, idx ? idx.getX(i) : i)
          .applyMatrix4(transform);
      for (let i = 0; i < (idx ? idx.count : attr.count); i += 3) {
        at(tri.a, i);
        at(tri.b, i + 1);
        at(tri.c, i + 2);
        const { a, b, c } = tri;
        if (Math.max(a.y, b.y, c.y) < -8.2 || Math.min(a.y, b.y, c.y) > 13.7)
          continue;
        const x0 = Math.floor((Math.min(a.x, b.x, c.x) - 1.6) / 5),
          x1 = Math.floor((Math.max(a.x, b.x, c.x) + 1.6) / 5);
        const z0 = Math.floor((Math.min(a.z, b.z, c.z) - 1.6) / 5),
          z1 = Math.floor((Math.max(a.z, b.z, c.z) + 1.6) / 5);
        for (let m = x0; m <= x1; m++)
          for (let n = z0; n <= z1; n++) {
            const items = cells.get(m * 1000 + n);
            if (!items) continue;
            for (const { x, z, r, lo, hi, kind, tangent } of items) {
              if (Math.min(a.y, b.y, c.y) > hi || Math.max(a.y, b.y, c.y) < lo)
                continue;
              if (tangent) {
                // Align the section to the track, including the inner face of curved platforms.
                const project = (v, q) =>
                  q.set(
                    (v.x - x) * tangent.z - (v.z - z) * tangent.x,
                    v.y,
                    (v.x - x) * tangent.x + (v.z - z) * tangent.z,
                  );
                project(a, local.a);
                project(b, local.b);
                project(c, local.c);
                box.min.set(-r, lo, -0.2);
                box.max.set(r, hi, 0.2);
                if (!box.intersectsTriangle(local)) continue;
              } else {
                box.min.set(x - r, lo, z - r);
                box.max.set(x + r, hi, z + r);
                if (!box.intersectsTriangle(tri)) continue;
              }
              const key =
                  kind + ":" + (o.name || o.userData.poiId || "landscaping"),
                prev = (hits[key] ??= []);
              if (!prev.some(([u, y]) => Math.hypot(u - x, y + z) < 4)) {
                prev.push([Math.round(x), Math.round(-z)]);
                console.log(JSON.stringify({ key, parent: o.parent.name, point: a.toArray(), origin: transform.elements.slice(12, 15) }));
              }
            }
          }
      }
    }
    console.log(JSON.stringify(hits));
    const stops = [];
    let prev = t.engine.position.clone();
    t.start();
    for (let i = 0; i < 4200 && stops.length < t.stationCount; i++) {
      t.update(0.05, camera);
      if (prev.distanceTo(t.engine.position) > 0.68)
        throw Error("Train position jumped");
      prev.copy(t.engine.position);
      if (t.getState().paused) {
        stops.push(t.getState().station.id);
        t.continueRide();
      }
    }
    window.draw = (id) => {
      t.camInit = false;
      if (id === "map") {
        w.renderer.render(w.scene, top);
        return;
      }
      if (["portal", "inside", "exit"].includes(id)) {
        const x = { portal: 4, inside: -29, exit: -48 }[id];
        let best = Infinity;
        for (let j = 0; j < 4000; j++) {
          const pt = t.curve.getPointAt(j / 4000);
          const d = Math.hypot(pt.x - x, pt.z + 132);
          if (d < best) {
            best = d;
            t.trainT = j / 4000;
          }
        }
        t.update(0, camera);
      } else {
        const station = t.stations.find((s) => s.station.id === id);
        t.trainT = station.t;
        t.update(0, camera);
        const mid = t.curve.getPointAt((1 + station.t - 11.4 / t.length) % 1);
        const side = t.curve
          .getTangentAt(station.t)
          .applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
        camera.fov = 50;
        camera.updateProjectionMatrix();
        camera.position.copy(mid).addScaledVector(side, -31);
        camera.position.y = 66;
        camera.lookAt(mid.addScaledVector(side, 23));
      }
      w.renderer.render(w.scene, camera);
    };
    return { stops, hits };
  },process.argv.includes("--queues"));
  console.log(stops);
  const expected = await p.evaluate(() =>
    __park.config.stations.map((s) => s.id),
  );
  assert.deepEqual(stops, [...expected.slice(1), expected[0]]);
  assert.match(await p.locator("#railLegend").textContent(), /8 站/);
  for (const id of ["map", "portal", "inside", "exit", ...stops]) {
    await p.evaluate((id) => draw(id), id);
    await p.screenshot({
      path: output + id + ".jpg",
      quality: 92,
    });
  }
  // Check the actual passenger controls and the disembarkation destination.
  await p.reload();
  await p.waitForFunction(() => window.__park?.world.train);
  await p.click("#trainBtn");
  for (const id of ["cinema_5d", "family_zone", "petting_zoo"]) {
    const stop = await p.evaluate(() => {
      const { train, camera } = __park.world;
      for (let i = 0; i < 1200 && !train.getState().paused; i++)
        train.update(0.05, camera);
      return train.getState().station?.id;
    });
    assert.equal(stop, id);
    if (id === "petting_zoo") break;
    await p.click("#rideContinue");
    if (id === "family_zone")
      assert.match(await p.innerText("#rideStatus"), /萌宠牧场站/);
  }
  assert.match(await p.innerText("#ridePrompt"), /萌宠牧场站/);
  await p.click("#viewToggle");
  await p.waitForTimeout(850);
  await p.screenshot({
    path: output + "petting-arrival.jpg",
    quality: 92,
  });
  await p.click("#rideGetOff");
  await p.waitForSelector("#detail.open");
  assert.match(await p.innerText("#detail"), /萌宠互动牧场/);
  await p.waitForFunction(() => !__park.world.tween);
  await p.screenshot({
    path: output + "petting-arrival-focus.jpg",
    quality: 92,
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(hits, {});
} finally {
  await browser.close();
  await server.close();
}
