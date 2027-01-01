import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "09");
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5341 } });
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const report = [];
  for (const quality of ["high", "medium", "low"]) {
    const mobile = quality !== "high";
    const p = await b.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
      hasTouch: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const press = (s) => (mobile ? p.tap(s) : p.click(s));
    await p.goto(server.resolvedUrls.local[0] + "?quality=" + quality + "&lang=zh");
    await p.waitForFunction(() => window.__park && loading.classList.contains("done"));
    for (const mode of ["sunset", "night", "day", "sunset", "night"]) {
      await press("#sunset");
      await p.waitForFunction(
        (mode) =>
          __park.world.scene.userData.lightMode === mode &&
          __park.world.scene.getObjectByName("OrchardFireflies").visible === (mode === "night"),
        mode,
      );
    }
    const info = await p.evaluate(() => {
      const w = __park.world;
      return {
        motes: w.scene.getObjectByName("OrchardFireflies").geometry.attributes.position.count,
        reflection: w.galleryProbe?.width ?? 0,
        drops: w.scene.getObjectByName("FountainStreams").children[2].geometry.instanceCount,
      };
    });
    await p.screenshot({ path: dir + "/night-" + quality + ".jpg", quality: 88 });
    await press(".poi-label[data-id=tide_eye]");
    await press("#boardTide");
    const stops = [];
    for (let i = 0; i < 4; i++) {
      await press(".wheel-top");
      await p.waitForTimeout(300);
      stops.push(await p.innerText(".wheel-status span"));
    }
    assert.equal(new Set(stops).size, 4);
    await press(".tide-light");
    await p.waitForFunction(() => __park.world.tide.phase.value >= 0 && __park.world.tide.phase.value < 1);
    await p.waitForFunction(() => __park.world.tide.phase.value > 2.6);
    await p.screenshot({ path: dir + "/pearl-" + quality + ".jpg", quality: 86 });
    await p.waitForFunction(
      () =>
        __park.world.tide.phase.value > 10.65 &&
        __park.world.scene.getObjectByName("FountainStreams").children[0].material.uniforms.power.value > 1.1,
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await press(".tide-light");
    await p.waitForFunction(
      () =>
        __park.world.tide.phase.value === -1 &&
        __park.world.scene.getObjectByName("OrchardFireflies").material.uniforms.clock.value === 0,
    );
    await press(".wheel-exit");
    await p.waitForFunction(() => !__park.world.isRiding());
    assert.deepEqual(errors, []);
    report.push({ quality, ...info, stops });
    console.log(report.at(-1));
    await p.close();
  }
  assert.deepEqual(
    report.map((r) => r.reflection),
    [128, 64, 0],
  );
  assert(report[0].drops > report[1].drops && report[1].drops > report[2].drops);
  writeFileSync(dir + "/night.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await b.close();
  server.httpServer.close();
}
