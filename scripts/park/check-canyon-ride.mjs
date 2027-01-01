import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const dir = "docs/park-3d/v2/135/" + (process.argv[2] ?? "retest/coaster");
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
      __park.selectFacility("jungle_coaster", { focus: true }),
    );
    await page.waitForFunction(() => !__park.world.tween);
    await press("#extraRide");
    assert.equal(await page.getAttribute("body", "data-exp"), "coaster");
    const stats = await page.evaluate(async () => {
      const w = __park.world,
        cam = w.camera,
        fire = w.scene.getObjectByName("Dragon breath"),
        car = w.scene.getObjectByName("RIDE__car");
      const ray = new w.raycaster.constructor(),
        dir = cam.position.clone();
      const jaw = dir.clone().set(119.067, 42.934, -83.018);
      const obstacles = ["ENV__canyon", "Canyon eyes", "ENV__lava"].map((n) =>
        w.scene.getObjectByName(n),
      );
      let frames = 0,
        hits = 0,
        lit = 0,
        near = 0,
        shot;
      let passes = 0,
        inside = false,
        away = 0,
        travel = 0;
      const previous = car.position.clone();
      const start = performance.now();
      while (performance.now() - start < 85000) {
        await new Promise(requestAnimationFrame);
        frames++;
        const d = car.position.distanceTo(jaw);
        travel += previous.distanceTo(car.position);
        previous.copy(car.position);
        if (d > 20 && fire.visible) away++;
        if (d < 5 && !inside) {
          passes++;
          inside = true;
        }
        if (d < 20) {
          near++;
          if (fire.visible) lit++;
          ray.set(cam.position, cam.getWorldDirection(dir));
          ray.far = 4;
          if (
            ray.intersectObjects(
              fire.visible ? [...obstacles, fire] : obstacles,
              false,
            ).length
          )
            hits++;
          if (!shot && d < 9) {
            w.renderer.render(w.scene, cam);
            shot = w.renderer.domElement.toDataURL("image/jpeg", 0.91);
          }
        } else {
          inside = false;
          if (passes >= 3) break;
        }
      }
      return { frames, hits, lit, near, shot, passes, travel, away };
    });
    const { shot, ...sample } = stats;
    console.log(quality, sample);
    assert.ok(shot);
    writeFileSync(
      dir + "/" + quality + ".jpg",
      Buffer.from(shot.split(",")[1], "base64"),
    );
    await press("#endExp");
    assert.notEqual(await page.getAttribute("body", "data-exp"), "coaster");
    report.push({ width, height, quality, ...sample, errors });
    writeFileSync(dir + "/ride.json", JSON.stringify(report, null, 2));
    assert.deepEqual(errors, []);
    assert.equal(sample.passes, 3);
    assert.equal(sample.away, 0);
    assert.equal(sample.hits, 0);
    assert.equal(sample.lit > 0, !touch);
    await page.close();
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
