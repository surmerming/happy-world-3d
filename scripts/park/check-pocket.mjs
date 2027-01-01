import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5362, hmr: false },
  logLevel: "error",
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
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
  await p.goto(server.resolvedUrls.local[0] + "?quality=medium&lang=en");
  await p.waitForFunction(() => window.__park?.world.train, null, {
    timeout: 90000,
  });
  const shot = (id) =>
    p.screenshot({ path: "docs/park-3d/v2/36/" + id + ".jpg", quality: 90 });
  await p.evaluate(() => __park.selectFacility("aquarium"));
  await p.waitForFunction(() => !__park.world.tween);
  await shot("card-en");
  await p.tap("#navigate");
  await p.tap("#routePause");
  await shot("directions-en");
  const pose = () =>
    p.evaluate(() =>
      __park.world.scene.getObjectByName("Explorer").position.toArray(),
    );
  const before = await pose();
  await p.waitForTimeout(220);
  assert.deepEqual(await pose(), before);
  await p.tap("#routeVisit");
  await p.waitForSelector("#enterInterior");
  await p.tap(".detail-close");
  await p.tap("#quickPhoto");
  await p.tap("#grid");
  for (let i = 0; i < 4; i++) await p.tap("#photoLight");
  await shot("camera-en");
  const download = p.waitForEvent("download");
  await p.tap("#capture");
  assert.equal((await download).suggestedFilename(), "happy-world.png");
  await p.tap("#endExp");
  await p.tap("#explore");
  await p.selectOption("#fest", { index: 9 });
  await p.tap("#festival");
  const positions = await p
    .locator(".festival-token")
    .evaluateAll((bs) =>
      bs.flatMap((b, i) => (b.textContent === "✦" ? [i] : [])),
    );
  assert.equal(positions.length, 3);
  await p.waitForFunction(() => !__park.world.tween);
  await shot("memory-en");
  await p.tap("#remembered");
  assert.deepEqual(
    await p.locator(".festival-token").allTextContents(),
    Array(6).fill("?"),
  );
  for (const i of positions) await p.locator(".festival-token").nth(i).tap();
  assert.match(await p.innerText(".festival-story"), /whale/);
  await p.tap("#endExp");
  await p.setViewportSize({ width: 667, height: 375 });
  await p.tap("#explore");
  await p.selectOption("#fest", { index: 3 });
  await p.tap("#festival");
  await shot("order-wide");
  for (let n = 1; n <= 3; n++)
    await p
      .locator(".festival-token")
      .filter({ hasText: String(n) })
      .tap();
  assert.match(await p.innerText(".festival-story"), /cat parade/);
  await p.tap("#endExp");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server.close();
}
