// Run after pnpm build. Use a real multi-page preview to catch missing entry files.
import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { pathToFileURL } from "node:url";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "09");
mkdirSync(dir, { recursive: true });
const server = await preview({
  appType: "mpa",
  preview: { host: "127.0.0.1", port: 5342 },
});
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [],
    report = { browser: b.version(), routes: {} };
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  for (const path of ["atlas.html", "?v=1", "prototype/park-3d.html", ""]) {
    assert(statSync("dist/" + (path.split("?")[0] || "index.html")).size > 0);
    const response = await p.goto(server.resolvedUrls.local[0] + path);
    assert.equal(response.status(), 200);
    if (path === "atlas.html") {
      await p.waitForSelector("#root button");
      await p.waitForTimeout(800);
      report.routes[path] = await p.title();
      await p.screenshot({ path: dir + "/atlas-legacy.jpg" });
      continue;
    }
    await p.waitForFunction(
      () => window.__park?.world.train && loading.classList.contains("done"),
    );
    const n = await p.evaluate(() => __park.config.facilities.length);
    assert.equal(n, path === "?v=1" ? 24 : 37);
    report.routes[path || "/"] = n;
    if (path === "prototype/park-3d.html") {
      await p.click("#legendToggle");
      await p.fill("#search", "亲子服务中心");
      await p.click(".search-item[data-id=family_service]");
      await p.click("#enterInterior");
      await p.waitForFunction(
        () => __park.getInterior()?.renderer?.info.render.calls > 0,
      );
      await p.click("[data-interior-exit]");
      await p.waitForFunction(() => !__park.getInterior());
    }
  }
  report.boats = await p.evaluate(async () => {
    const w = __park.world;
    const boats = w.scene
      .getObjectByName("BlossomGarden")
      .children.filter(
        (m) =>
          m.isMesh &&
          m.position.x < -95 &&
          m.position.z > 100 &&
          m.position.y > 0.15 &&
          m.position.y < 0.31,
      );
    const start = boats.map((m) => m.position.clone());
    await new Promise((resolve) => setTimeout(resolve, 550));
    return boats.map((m, i) => m.position.distanceTo(start[i]));
  });
  assert.equal(report.boats.length, 3);
  assert(report.boats.every((d) => d > 0));
  await p.goto(pathToFileURL("docs/park-3d/v2/compare.html").href);
  report.pairs = await p.locator("nav option").count();
  assert.equal(report.pairs, 15);
  report.phases = ["early", "middle", "all", "latest", "current", "whole", "fifth", "total"];
  for (const phase of report.phases) {
    await p.selectOption("#phase", phase);
    for (let i = 0; i < report.pairs; i++) {
      await p.evaluate(() =>
        Promise.all([...document.images].map((im) => im.decode())),
      );
      assert(
        await p.evaluate(() =>
          [...document.images].every(
            (im) => im.naturalWidth === 1200 && im.naturalHeight === 760,
          ),
        ),
      );
      await p.click("#next");
    }
  }
  await p.locator("input").fill("62");
  assert.equal(
    await p
      .locator("figure")
      .evaluate((el) => el.style.getPropertyValue("--split")),
    "62%",
  );
  assert.deepEqual(errors, []);
  console.log(report);
  writeFileSync(dir + "/release.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await b.close();
  server.httpServer.close();
}
