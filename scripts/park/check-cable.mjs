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
    await p.waitForTimeout(650);
    if (process.env.CABLE_SHOTS)
      await p.screenshot({ path: "/tmp/cable" + name + ".jpg" });
  };
  await shot("map");
  for (const side of ["west", "east"]) {
    const label = p.locator(`.poi-label[data-id="cable_${side}"]`);
    await label.click({ timeout: 5000 });
    await p.waitForTimeout(2200);
    await shot(side);
    await p.click("#boardCable");
    await shot(side + "ride");
    const position = () =>
      p.evaluate(() => __park.world.camera.position.toArray());
    const start = await position();
    assert.equal(start[0] < 0, side === "west");
    await p.waitForTimeout(450);
    assert.notDeepEqual(await position(), start);
    await p.click(".wheel-top");
    await p.click(".wheel-pause");
    await shot(side + "top");
    const summit = await position();
    assert.ok(summit[1] > 30);
    await p.keyboard.press("ArrowLeft");
    await p.waitForTimeout(300);
    assert.deepEqual(await position(), summit);
    await p.click(".wheel-center");
    await p.click(".wheel-pause");
    await p.waitForTimeout(500);
    assert.notDeepEqual(await position(), summit);
    const directions = await p.evaluate(() => {
      const cable = __park.world.cable;
      const outbound = cable.eastbound;
      cable.update(54);
      const inbound = cable.eastbound;
      cable.update(54);
      return [outbound, inbound, cable.eastbound];
    });
    assert.deepEqual(directions, [
      side === "west",
      side === "east",
      side === "west",
    ]);
    await p.click(".wheel-exit");
    assert.equal(await p.locator(".wheel-hud").count(), 0);
    assert.deepEqual(errors, []);
    if (side === "west") {
      await p.setViewportSize({ width: 390, height: 844 });
      await p.goto(s.resolvedUrls.local[0] + "?quality=low&lang=en");
      await p.waitForFunction(() => window.__park?.world.train);
      await shot("mobile");
    }
  }
} finally {
  await b.close();
  await s.close();
}
