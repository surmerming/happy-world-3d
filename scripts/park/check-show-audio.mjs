import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright-core");
const { createServer } = await import(require.resolve("vite"));
const server = await createServer({
  server: { host: "127.0.0.1", port: 5296, hmr: false },
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(14000);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const check = async (label, on, delay = 440) => {
  await p.waitForTimeout(delay);
  const peak = await p.evaluate(() => {
    const data = new Float32Array(meter.fftSize);
    meter.getFloatTimeDomainData(data);
    return Math.max(...data.map(Math.abs));
  });
  console.log(label, peak);
  assert.equal(peak > 0.0005, on, label);
};
try {
  await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await p.waitForFunction(() => window.__park?.world.train);
  await p.waitForTimeout(800);
  await p.click("#trainBtn");
  console.log(
    await p.evaluate(async () => {
      window.a = (await import("/prototype/park-3d/core/audio.ts")).audio;
      window.meter = a.ctx.createAnalyser();
      meter.fftSize = 4096;
      a.master.connect(meter);
      window.train = __park.world.train;
      window.events = [];
      for (const key of [
        "splash",
        "cheer",
        "ballTap",
        "whoosh",
        "brake",
        "trainBell",
        "clack",
      ]) {
        const old = a[key].bind(a);
        a[key] = (...args) => {
          events.push(key);
          return old(...args);
        };
      }
      return [
        a.ctx.state,
        Object.keys(__park.config.interiors).filter(
          (k) => __park.config.interiors[k].show,
        ),
      ];
    }),
  );
  await check("running", true);
  await p.click("#trainSound");
  await check("mute", false, 620);
  await p.click("#trainSound");
  await check("unmute", true);
  await p.evaluate(() => {
    for (let i = 0; i < 600 && !train.paused; i++)
      train.update(0.05, __park.world.camera);
  });
  assert.ok(
    await p.evaluate(
      () =>
        train.paused &&
        ["clack", "brake", "trainBell"].every((k) => events.includes(k)),
    ),
  );
  await check("station", false, 1500);
  await p.click("#rideContinue");
  await check("continue", true);
  await p.click("#trainBtn");
  await check("exit", false);
  for (const key of [
    "dolphin_theater",
    "sea_lion_theater",
    "beluga_theater",
    "center_lake",
  ]) {
    await p.evaluate(
      (k) =>
        __park.openInterior(
          __park.config.facilities.find((f) => f.interior === k),
        ),
      key,
    );
    await p.click("[data-act=seat]");
    await p.waitForFunction(
      () => __park.getInterior()?.controller?.phase === "playing",
    );
    await check(key, true);
    const result = await p.evaluate(() => {
      const w = __park.getInterior().controller;
      events.length = 0;
      for (let i = 0; i < w.cfg.duration * 20; i++) w.update(0.05, i * 0.05);
      const bar = document.querySelector(".show-bar");
      return [bar.scrollWidth <= bar.clientWidth, [...new Set(events)]];
    });
    assert.ok(result[0] && result[1].includes("cheer"));
    if (key !== "center_lake")
      assert.ok(result[1].includes("splash") && result[1].includes("whoosh"));
    if (["dolphin_theater", "sea_lion_theater"].includes(key))
      assert.ok(result[1].includes("ballTap"));
    await p.click("[data-sound]");
    await check("mute", false, 630);
    await p.click("[data-sound]");
    await check("unmute", true);
    await p.click("[data-act=pause]");
    await check("pause", false);
    await p.click("[data-act=replay]");
    await check("replay", true);
    await p.evaluate(() => __park.getInterior().exit());
    await check("exit", false);
    await p.waitForFunction(() => !__park.getInterior() && !__park.world.tween);
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await b.close();
  await server.close();
}
