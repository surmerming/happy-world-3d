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
        : { width: 1280, height: 720 },
      hasTouch: mobile,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      server.resolvedUrls.local[0] +
        "?quality=low&lang=" +
        (mobile ? "en" : "zh"),
    );
    await page.waitForFunction(() => window.__park?.world.train);
    await page.evaluate(() =>
      __park.selectFacility("balloon", { focus: true }),
    );
    const press = (selector) =>
      mobile ? page.tap(selector) : page.click(selector);
    await press("#boardBalloon");
    await page.waitForFunction(() => __park.world.camera.position.y < 5);
    await press(".wheel-top");
    await page.waitForFunction(() => __park.world.camera.position.y > 84);
    const direction = () =>
      page.evaluate(() => __park.world.camera.quaternion.toArray());
    const initial = await direction();
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(
      (q) => __park.world.camera.quaternion.x !== q[0],
      initial,
    );
    assert.notDeepEqual(await direction(), initial);
    await press(".wheel-center");
    await page.waitForFunction(
      () => __park.world.camera.fov > (innerWidth > innerHeight ? 78 : 97),
    );
    assert.deepEqual(await direction(), initial);
    await press(".wheel-center");
    await page.waitForFunction(
      () => __park.world.camera.fov < (innerWidth > innerHeight ? 65 : 84),
    );
    await press(".balloon-view");
    await page.waitForFunction(
      () => __park.world.camera.fov === (innerWidth > innerHeight ? 50 : 64),
    );
    if (process.env.BALLOON_SHOTS)
      await page.screenshot({
        path:
          process.env.BALLOON_SHOTS +
          (mobile ? "/outside-phone.jpg" : "/outside.jpg"),
        quality: 93,
      });
    const checkView = async () =>
      page.evaluate(() => {
        const { balloon, camera } = __park.world;
        const focus = balloon.center(camera.position.clone());
        return [-14, 14].every((h) => {
          const p = focus
            .clone()
            .setY(focus.y + h)
            .project(camera);
          return (
            Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.78 && Math.abs(p.z) < 1
          );
        });
      });
    assert.ok(await checkView());
    assert.ok(await page.evaluate(() => __park.world.balloon.paused));
    const before = await direction();
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(
      (q) => __park.world.camera.quaternion.y !== q[1],
      before,
    );
    assert.ok(await checkView());
    await press(".balloon-view");
    await page.waitForFunction(() => __park.world.camera.position.y < 86);
    assert.deepEqual(await direction(), initial);
    await press(".wheel-pause");
    await press(".balloon-view");
    await page.waitForFunction(() => __park.world.camera.position.y > 95);
    await page.evaluate(() => __park.world.balloon.update(20, 20));
    await page.waitForFunction(() => __park.world.camera.position.x > 175);
    assert.ok(await checkView());
    await press(".balloon-view");
    // Advance the actual flight in one-second steps, checking the entire circuit.
    const points = await page.evaluate(() => {
      const { balloon, camera } = __park.world;
      const points = [];
      for (let i = 0; i < 125; i++) {
        balloon.update(i, 1);
        const pos = balloon.seat(camera.position.clone());
        points.push(pos.toArray());
        if (balloon.landed) break;
      }
      return points;
    });
    for (const axis of [0, 2]) {
      assert.ok(
        points.some((p) => p[axis] > 130) && points.some((p) => p[axis] < -130),
      );
    }
    assert.ok(
      points
        .filter(([x, , z]) => Math.hypot(x - 76, z - 125) > 5)
        .every(([, y]) => y > 84),
    );
    const [x, y, z] = points.at(-1);
    assert.ok(Math.hypot(x - 75.45, y - 3.02, z - 124.06) < 0.01);
    await page.waitForFunction(() => __park.world.camera.position.y < 4);
    assert.equal(
      await page.textContent(".wheel-pause"),
      mobile ? "Fly again" : "再飞一圈",
    );
    await press(".wheel-pause");
    await page.waitForFunction(
      () => __park.world.balloon.phase === "ascending",
    );
    await press(".wheel-exit");
    await page.waitForFunction(
      () => !__park.world.isRiding() && __park.world.controls.enabled,
    );
    assert.deepEqual(errors, []);
    console.log(mobile ? "mobile" : "desktop", "passed");
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
