import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const venues = process.argv.slice(2);
if (!venues.length)
  venues.push(
    "dolphin_theater",
    "sea_lion_theater",
    "beluga_theater",
    "petting_zoo",
    "polar_world",
  );
const server = await createServer({
  logLevel: "error",
  server: { host: "127.0.0.1", port: 5232, hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1100, height: 710 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await page.waitForFunction(() => window.__park);
  await page.evaluate(() => {
    window.visits = [];
  });
  const retainedVisits = () =>
    page.evaluate(() =>
      window.visits
        .filter((v) => v.refs.some((ref) => ref.deref()))
        .map((v) => v.key),
    );
  const canvases = await page.locator("canvas").count();
  for (let lap = 0; lap < 3; lap++) {
    for (const key of venues) {
      const loadMs = await page.evaluate(async (key) => {
        const t = performance.now();
        await __park.openInterior(
          __park.config.facilities.find((f) => f.interior === key),
        );
        const room = __park.getInterior();
        if (!room?.controller) throw Error(key);
        window.visits.push({
          key,
          refs: [room, room.controller, room.renderer, room.scene].map(
            (o) => new WeakRef(o),
          ),
        });
        return Math.round(performance.now() - t);
      }, key);
      await page.waitForLoadState("networkidle");
      const timing = await page.evaluate(async () => {
        const frames = [];
        for (let i = 0; i < 46; i++)
          frames.push(await new Promise(requestAnimationFrame));
        const ms = frames
          .slice(1)
          .map((v, i) => v - frames[i])
          .sort((a, b) => a - b);
        const { geometries, textures } =
          __park.getInterior().renderer.info.memory;
        return {
          p50: Math.round(ms[22]),
          p95: Math.round(ms[42]),
          geometries,
          textures,
        };
      });
      await page.click("[data-interior-exit]");
      await page.waitForFunction(
        () => !__park.getInterior() && !__park.world.tween,
      );
      assert.equal(await page.locator("canvas").count(), canvases);
      console.log(JSON.stringify({ lap, key, loadMs, ...timing }));
    }
    await cdp.send("HeapProfiler.collectGarbage");
    const firstPass = await retainedVisits();
    // WeakRef.deref keeps its target alive until the end of the JS job.
    // Allow pending browser callbacks to run before checking for retention.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => resolve())),
    );
    await cdp.send("HeapProfiler.collectGarbage");
    const retained = await retainedVisits();
    const { usedSize, backingStorageSize } = await cdp.send(
      "Runtime.getHeapUsage",
    );
    const { nodes, jsEventListeners } = await cdp.send("Memory.getDOMCounters");
    console.log(
      JSON.stringify({
        lap,
        firstPass,
        retained,
        usedSize,
        backingStorageSize,
        nodes,
        jsEventListeners,
      }),
    );
  }
  assert.deepEqual(await retainedVisits(), [], "Retained interior instances");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
