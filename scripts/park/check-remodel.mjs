import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await createServer({ server: { host: "127.0.0.1", hmr: false } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage({ viewport: {width: 800,height: 520} });
  const errors = [];
  page.on("pageerror", e => errors.push(e));
  for (const key of ["beluga_theater", "dolphin_theater", "polar_world", "bird_paradise"]) {
    await page.goto(server.resolvedUrls.local[0] + "?quality=low");
    await page.waitForFunction(() => window.__park);
    await page.evaluate(async key => {
      await __park.openInterior(__park.config.facilities.find(f => f.interior === key));
      window.w = __park.getInterior().controller;
    }, key);
    if (key.endsWith("theater")) {
      const stats = await page.evaluate(() => w.actors.map(({node}) => [node.userData.animalModel,node.geometry.index.count/3,!!node.material.map]));
      console.log(key, stats);
      assert.ok(stats.length === 4 && stats.every(([type, count, map]) => type === key.split("_")[0] && count >= 30000 && map));
      await page.click("[data-act=seat]");
      await page.evaluate(key => {
        w.phase = "playing";
        w.viewMix = 0;
        w.paused = true;
        w.t = key.startsWith("dolphin") ? 7.25 : 6.8;
        w.applyActors(w.t);
      },key);
    } else {
      const bear = key === "polar_world";
      await page.waitForFunction(bear => bear ? w.world.wildlife.models.length === 13 : w.world.realBirds.count === 17, bear);
      await page.evaluate(bear => w.openCard(bear ? "bear" : "hornbill"),bear);
    }
    await page.waitForTimeout(1300);
    await page.screenshot({path:"/private/tmp/remodel-"+key+".jpg"});
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
