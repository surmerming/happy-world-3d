import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
if (!/^(75|retest)$/.test(round)) throw Error("Specify round");
const portrait = process.argv.includes("--portrait");
const english = process.argv.includes("--en");
const dir =
  "docs/park-3d/v2/68/" +
  round +
  (portrait ? "/portrait" : "") +
  (english ? "/en" : "");
mkdirSync(dir, { recursive: true });
const checks = [];
const server = await createServer({
  logLevel: "error",
  server: { host: "127.0.0.1", hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  for (const quality of portrait || round === "75"
    ? ["low"]
    : ["high", "medium", "low"]) {
    const errors = [];
    const page = await browser.newPage({
      hasTouch: portrait,
      viewport: portrait
        ? { width: 390, height: 844 }
        : { width: 960, height: 600 },
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      server.resolvedUrls.local[0] +
        "?quality=" +
        quality +
        (english ? "&lang=en" : ""),
    );
    await page.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    const shot = async (name) =>
      page.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 92,
      });
    const style = await page.addStyleTag({
      content:
        "#loading,.label-layer,.topbar,.exp-dock,.zoom-ctl,#legend{display:none!important}",
    });
    for (const [x, z, h, d, name] of [
      [-100, 17, 25, 8, "bend"],
      [-83, 34, 18, 8, "bank"],
      [-81, 39, 34, 12, "night"],
      [-81, 39, 34, 12, "falls"],
      [-83, 34, 18, 8, "still"],
    ]) {
      await page.emulateMedia({
        reducedMotion: name === "still" ? "reduce" : "no-preference",
      });
      const time = await page.evaluate(
        async ([x, z, h, d, name]) => {
          const w = __park.world;
          w.clock.getDelta = () => 0;
          w.time = 8;
          w.setSunset(false, name === "night", false);
          w.controls.target.set(x, 0, z);
          w.camera.position.set(x, h, z + d);
          w.controls.update();
          for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
          return w.scene.getObjectByName("ENV__rapids").material.uniforms.time
            .value;
        },
        [x, z, h, d, name],
      );
      assert.equal(time, name === "still" ? 0 : 8);
      checks.push({ quality, name, time });
      await shot(name);
    }
    await style.evaluate((el) => el.remove());
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      const w = __park.world;
      delete w.clock.getDelta;
      w.setSunset(false, false, false);
      __park.selectFacility("river_rafting");
    });
    await page.waitForFunction(() => !__park.world.tween);
    await page.click("#enterInterior");
    await page.waitForFunction(
      () =>
        __park.getInterior()?.controller?.path &&
        !__park.getInterior().approach,
    );
    await page
      .getByText(english ? "Board raft" : "上船出发", { exact: true })
      .click();
    await page.waitForFunction(
      () => __park.getInterior().controller.phase === "riding",
    );
    await page.evaluate(() => {
      const c = __park.getInterior().controller;
      c.tick = c.update.bind(c);
      c.update = () => {};
    });
    const bridges = await page.evaluate(() => {
      const c = __park.getInterior().controller;
      const mesh = c.ctx.glb.getObjectByName("ENV__canyon");
      const ray = new __park.world.raycaster.constructor();
      ray.ray.direction.set(0, 1, 0);
      return [181, 277, 372].map((index) => {
        const t = index / 528;
        const center = c.curve.getPoint(t),
          along = c.curve.getTangent(t);
        const side = along.clone().set(-along.z, 0, along.x);
        let minGap = Infinity,
          hits = 0;
        for (let x = -3; x <= 3; x += 0.5)
          for (let z = -1; z <= 1; z += 0.5) {
            ray.ray.origin
              .copy(center)
              .addScaledVector(side, x)
              .addScaledVector(along, z);
            ray.ray.origin.y += 0.077;
            const deck = ray.intersectObject(mesh, false)[0];
            if (deck) {
              hits++;
              minGap = Math.min(minGap, deck.distance);
            }
          }
        return { index, hits, minGap };
      });
    });
    console.log(quality, bridges);
    for (const b of bridges)
      assert(b.hits >= 55 && b.minGap > 5 && b.minGap < 6);
    writeFileSync(
      dir + "/bridges-" + quality + ".json",
      JSON.stringify(bridges, null, 2),
    );
    for (const [index, offset, mode, still] of [
      [161, -9, "front"],
      [264, -9, "front"],
      [337, -9, "front"],
      [277, 0, "seat"],
      [372, 0, "seat"],
      [181, -15, "seat"],
      [181, -7, "seat"],
      [181, 0, "seat"],
      [216, -5, "front"],
      [277, -15, "seat"],
      [277, -6, "seat"],
      [277, 9, "chase"],
      [372, -15, "seat"],
      [372, -6, "seat"],
      [216, -5, "front", true],
    ]) {
      await page.emulateMedia({
        reducedMotion: still ? "reduce" : "no-preference",
      });
      const data = await page.evaluate(
        async ([index, offset, mode]) => {
          const c = __park.getInterior().controller;
          const d = c.curve.getLengths(528)[index] + offset;
          c.carU = d / c.length;
          c.viewMode = mode;
          c.chaseInit = false;
          c.carSpeed = 6;
          c.syncViewBtn();
          c.tick(0, 8);
          // Let FOV and steering settle without moving off the sample.
          c.dtLast = 0.05;
          for (let step = 0; step < 48; step++) c.applyTrackView(0.05, 8);

          await new Promise(requestAnimationFrame);
          return {
            d,
            eye: c.ctx.camera.position.toArray(),
            fov: c.ctx.camera.fov,
            clipped:
              c.elStatus.scrollWidth > c.elStatus.clientWidth ||
              [...c.elBar.children].some(
                (el) =>
                  el.getBoundingClientRect().right > innerWidth ||
                  el.getBoundingClientRect().left < 0,
              ),
            time: c.riverTime.value,
          };
        },
        [index, offset, mode],
      );
      assert.equal(data.clipped, false);
      assert.equal(data.time, still ? 0 : 8);
      const name = still ? "ride-still" : mode + "-" + index + "-" + offset;
      checks.push({ quality, name, ...data });
      await shot(name);
    }
    if (quality === "low" && !portrait) {
      const sight = await page.evaluate(() => {
        const c = __park.getInterior().controller;
        const mesh = c.ctx.glb.getObjectByName("ENV__canyon");
        const ray = new __park.world.raycaster.constructor();
        const cam = c.ctx.camera;
        ray.far = 30;
        return ["seat", "front", "chase"].map((mode) => {
          c.viewMode = mode;
          c.chaseInit = false;
          c.carSpeed = 6;
          let min = 30,
            where = null,
            count = 0;
          for (let d = 65; d <= 240; d++) {
            c.carU = d / c.length;
            c.tick(0, 8);
            // Sample the centre of the view after the camera reaches this position.
            c.applyTrackView(2, 8);
            ray.ray.origin.copy(cam.position);
            cam.getWorldDirection(ray.ray.direction);
            const hit = ray.intersectObject(mesh, false)[0];
            if (hit && hit.distance < min) {
              min = hit.distance;
              where = d;
            }
            count++;
          }
          return { mode, min, where, count };
        });
      });
      console.log(sight);
      writeFileSync(dir + "/sight.json", JSON.stringify(sight, null, 2));
      for (const sample of sight) assert(sample.min > 3);
    }
    const calm = await page.evaluate(() => {
      const c = __park.getInterior().controller;
      c.viewMode = "seat";
      const pose = (t) => {
        c.tick(0, t);
        return [
          ...c.ctx.camera.position.toArray(),
          ...c.ctx.camera.quaternion.toArray(),
          c.ctx.camera.fov,
        ];
      };
      const a = pose(8),
        b = pose(12);
      c.carU = 0;
      c.carSpeed = 0;
      let peak = 0,
        fx = 0;
      for (let i = 0; i < 2000 && !c.lap; i++) {
        c.tick(0.05, i * 0.05);
        peak = Math.max(peak, c.carSpeed);
        fx = Math.max(fx, c.fxIntensity, c.fxSpeed01);
      }
      return { a, b, peak, fx, lap: c.lap, time: c.riverTime.value };
    });
    assert.deepEqual(calm.a, calm.b);
    assert(
      calm.peak > 12 && calm.lap === 1 && calm.time === 0 && calm.fx === 0,
    );
    writeFileSync(
      dir + "/calm-" + quality + ".json",
      JSON.stringify(calm, null, 2),
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(checks, null, 2));
  console.log(round, checks.length, "passed");
} finally {
  await browser?.close();
  await server.close();
}
