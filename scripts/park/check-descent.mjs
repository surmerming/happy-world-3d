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
  p.on("console", (msg) => {
    if (msg.type() === "error" && msg.text().includes("Shader"))
      errors.push(msg.text());
  });
  const shot = async (name) => {
    if (!process.env.DESCENT_SHOTS) return;
    await p.waitForTimeout(420);
    await p.screenshot({ path: "/tmp/d" + name + ".jpg" });
  };
  await shot("day");
  for (const id of ["zipline", "alpine_slide"]) {
    await p.evaluate((id) => __park.selectFacility(id, { focus: true }), id);
    await p.click("#boardDescent");
    const progress = () =>
      p.evaluate((id) => __park.world.descents.get(id).progress, id);
    if (id === "alpine_slide") {
      await p.keyboard.down("Space");
      assert.equal(
        await p.locator(".slide-brake").getAttribute("aria-pressed"),
        "true",
      );
      await p.keyboard.up("Space");
      assert.equal(
        await p.locator(".slide-brake").getAttribute("aria-pressed"),
        "false",
      );
    }
    await p.click(".wheel-pause");
    const before = await progress();
    await p.waitForTimeout(320);
    assert.equal(await progress(), before);
    await p.click(".wheel-pause");
    await p.waitForFunction(
      (id) => __park.world.descents.get(id).progress > 0,
      id,
    );
    for (const t of [0, 0.52, 1]) {
      await p.evaluate(
        ([id, t]) => {
          const w = __park.world,
            ride = w.descents.get(id);
          ride.board();
          for (
            let i = 0;
            i < Math.ceil((id === "zipline" ? 9 : 16) * t * 50);
            i++
          )
            ride.update(0.02);
          if (t === 1) ride.update(0.02);
          ride.paused = true;
          w.scenicRide.update(0);
        },
        [id, t],
      );
      await shot(id + t);
    }
    assert.equal(await p.locator(".wheel-status span").textContent(), "已到站");
    await p.click(".wheel-top");
    assert.ok((await progress()) < 0.1);
    await p.click(".wheel-exit");
  }
  for (const mode of ["sunset", "night"]) {
    await p.click("#sunset");
    assert.equal(
      await p.evaluate(() => __park.world.scene.userData.lightMode),
      mode,
    );
    await shot(mode);
  }
  await p.evaluate(() =>
    __park.selectFacility("ridge_garden", { focus: true }),
  );
  await p.waitForTimeout(2000);
  await shot("garden");
  await p.click("#startRidge");
  await p.click(".trail-rides button:last-child");
  await shot("nightfp");
  assert.equal(
    await p.locator(".wheel-status strong").textContent(),
    "高山滑车",
  );
  await p.keyboard.press("Escape");
  await p.click("#sunset");
  assert.equal(
    await p.evaluate(() => __park.world.scene.userData.lightMode),
    "day",
  );
  const mobile = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.goto(s.resolvedUrls.local[0] + "?quality=low&lang=en");
  await mobile.waitForFunction(() => window.__park?.world.train);
  for (const id of ["zipline", "alpine_slide"]) {
    await mobile.tap(".poi-label[data-id=cable_east]", { timeout: 6000 });
    await mobile.tap("[data-descent=" + id + "]");
    await mobile.waitForTimeout(450);
    if (process.env.DESCENT_SHOTS)
      await mobile.screenshot({ path: "/tmp/dmobile" + id + ".jpg" });
    assert.ok(
      await mobile.evaluate(
        (id) => __park.world.descents.get(id).progress > 0,
        id,
      ),
    );
    await mobile.tap(".wheel-exit");
    await mobile.waitForTimeout(350);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await s.close();
}
