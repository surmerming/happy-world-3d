// Run after building. Each sample uses a fresh Chrome context.
import { preview } from "vite";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "latest");
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5332 } });
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const data = [];
  for (const width of [1440, 390]) {
    const runs = [];
    const viewport = { width, height: width === 390 ? 844 : 900 };
    const result = { viewport, browser: browser.version(), runs };
    data.push(result);
    for (let i = 0; i < 3; i++) {
      const p = await browser.newPage({ viewport });
      await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=low");
      await p.waitForFunction(() => window.__park && loading.classList.contains("done"));
      const run = await p.evaluate(async () => {
        const w = __park.world,
          t = w.train;
        const ready = Math.round(performance.now());
        async function measure(step) {
          const times = [];
          let last = await new Promise(requestAnimationFrame);
          for (let i = 0; i < 800; i++) {
            const done = step(i);
            const now = await new Promise(requestAnimationFrame);
            times.push(now - last);
            last = now;
            if (done)
              return {
                count: times.length,
                p95: +times.sort((a, b) => a - b)[Math.ceil(times.length * 0.95) - 1].toFixed(1),
              };
          }
          throw Error("Incomplete sample");
        }
        const delta = w.camera.position.clone(),
          axis = delta.clone().set(0, 1, 0);
        const overview = await measure((i) => {
          delta.subVectors(w.camera.position, w.controls.target).applyAxisAngle(axis, Math.PI / 45);
          w.camera.position.copy(w.controls.target).add(delta);
          return i === 89;
        });
        trainBtn.click();
        const stops = [];
        // Advance one simulated second per rendered frame. Record a repeated stop to close the loop.
        const train = await measure(() => {
          for (let k = 0; k < 20 && !t.getState().paused; k++) t.update(0.05, w.camera);
          const { station, paused } = t.getState();
          if (paused) {
            if (ridePrompt.hidden) throw Error("Missing stop prompt");
            stops.push(station.id);
            if (stops.length === 9) return true;
            rideContinue.click();
          }
          return false;
        });
        trainBtn.click();
        await __park.openInterior(__park.config.facilities.find((f) => f.id === "center_lake"));
        document.querySelector("[data-act=seat]").click();
        const deadline = performance.now() + 20000;
        while (__park.getInterior().controller.phase !== "playing") {
          if (performance.now() > deadline) throw Error("Fountain timeout");
          await new Promise(requestAnimationFrame);
        }
        const fountain = await measure((i) => i === 89);
        return { ready, overview, train, stops, fountain };
      });
      assert.equal(new Set(run.stops).size, 8);
      assert.equal(run.stops[0], run.stops[8]);
      console.log(width, run);
      runs.push(run);
      await p.close();
      writeFileSync(dir + "/performance.json", JSON.stringify(data, null, 2) + "\n");
    }
    const median = (values) => values.sort((a, b) => a - b)[1];
    result.median = { ready: median(runs.map((r) => r.ready)) };
    for (const key of ["overview", "train", "fountain"]) result.median[key] = median(runs.map((r) => r[key].p95));
    writeFileSync(dir + "/performance.json", JSON.stringify(data, null, 2) + "\n");
  }
} finally {
  await browser.close();
  server.httpServer.close();
}
