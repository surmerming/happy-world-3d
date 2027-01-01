import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const reduce = process.argv.includes("--reduce");
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 840 },
      hasTouch: mobile,
      reducedMotion: reduce ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      server.resolvedUrls.local[0] +
        "?quality=low&lang=" +
        (mobile ? "en" : "zh"),
    );
    await p.waitForFunction(() => window.__park?.world.train);
    const shot = async (name) => {
      if (process.env.BAY_SHOTS)
        await p.screenshot({
          path:
            process.env.BAY_SHOTS +
            "/" +
            name +
            (mobile ? "-mobile" : "") +
            ".jpg",
          quality: 94,
        });
    };
    const press = (selector) => (mobile ? p.tap(selector) : p.click(selector));
    if (mobile)
      await p.evaluate(() =>
        __park.selectFacility("lighthouse", { focus: true }),
      );
    else await press(".poi-label[data-id=lighthouse]");
    await p.waitForFunction(() => !__park.world.tween);
    const clearance = await p.evaluate(() => {
      const w = __park.world,
        t = w.train;
      const points = t.curve.getSpacedPoints(4000);
      const section = points.filter(
        (p) => p.x < -160 && Math.abs(p.z + 48) < 6.5,
      );
      let best = Infinity;
      points.forEach((p, i) => {
        const d = Math.hypot(p.x + 178, p.z + 38);
        if (d < best) {
          best = d;
          t.trainT = i / 4000;
        }
      });
      t.update(0, w.camera);
      return Math.max(...section.map((p) => Math.abs(p.x + 178)));
    });
    assert.ok(Number.isFinite(clearance) && clearance < 1.5);
    await p.waitForTimeout(1200);
    await shot("bay");
    if (reduce) {
      const read = () =>
        p.evaluate(() => {
          const w = __park.world;
          const get = (name) => w.scene.getObjectByName(name);
          return {
            time: w.time,
            seat: w.lighthouse.seat(w.camera.position.clone()).toArray(),
            reef: get("Reef shoal").position.toArray(),
            water: ["Azure bay", "Beacon pool", "Estuary 2"].map(
              (name) => get(name).material.uniforms.time.value,
            ),
            spray: get("Beacon spray").visible,
          };
        });
      const { time, ...first } = await read();
      await p.waitForTimeout(900);
      const { time: later, ...second } = await read();
      assert.ok(later > time);
      assert.deepEqual(first, second);
      assert.deepEqual(first.water, [0, 0, 0]);
      assert.equal(first.spray, false);
      console.log({ mobile, time, later, first, second });
    }
    const cycle = await p.evaluate(() => {
      const w = __park.world,
        ride = w.lighthouse;
      const sample = () => ride.seat(w.camera.position.clone());
      ride.board();
      const start = sample();
      let peak = 0;
      for (let i = 1; i <= 480; i++) {
        ride.update(i * 0.05, 0.05, w.train.engine.position, false);
        peak = Math.max(peak, sample().y);
      }
      return [peak, start.distanceTo(sample())];
    });
    assert.ok(cycle[0] > 22 && cycle[1] < 0.001);

    await press("#boardLighthouse");
    await p.waitForFunction(() => __park.world.camera.position.y < 14);
    await press(".wheel-top");
    await p.waitForFunction(() => __park.world.camera.position.y > 22);
    await shot("seat");
    const pos = () => p.evaluate(() => __park.world.camera.position.toArray());
    const start = await pos();
    await p.waitForTimeout(300);
    assert.deepEqual(start, await pos());
    await press(".wheel-pause");
    await p.waitForTimeout(500);
    assert.notDeepEqual(start, await pos());
    await press(".balloon-view");
    await shot("out");
    await press(".wheel-exit");
    await p.waitForFunction(() => !__park.world.isRiding());
    assert.deepEqual(errors, []);
    await p.close();
    console.log(mobile ? "mobile" : "desktop", "passed", clearance);
  }
} finally {
  await browser.close();
  await server.close();
}
