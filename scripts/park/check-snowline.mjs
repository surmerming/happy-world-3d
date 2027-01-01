import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = process.env.SNOWLINE_SHOTS ?? "docs/park-3d/v2/120/" + round;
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
    for (const [name, x, y, z, a, b, c] of [
      ["map", -86, 133, -88, -86, 0, -89],
      ["station", -80, 16, -70, -86, 3, -105],
      ["track", -104, 11, -110, -79, 4, -109],
      ["foot", -109, 26, -30, -92, 6, -91],
      ["pine", -124, 14, -58, -104, 6, -91],
      ["spring", -104, 11, -110, -79, 4, -109],
      ["autumn", -104, 11, -110, -79, 4, -109],
      ["winter", -104, 11, -110, -79, 4, -109],
      ["night", -109, 26, -30, -92, 6, -91],
    ]) {
      const result = await p.evaluate(
        async ([name, x, y, z, a, b, c]) => {
          const w = __park.world;
          w.setActive(false);
          w.setSunset(false, name === "night", false);
          w.sky.season = { spring: 0, autumn: 2, winter: 3 }[name] ?? 1;
          w.updateRides(8, 0);
          w.sky.update(8, -1);
          const cam = w.camera;
          cam.position.set(x, y, z);
          cam.lookAt(a, b, c);
          cam.fov = 52;
          cam.updateProjectionMatrix();
          w.treeLod?.update(cam);
          w.renderer.render(w.scene, cam);
          return {
            eye: cam.position.toArray(),
            triangles: w.renderer.info.render.triangles,
          };
        },
        [name, x, y, z, a, b, c],
      );
      report.push({ quality, name, ...result });
      await p.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 90,
      });
    }
    const firs = await p.evaluate(() => {
      const w = __park.world,
        get = (n) => w.scene.getObjectByName(n),
        r = new w.raycaster.constructor();
      r.ray.direction.set(0, -1, 0);
      const roads = JSON.parse(get("ENV__roads").userData.paths).flat();
      const rails = w.train.curve.getSpacedPoints(3200);
      return get("ENV__borderPlanting").userData.firs.map(
        ([x, y, z, h, snow]) => {
          r.ray.origin.set(x, 35, z);
          return {
            x,
            y,
            z,
            h,
            snow,
            base: r.intersectObject(get("ENV__terrain"))[0]?.point.y,
            road:
              Math.min(...roads.map(([a, b]) => Math.hypot(x - a, z + b))) -
              0.235 * h,
            rail:
              Math.min(...rails.map((q) => Math.hypot(x - q.x, z - q.z))) -
              0.235 * h,
          };
        },
      );
    });
    console.log(quality, firs.length);
    report.at(-1).firs = firs;
    assert.equal(firs.length,11);
    for (const tree of firs)
      assert.ok(
        Math.abs(tree.y - tree.base) < 0.01 && tree.road > 3 && tree.rail > 2.6,
        JSON.stringify(tree),
      );
    assert.deepEqual(errors, []);
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
