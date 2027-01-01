import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const s = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
await s.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(s.resolvedUrls.local[0] + "?quality=low");
  await p.waitForFunction(() => window.__park?.world.train);
  const shot = async (name) => {
    await p.waitForTimeout(600);
    if (process.env.RIDGE_SHOTS)
      await p.screenshot({ path: "/tmp/ridge" + name + ".jpg" });
  };
  await shot("map");
  for (const id of [
    "ridge_bridge",
    "ridge_garden",
    "ridge_view",
    "cable_east",
  ]) {
    await p.evaluate((id) => __park.selectFacility(id, { focus: true }), id);
    await p.waitForTimeout(2100);
    await shot(id);
    await p.click("#startRidge");
    await shot(id + "fp");
    if (id === "ridge_view") {
      assert.equal(await p.evaluate(() => __park.world.deckRail.visible), false);
      await p.mouse.move(720, 450);
      await p.mouse.down();
      await p.mouse.move(1045, 300, {steps: 5});
      await p.mouse.up();
      await shot("lookout-pan");
    }
    if (id === "ridge_bridge") {
      const pos = () => p.evaluate(() => __park.world.camera.position.x);
      const before = await pos();
      await p.click(".wheel-pause");
      await p.waitForTimeout(700);
      assert.ok((await pos()) > before);
      await p.click(".wheel-pause");
      for (const name of ["云顶花园", "悬崖观景台", "樱花站"]) {
        await p.click(".wheel-top");
        await p.waitForFunction(
          (n) =>
            document.querySelector(".wheel-status span")?.textContent === n,
          name,
        );
      }
      assert.equal(await p.evaluate(() => __park.world.deckRail.visible), true);
      await p.click(".wheel-center");
      await p.click(".ridge-transfer");
      await p.waitForFunction(
        () =>
          document.querySelector(".wheel-status strong")?.textContent ===
          "山脊漫步",
      );
    }
    if (id === "cable_east") {
      // Advance the real walk controller in small steps over the entire return leg.
      const stops = await p.evaluate(() => {
        const { scenicRide, camera } = __park.world;
        const route = new Set();
        for (let i = 0; i < 1700; i++) {
          scenicRide.update(0.05);
          const place =
            document.querySelector(".wheel-status span").textContent;
          route.add(place);
          if (!camera.position.toArray().every(Number.isFinite))
            throw Error("Invalid ridge camera");
          if (
            document
              .querySelector(".wheel-pause")
              .getAttribute("aria-pressed") === "true"
          ) {
            if (place === "松林站") break;
            document.querySelector(".wheel-pause").click();
          }
        }
        return [...route];
      });
      assert.deepEqual(stops, [
        "樱花站",
        "山间栈道",
        "云顶花园",
        "悬崖观景台",
        "玻璃吊桥",
        "松林站",
      ]);
    }
    await p.click(".wheel-exit");
    assert.equal(await p.evaluate(() => __park.world.deckRail.visible), true);
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(s.resolvedUrls.local[0] + "?quality=low&lang=en");
  await p.waitForFunction(() => window.__park?.world.train);
  await p.click('.poi-label[data-id="cable_west"]', { timeout: 5000 });
  await p.click("#startRidge");
  await p.click(".wheel-top");
  await shot("mobile");
  assert.equal(
    await p.locator(".wheel-status span").textContent(),
    "Glass Bridge",
  );
  await p.click(".wheel-top");
  await p.click(".wheel-top");
  await shot("lookout-mobile");
  assert.equal(await p.evaluate(() => __park.world.deckRail.visible), false);
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(() => __park.world.deckRail.visible), true);
  assert.equal(await p.locator(".wheel-hud").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await s.close();
}
