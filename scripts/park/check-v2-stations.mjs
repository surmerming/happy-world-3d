import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "latest");
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { host: "127.0.0.1", port: 5335, hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const report = [];
  for (const width of [1440, 390])
    for (const lang of ["zh", "en"]) {
      const viewport = { width, height: width === 390 ? 844 : 900 };
      const p = await browser.newPage({ viewport });
      await p.goto(server.resolvedUrls.local[0] + "?lang=" + lang);
      await p.waitForFunction(() => window.__park?.world.train);
      const result = await p.evaluate(async () => {
        const w = __park.world,
          t = w.train;
        const rotor = w.scene.getObjectByName("BlossomGarden").children.find((o) => o.position.z === 126.6);
        const before = rotor.rotation.z;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        const after = rotor.rotation.z;
        const visits = [];
        let crossing = false;
        trainBtn.click();
        for (let n = 0; n < 9; n++) {
          const next = t.getState().nextStation.id;
          for (let k = 0; k < 5000 && !t.getState().paused; k++) {
            t.update(0.05, w.camera);
            const { x, z } = t.engine.position;
            if (Math.abs(x) < 1 && z > 90) crossing = true;
          }
          const { station, paused } = t.getState();
          if (!paused || station.id !== next || ridePrompt.hidden) throw Error("Missed " + next);
          rideGetOff.click();
          const id = document.querySelector(".legend-item.active")?.dataset.id;
          if (w.isRiding() || id !== station.facility || !detail.classList.contains("open"))
            throw Error("Wrong destination " + next);
          trainBtn.click();
          visits.push({ station: station.id, destination: id, next: t.getState().nextStation.id });
        }
        trainBtn.click();
        return { visits, crossing, before, after };
      });
      assert.notEqual(result.before, result.after);
      assert(result.crossing);
      assert.equal(new Set(result.visits.map((v) => v.station)).size, 8);
      assert.equal(result.visits[0].station, result.visits[8].station);
      report.push({ viewport, lang, browser: browser.version(), ...result });
      await p.close();
    }
  writeFileSync(dir + "/stations.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser.close();
  await server.close();
}
