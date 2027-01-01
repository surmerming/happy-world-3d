import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const dir = "docs/park-3d/v2/125/" + (process.argv[2] ?? "retest/ride");
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5359 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  for (const [width, height, quality] of [
    [1440, 900, "high"],
    [390, 844, "low"],
  ]) {
    const touch = width === 390;
    const page = await browser.newPage({
      viewport: { width, height },
      hasTouch: touch,
      reducedMotion: touch ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    const press = (selector) =>
      touch ? page.tap(selector) : page.click(selector);
    await page.goto(
      server.resolvedUrls.local[0] + "?lang=zh&quality=" + quality,
    );
    await page.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await page.evaluate(() =>
      __park.selectFacility("river_rafting", { focus: true }),
    );
    await page.waitForFunction(() => !__park.world.tween);
    await press("#enterInterior");
    await page.waitForFunction(
      () =>
        __park.getInterior()?.controller?.path &&
        !__park.getInterior().approach,
    );
    await press('[data-act="start"]');
    await page.waitForFunction(
      () => __park.getInterior().controller.phase === "riding",
    );
    // Sample the actual moving camera and the boat in the production renderer.
    const stats = await page.evaluate(async () => {
      const c = __park.getInterior().controller,
        { camera, scene } = c.ctx;
      const ice = ["", "Ridge", "Crystals"].map((s) =>
        scene.getObjectByName("ENV__glacier" + s),
      );
      const ray = new __park.world.raycaster.constructor();
      const v = camera.position.clone();
      let frames = 0,
        inside = 0,
        hits = 0;
      const start = performance.now();
      while (c.carU * c.length < 26) {
        if (performance.now() - start > 30000) throw Error("No descent");
        await new Promise(requestAnimationFrame);
        frames++;
        if (c.carU * c.length >= 10) inside++;
        ray.set(camera.position, camera.getWorldDirection(v));
        ray.far = 5;
        if (ray.intersectObjects(ice, false).length) hits++;
      }
      return {
        frames,
        inside,
        hits,
        exitSpeed: c.carSpeed,
        reduced: c.reducedMotion.matches,
      };
    });
    assert.ok(stats.inside > 0 && stats.exitSpeed > 7);
    assert.equal(stats.hits, 0);
    assert.equal(stats.reduced, touch);
    for (const mode of ["front", "chase", "orbit", "seat"]) {
      await press('[data-act="view"]');
      assert.equal(
        await page.evaluate(() => __park.getInterior().controller.viewMode),
        mode,
      );
    }
    await press("[data-interior-exit]");
    await page.waitForFunction(
      () => !__park.getInterior() && !__park.world.tween,
    );
    assert.equal(await page.locator(".interior-canvas-host canvas").count(), 0);
    assert.deepEqual(errors, []);
    report.push({
      quality,
      width,
      height,
      ...stats,
      views: 4,
      exited: true,
      errors,
    });
    console.log(report.at(-1));
    await page.close();
  }
  writeFileSync(dir + "/ride.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.httpServer.close();
}
