import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const farm = process.argv.includes("--farm");
const dir =
  "docs/park-3d/v2/" +
  (process.env.PARK_STAGE ??
    (farm ? "163/retest/venues" : "84/" + (process.argv[2] ?? "retest")));
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5346 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=low");
  await p.waitForFunction(
    () => window.__park?.world.train && loading.classList.contains("done"),
  );
  const canvases = () =>
    p
      .locator("canvas")
      .evaluateAll((nodes) =>
        nodes.map((n) => [n.id, n.className, n.parentNode.className]),
      );
  console.log("initial", await canvases());
  for (const id of farm
    ? [
        "petting_zoo",
        "cheer_playland",
        "kids_driving_school",
        "splash_pad",
        "fossil_dig",
        "cinema_5d",
        "carousel",
        "polar_teacups",
      ]
    : [
        "aquarium",
        "ocean_wonder",
        "beluga_theater",
        "dolphin_theater",
        "sea_lion_theater",
        "polar_world",
      ]) {
    await p.evaluate((id) => __park.selectFacility(id, { focus: true }), id);
    await p.waitForFunction(() => !__park.world.tween);
    console.log("selected", await canvases());
    await p.tap("#enterInterior");
    await p.waitForFunction(
      () =>
        __park.getInterior()?.controller &&
        __park.getInterior().renderer.info.render.calls > 0,
    );
    const surface = await p.evaluateHandle(
      () => __park.getInterior().renderer.domElement,
    );
    await p.screenshot({ path: dir + "/" + id + ".jpg" });
    if (id === "petting_zoo") {
      await p.evaluate(() =>
        __park.getInterior().controller.openCard("rabbit"),
      );
      await p.tap(".walk-feed-btn");
      assert.ok(
        await p.evaluate(() =>
          __park.getInterior().controller.actionUntil.has("rabbit"),
        ),
      );
      await p.screenshot({ path: dir + "/feeding.jpg" });
    }
    if (id === "cinema_5d") {
      await p.tap('[data-act="seat"]');
      await p.waitForFunction(
        () => __park.getInterior().controller.video.currentTime > 0.15,
      );
      await p.tap('[data-act="toggle"]');
      await p.waitForFunction(
        () => __park.getInterior().controller.video.paused,
      );
      assert.equal(
        await p.locator('[data-act="effects"]').getAttribute("aria-pressed"),
        "false",
      );
    }
    await p.tap("[data-interior-exit]");
    await p.waitForFunction(() => !__park.getInterior() && !__park.world.tween);
    console.log("exited", await canvases());
    assert.equal(await surface.evaluate((node) => node.isConnected), false);
    await surface.dispose();
    assert.deepEqual(errors, []);
    console.log(id, "passed");
    report.push(id);
  }
  writeFileSync(
    dir + "/visits.json",
    JSON.stringify({ report, errors }, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
