import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await createServer({
  logLevel: "error",
  server: { host: "127.0.0.1", port: 0, hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 920, height: 590 } });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + "?quality=low");
  await page.waitForFunction(() => window.__park);
  await page.evaluate(() =>
    __park.openInterior(
      __park.config.facilities.find((f) => f.id === "cheer_playland"),
    ),
  );
  const shot = async (name) => {
    if (!process.env.SWING_PREVIEW) return;
    await page.waitForTimeout(100);
    if (process.env.SWING_PREVIEW)
      await page.screenshot({
        path: process.env.SWING_PREVIEW + name + ".jpg",
      });
  };
  await shot("start");
  await page.click(".swing-start");
  await page.waitForFunction(
    () => __park.getInterior().controller.world.swing.active,
  );
  await shot("side");
  await page.click('[data-act="swing-height"]');
  await page.waitForFunction(
    () => Math.abs(__park.getInterior().controller.world.swing.angle) > 0.76,
  );
  await page.click('[data-act="swing-view"]');
  await shot("eyes");
  await page.waitForFunction(() => __park.getInterior().controller.world.swing.angle > 0.8);
  await shot("eyes2");
  await page.waitForFunction(() => __park.getInterior().controller.world.swing.angle < -0.8);
  await shot("eyes3");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => __park.getInterior().controller.world.swing.angle < -0.8);
  await shot("phone");
  await page.click('[data-act="swing-view"]');
  await shot("front");
  await page.click('[data-act="swing-exit"]');
  await page.evaluate(() => __park.getInterior().controller.openCard("swing"));
  await page.click('.walk-card [data-act="action"]');
  await page.waitForSelector(".swinging");
  await page.click('[data-act="swing-exit"]');
  await page.waitForSelector(".swing-start");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
