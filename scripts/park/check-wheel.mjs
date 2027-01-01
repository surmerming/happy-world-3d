import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 840 },
      hasTouch: mobile,
      reducedMotion: process.argv.includes("--reduce") ? "reduce" : "no-preference",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      server.resolvedUrls.local[0] +
        "?quality=low&lang=" +
        (mobile ? "en" : "zh"),
    );
    await page.waitForFunction(() => window.__park?.world.train);
    if (process.argv.includes("--reduce")) {
      await page.waitForFunction(() => loading.classList.contains("done"));
      const sample = () => page.evaluate(() => {
        const w = __park.world;
        const u = w.scene.getObjectByName("Cherry lake").material.uniforms;
        return { elapsed:w.time, clock:u.time.value, rotation:u.rotation.value, fish:u.koi.value.map(f => f.toArray()) };
      });
      const { elapsed, ...before } = await sample();
      await page.waitForTimeout(900);
      const { elapsed: end, ...after } = await sample();
      assert.ok(end > elapsed);
      assert.equal(before.clock, 0);
      assert.deepEqual(after, before);
      console.log("Reduced motion", elapsed, end, after);
    }
    if (mobile)
      await page.evaluate(() =>
        __park.selectFacility("flower_wheel", { focus: true }),
      );
    else await page.click(".poi-label[data-id=flower_wheel]");
    await page.click("#boardWheel", { timeout: 6000 });
    const pos = () =>
      page.evaluate(() => __park.world.camera.position.toArray());
    await page.waitForFunction(() => __park.world.camera.position.y < 6);
    const start = await pos();
    await page.waitForTimeout(850);
    assert.notDeepEqual(start, await pos());
    const shot = async (name) => {
      if (process.env.WHEEL_SHOTS)
        await page.screenshot({
          path:
            process.env.WHEEL_SHOTS +
            "/" +
            name +
            (mobile ? "-phone" : "") +
            ".jpg",
          quality: 92,
        });
    };
    await shot("wheel-start");
    await page.click(".wheel-top");
    await page.waitForFunction(() => __park.world.camera.position.y > 44);
    const top = await pos();
    await page.waitForTimeout(500);
    assert.deepEqual(top, await pos());
    await shot("wheel-top");
    const direction = () =>
      page.evaluate(() => __park.world.camera.quaternion.toArray());
    const initial = await direction();
    if (process.argv.includes("--cherry")) {
      // Turn towards the lake from the actual top stop, using the ride controls.
      for (let i = 0; i < 17; i++) await page.keyboard.press("ArrowRight");
      for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowDown");
      await page.waitForFunction(() => {
        const c = __park.world.camera;
        const target = c.position.clone().set(-121, 0.14, 114).project(c);
        return Math.abs(target.x) < 0.2 && Math.abs(target.y) < 0.2 && Math.abs(target.z) < 1;
      }, null, { timeout: 3000 });
      const blocked = await page.evaluate(async () => {
        const T = await import("/node_modules/three/build/three.module.js");
        const w = __park.world;
        const site = w.scene.getObjectByName("Cherry lake").parent;
        const ray = new T.Raycaster();
        ray.far = 3;
        let hits = 0;
        for (let x = -2; x <= 2; x++)
          for (let y = -2; y <= 2; y++) {
            ray.setFromCamera(new T.Vector2(x * 0.08, y * 0.08), w.camera);
            if (ray.intersectObject(site).length) hits++;
          }
        return hits;
      });
      console.log("Near obstructions", blocked, "/ 25");
      assert.ok(blocked < 5);
      await shot("wheel-lake");
      await page.click(".wheel-center");
      await page.waitForTimeout(250);
      assert.deepEqual(initial, await direction());
    }
    await page.mouse.move(180, 360);
    await page.mouse.down();
    await page.mouse.move(320, 375, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(350);
    assert.notDeepEqual(initial, await direction());
    await page.click(".wheel-center");
    await page.waitForTimeout(250);
    assert.deepEqual(initial, await direction());
    await page.click(".wheel-pause");
    await page.waitForTimeout(450);
    assert.notDeepEqual(top, await pos());
    if (mobile) await page.tap(".wheel-exit");
    else await page.keyboard.press("Escape");
    await page.waitForFunction(
      () =>
        !__park.world.isRiding() &&
        __park.world.controls.enabled &&
        __park.world.camera.fov === 26,
    );
    await page.click("#trainBtn");
    await page.waitForFunction(() => __park.world.train.getState().riding);
    assert.deepEqual(errors, []);
    console.log(mobile ? "mobile" : "desktop", start, top);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
