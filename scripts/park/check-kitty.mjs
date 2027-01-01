import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const output = process.argv[2] || "docs/park-3d/kitty";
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
  const page = await browser.newPage({
    viewport: { width: 1280, height: 780 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + "?quality=high&lang=zh");
  await page.waitForFunction(() => window.__park?.world.train);
  await page.waitForTimeout(1500);
  await page.screenshot({
    path: output + "/overview.jpg",
    quality: 94,
  });
  const point = await page.evaluate(() => {
    const w = __park.world,
      p = w.anchors.get("kitty").clone();
    p.set(-101, 6, 81).project(w.camera);
    return [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
  });
  await page.evaluate(async () => {
    const { audio } = await import("/prototype/park-3d/core/audio.ts");
    window.meows = 0;
    const play = audio.playClip.bind(audio);
    audio.playClip = (...args) => {
      const clip = play(...args);
      if (clip && Math.abs(args[0].duration - 1.1) < 0.05) window.meows++;
      return clip;
    };
  });
  await page.mouse.click(...point);
  await page.waitForSelector("#petKitty");
  await page.waitForFunction(() => window.meows === 1, null, { timeout: 5000 });
  await page.waitForFunction(
    () =>
      !__park.world.tween &&
      __park.world.scene.getObjectByName("KittyYawn").scale.y > 0.97,
  );
  await page.screenshot({ path: output + "/yawn.jpg", quality: 94 });
  await page.waitForFunction(
    () => !__park.world.scene.getObjectByName("KittyYawn").visible,
  );
  await page.evaluate(() => {
    const w = __park.world;
    window.doneAt = w.time + 1.3;
  });
  await page.waitForFunction(() => __park.world.time > window.doneAt);
  await page.screenshot({ path: output + "/kitty.jpg", quality: 95 });
  await page.evaluate(async () => {
    const { audio } = await import("/prototype/park-3d/core/audio.ts");
    audio.setMuted(true);
    document.querySelector("#petKitty").click();
    audio.setMuted(false);
  });
  assert.equal(await page.evaluate(() => window.meows), 1);
  await page.dblclick("#petKitty");
  assert.equal(await page.evaluate(() => window.meows), 2);
  await page.waitForFunction(
    () => __park.world.scene.getObjectByName("KittyYawn").visible,
  );
  await page.waitForFunction(
    () => !__park.world.scene.getObjectByName("KittyYawn").visible,
  );
  await page.evaluate(() => {
    const w = __park.world,
      train = w.train;
    let nearest = Infinity;
    for (let i = 0; i < 1000; i++) {
      const p = train.curve.getPointAt(i / 1000),
        dist = Math.hypot(p.x + 101, p.z - 96);
      if (dist < nearest) {
        nearest = dist;
        train.trainT = i / 1000;
      }
    }
  });
  await page.waitForFunction(
    () => __park.world.scene.getObjectByName("KittyPeek").scale.y > 0.95,
  );
  await page.screenshot({ path: output + "/peek.jpg" });
  await page.waitForFunction(
    () => !__park.world.scene.getObjectByName("KittyPeek").visible,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => __park.world.camera.aspect < 0.5);
  await page.evaluate(() => __park.world.focusFacility("kitty"));
  await page.waitForFunction(() => !__park.world.tween);
  await page.screenshot({ path: output + "/phone.jpg" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.close();
}
