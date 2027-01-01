import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/108/" + round;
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
  for (const [width, height] of [
    [960, 600],
    [390, 844],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } });
    p.on("console", (m) => {
      if (m.text().startsWith("ENV__")) console.log(m.text());
    });
    await p.goto(server.resolvedUrls.local[0] + "?quality=low&lang=zh");
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.click("#quickWalk");
    await p.selectOption("#walkPlace", { index: 8 });
    await p.waitForTimeout(180);
    const result = await p.evaluate(() => {
      const w = __park.world;
      w.setActive(false);
      const get = (n) => w.scene.getObjectByName(n);
      const player = get("Explorer").position,
        ray = new w.raycaster.constructor();
      const targets = ["ENV__promenade", "ENV__bayGelato", "ENV__crags"].map(
        get,
      );
      const step = (key, n, dt = 0.05) => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key }));
        for (let i = 0; i < n; i++) w.expedition.update(dt);
        window.dispatchEvent(new KeyboardEvent("keyup", { key }));
      };
      const rows = [];
      function scan(place) {
        const hits = {},
          c = w.camera;
        let clipped = 0;
        for (let i = 0; i < 72; i++) {
          step("d", 1, Math.PI / 68.4);
          c.updateMatrixWorld();
          const aim = player.clone();
          aim.y += 1.5;
          const screen = aim.clone().project(c);
          if (Math.abs(screen.x) > 0.95 || Math.abs(screen.y) > 0.95) clipped++;
          ray.far = aim.distanceTo(c.position);
          ray.set(c.position, aim.sub(c.position).normalize());
          const h = ray.intersectObjects(targets, false)[0];
          if (h && !hits[h.object.name])
            console.log(h.object.name, h.point.toArray());
          if (h) hits[h.object.name] = (hits[h.object.name] || 0) + 1;
        }
        rows.push({
          place,
          position: player.toArray(),
          views: 72,
          hits,
          clipped,
        });
      }
      scan("start");
      step("w", 10);
      scan("counter");
      step("s", 3);
      step("a", 20, Math.PI / 76);
      step("w", 20);
      scan("corner");
      step("d", 20, Math.PI / 76);
      step("w", 16);
      scan("lane");
      return rows;
    });
    console.log(width, result);
    report.push({ width, result });
    await p.close();
  }
  writeFileSync(dir + "/views.json", JSON.stringify(report, null, 2));
  for (const { result } of report)
    for (const r of result) {
      assert.deepEqual(r.hits, {});
      assert.equal(r.clipped, 0);
    }
} finally {
  await browser.close();
  await server.close();
}
