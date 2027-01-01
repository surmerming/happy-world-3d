import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright-core");
const { createServer } = await import(require.resolve("vite"));
const server = await createServer({ server: { host: "127.0.0.1", port: 5289, hmr: false } });
await server.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true });
p.on("pageerror", (e) => console.log(e.message));
try {
  await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await p.waitForFunction(() => window.__park);
  await p.waitForTimeout(950);
  await p.tap("#legendToggle");
  for (const t of ["蝴蝶", "水母", "兔子", "山羊", "鲸鲨", "帝企鹅", "鱼群"]) {
    await p.fill("#search", t);
    if (t === "鱼群") assert.equal(await p.locator(".search-item").first().getAttribute("data-stop"), "fish");
    console.log(t, await p.locator(".search-item .si-name b").allTextContents());
  }
  await p.fill("#search", "");
  await p.tap("#legendToggle");
  await p.tap("#atlas");
  await p.locator('[data-lesson="polar/penguin"]').tap();
  await p.tap("#enterInterior");
  await p.waitForFunction(() => __park.getInterior()?.controller?.world?.wildlife?.models.length === 13);
  await p.waitForTimeout(350);
  const shot = async (n) => p.screenshot({ path: "docs/park-3d/" + (process.argv[2] || "12") + "/" + n + ".jpg", quality: 85 });
  console.log(
    "start",
    await p.evaluate(() => {
      window.w = __park.getInterior().controller;
      return w.cardId;
    }),
  );
  await shot("atlas-entry");
  await p.tap(".listen");
  await p.waitForFunction(() => w.narration.player.currentTime > 0);
  console.log("prompt", await p.evaluate(() => w.narration.player.src));
  await p.evaluate(() => w.openCard("penguin"));
  await p.waitForTimeout(320);
  await shot("landscape");
  await p.locator(".observe button").last().tap();
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem("park.fieldbook.v2"))["polar/penguin"]), 2);
  console.log(
    "wrong",
    await p.evaluate(() => [localStorage.getItem("park.fieldbook.v2"), document.querySelector("[data-card-desc]").innerText]),
  );
  await p.waitForFunction(() => w.narration.player.currentTime > 0);
  console.log("explanation", await p.evaluate(() => w.narration.player.src));
  await p.locator(".observe button").first().tap();
  await p.setViewportSize({ width: 320, height: 568 });
  await p.waitForTimeout(400);
  await shot("small");
  console.log("slow", await p.evaluate(() => [w.slowLeft, w.playbackTime]));
  await p.evaluate(() => w.openCard("bear"));
  await p.waitForTimeout(350);
  await shot("small-bear");
  await p.tap("[data-interior-exit]");
  await p.evaluate(async () => {
    await __park.openInterior(__park.config.facilities.find((f) => f.interior === "petting_zoo"));
    window.w = __park.getInterior().controller;
    w.openCard("rabbit");
  });
  await p.waitForTimeout(500);
  await shot("farm");
  console.log(
    "dpad",
    await p.evaluate(() =>
      [...document.querySelectorAll(".walk-card,.walk-tour,.walk-reset,.walk-card-close")].map((n) => [
        n.className,
        n.offsetWidth,
        n.offsetHeight,
      ]),
    ),
  );
} finally {
  await b.close();
  await server.close();
}
