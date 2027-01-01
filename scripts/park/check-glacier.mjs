import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/125/" + round;
mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  for (const quality of round === "before"
    ? ["high"]
    : ["high", "medium", "low"]) {
    const p = await browser.newPage({
      viewport: { width: 960, height: 600 },
      reducedMotion: quality === "low" ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(
      server.resolvedUrls.local[0] + "?quality=" + quality + "&lang=zh",
    );
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
    });
    const save = (name, data) =>
      writeFileSync(
        dir + "/" + quality + "-" + name + ".jpg",
        Buffer.from(data.split(",")[1], "base64"),
      );
    for (const name of ["ridge", "mouth", "night"]) {
      save(
        name,
        await p.evaluate((name) => {
          const w = __park.world,
            cam = w.camera;
          w.setActive(false);
          w.setSunset(false, name === "night", false);
          w.updateRides(8, 0);
          w.sky.update(8, -1);
          cam.position.set(
            ...(name === "ridge" ? [-110, 54, -32] : [-81, 19, -33]),
          );
          cam.lookAt(-68, 19, -58);
          cam.fov = 52;
          cam.updateProjectionMatrix();
          w.treeLod?.update(cam);
          w.renderer.render(w.scene, cam);
          return w.renderer.domElement.toDataURL("image/jpeg", 0.92);
        }, name),
      );
    }
    await p.evaluate(() => {
      __park.world.setActive(true);
      __park.world.setSunset(false, false, false);
      __park.selectFacility("river_rafting");
    });
    await p.waitForFunction(() => !__park.world.tween);
    await p.evaluate(() => document.querySelector("#enterInterior").click());
    await p.waitForFunction(
      () =>
        __park.getInterior()?.controller?.path &&
        !__park.getInterior().approach,
    );
    await p.evaluate(() => __park.getInterior().controller.startRide());
    await p.waitForFunction(
      () => __park.getInterior().controller.phase === "riding",
    );
    const { shots, ...stats } = await p.evaluate(async () => {
      const T = await import("/node_modules/three/build/three.module.js");
      const c = __park.getInterior().controller,
        { camera, scene, renderer, glb } = c.ctx;
      const shots = {};
      const ice = scene.getObjectByName("ENV__glacier");
      scene.updateMatrixWorld(true);
      const meshes = [];
      scene.traverseVisible((o) => {
        if (o.isMesh && o.name.startsWith("ENV__glacier")) meshes.push(o);
      });
      const ray = new T.Raycaster(),
        hits = [];
      const distances = {};
      let clearance = 100;
      const pos = new T.Vector3(),
        near = pos.clone(),
        tri = new T.Triangle();
      const samples = [];
      for (let d = 0; d < c.length; d += 0.25) {
        c.path.sample(d / c.length, pos);
        pos.y += 1.25;
        samples.push(pos.clone());
      }
      for (const mesh of meshes) {
        const a = mesh.geometry.attributes.position;
        let min = Infinity;
        for (let j = 0; j < a.count; j += 3) {
          [tri.a, tri.b, tri.c].forEach((v, k) =>
            v.fromBufferAttribute(a, j + k).applyMatrix4(mesh.matrixWorld),
          );
          for (const pos of samples) {
            min = Math.min(
              min,
              tri.closestPointToPoint(pos, near).distanceTo(pos),
            );
          }
        }
        distances[mesh.name] = min;
        clearance = Math.min(clearance, min);
      }
      for (const mode of ["seat", "front", "chase"]) {
        c.viewMode = mode;
        c.chaseInit = false;
        for (let i = 0; i <= 200; i++) {
          const d = i / 4;
          c.carU = d / c.length;
          c.placeCars(c.carU);
          glb.updateMatrixWorld(true);
          c.applyTrackView(1 / 40, i / 40);
          ray.set(camera.position, camera.getWorldDirection(pos));
          ray.far =
            mode === "chase"
              ? camera.position.distanceTo(c.cars[0].position)
              : 5;
          if (ray.intersectObjects(meshes, false).length) hits.push([mode, d]);
          if (
            (mode === "seat"
              ? [6, 14, 23]
              : mode === "front"
                ? [11]
                : [21, 33]
            ).includes(d)
          ) {
            renderer.render(scene, camera);
            shots[mode + d] = renderer.domElement.toDataURL("image/jpeg", 0.92);
          }
        }
      }
      return {
        shots,
        ice: !!ice,
        hits,
        clearance,
        distances,
        samples: samples.length,
        triangles: meshes.map((m) => m.geometry.attributes.position.count / 3),
        reduced: c.reducedMotion.matches,
      };
    });
    for (const [name, data] of Object.entries(shots)) save(name, data);
    console.log(quality, stats);
    report.push({ quality, ...stats });
    assert.deepEqual(errors, []);
    if (round !== "before") {
      assert.ok(stats.ice && stats.clearance > 3.4);
      assert.deepEqual(stats.hits, []);
      assert.equal(stats.reduced, quality === "low");
      assert.equal(stats.triangles.length, 3);
    }
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
