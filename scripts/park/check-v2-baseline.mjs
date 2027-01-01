import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createServer, preview } from "vite";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "latest");
mkdirSync(dir, { recursive: true });
const production = process.argv.includes("--production");
const options = { host: "127.0.0.1", port: 5331 };
const server = production
  ? await preview({ appType: "mpa", preview: options })
  : await createServer({ server: { ...options, hmr: false } });
if (!production) await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  for (const width of [1440, 390])
    for (const lang of ["zh", "en"]) {
      const viewport = { width, height: width === 390 ? 844 : 900 };
      const page = await browser.newPage({ viewport, hasTouch: width === 390 });
      const prefix = dir + "/" + width + "-" + lang;
      const report = { viewport, lang, production, browser: browser.version(), errors: [], visits: [] };
      const save = () => writeFileSync(prefix + ".json", JSON.stringify(report, null, 2) + "\n");
      page.on("pageerror", (e) => report.errors.push(e.message));
      page.on("response", (r) => {
        if (r.status() >= 400) report.errors.push(r.url());
      });
      const shot = (name) => page.screenshot({ path: prefix + "-" + name + ".jpg", quality: 85 });
      const load = async (path) => {
        await page.goto(
          server.resolvedUrls.local[0] + path + (path.includes("?") ? "&" : "?") + "lang=" + lang,
        );
        if (path === "atlas.html") return page.waitForSelector("#root > *");
        await page.waitForFunction(() => window.__park?.world.train);
        return page.evaluate(() => __park.config.facilities.length);
      };
      report.routes = {};
      for (const path of ["atlas.html", "?v=1", "prototype/park-3d.html", ""]) {
        const n = await load(path);
        report.routes[path || "/"] = typeof n === "number" ? n : "mounted";
      }
      assert.deepEqual(report.routes, {
        "atlas.html": "mounted",
        "?v=1": 24,
        "prototype/park-3d.html": 37,
        "/": 37,
      });
      const ids = await page.evaluate(() => __park.config.facilities.map((f) => f.id));
      assert.equal(ids.length, 37);
      await page.waitForTimeout(900);
      await shot("overview");
      report.labels = await page.evaluate(() =>
        [...document.querySelectorAll(".poi-label:not(.hide)")].map((e) => e.dataset.id),
      );
      await page.evaluate(() => trainBtn.click());
      await page.waitForFunction(() => __park.world.isRiding());
      await shot("train");
      await page.evaluate(() => trainBtn.click());
      for (const id of ids) {
        const visit = { id, cycles: [] };
        report.visits.push(visit);
        try {
          for (let i = 0; i < 2; i++) {
            const action = await page.evaluate((id) => {
              if (legend.classList.contains("collapsed")) legendToggle.click();
              document.querySelector('.legend-item[data-id="' + id + '"]').click();
              if (!legend.classList.contains("collapsed")) legendToggle.click();
              const w = __park.world;
              if (!w.tween) throw Error("No focus");
              w.tween.t = 1;
              return detail.querySelector(".btn-primary").id;
            }, id);
            await page.waitForFunction(() => !__park.world.tween);
            if (!i && ["gate", "center_lake", "cheer_playland", "ridge_bridge"].includes(id)) await shot(id);
            await page.evaluate((action) => document.getElementById(action).click(), action);
            let exit;
            if (action === "enterInterior") {
              await page.waitForFunction(() => __park.getInterior()?.renderer?.info.render.calls > 0);
              exit = "[data-interior-exit]";
            } else if (action === "petKitty") {
              await page.waitForFunction(() => __park.world.scene.getObjectByName("KittyYawn").visible);
              exit = ".detail-close";
            } else {
              await page.waitForFunction(
                () => __park.world.isRiding() && document.querySelector(".wheel-exit"),
              );
              exit = ".wheel-exit";
            }
            await page.evaluate((selector) => document.querySelector(selector).click(), exit);
            await page.waitForFunction(
              () => !__park.getInterior() && !__park.world.isRiding() && __park.world.active,
            );
            visit.cycles.push({ action, exit });
          }
          visit.status = "pass";
        } catch (e) {
          visit.status = "issue";
          visit.error = e.message;
          await shot(id + "-issue");
          await load("");
        }
        console.log(width, lang, id, visit.status, visit.error || "");
        save();
      }
      await page.close();
      assert.deepEqual(report.errors, []);
      assert(report.visits.every((v) => v.status === "pass"));
    }
} finally {
  await browser.close();
  if (production) server.httpServer.close();
  else await server.close();
}
