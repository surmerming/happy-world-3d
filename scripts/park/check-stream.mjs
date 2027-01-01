import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  page.on("pageerror", console.error);
  await page.goto(server.resolvedUrls.local[0] + "?quality=low");
  await page.waitForFunction(() => window.__park);
  const report = await page.evaluate(() => {
    const world = __park.world;
    const creek = world.scene.getObjectByName("ENV__meltwater");
    const ray = new world.raycaster.constructor();
    const names = [
      "ENV__terrain",
      "POI__center_lake",
      "POI__river_rafting",
      "ENV__crags",
      "ENV__guests",
      "ENV__roads",
      "ENV__furniture",
    ];
    const blockers = names
      .map((n) => world.scene.getObjectByName(n))
      .filter(Boolean);
    const { position, uv } = creek.geometry.attributes;
    const points = [];
    const blocked = [];
    for (let i = 0; i < position.count; i++) {
      if (Math.abs(uv.getX(i) - 0.5) > 0.002) continue;
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      points.push(y);

      ray.ray.origin.set(x, 30, z);
      ray.ray.direction.set(0, -1, 0);
      const hit = ray.intersectObjects(blockers, true)[0];
      if (hit && hit.point.y > y + 0.05)
        blocked.push([hit.object.name, Math.round(x), Math.round(z)]);
    }
    return {
      count: points.length,
      low: Math.min(...points),
      high: Math.max(...points),
      blocked,
    };
  });
  console.log(report);
  await page.addStyleTag({
    content: ".poi-label,.park-header{display:none!important}",
  });
  for (const [x, z, h, d, name] of [
    [-52, -36, 153, 35, "top"],
    [-54, -32, 77, 87, "flow"],
    [-53, -36, 142, 90, "wide"],
    [-34, -30, 52, 29, "outlet"],
    [-49, -39, 159, 73, "stream"],
  ]) {
    await page.evaluate(
      ([x, z, h, d]) => {
        const w = __park.world;
        w.controls.target.set(x, 0, z);
        w.camera.position.set(x, h, z + d);
        w.controls.update();
      },
      [x, z, h, d],
    );
    await page.waitForTimeout(350);
    await page.screenshot({ path: "/private/tmp/raft-" + name + ".png" });
  }
  assert.ok(report.count >= 190 && report.low < -0.35 && report.high > 0.7);
  assert.deepEqual(report.blocked, []);
} finally {
  await browser?.close();
  await server.close();
}
