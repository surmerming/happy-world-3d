import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "56";
const dir = +round >= 57
  ? "docs/park-3d/v2/57/" + (process.argv.includes("--retest") ? "retest" : round) + "/lake"
  : "docs/park-3d/v2/49/" + round;
mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  for (const quality of +round >= 52 ? ["high", "medium", "low"] : ["high"]) {
    const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=" + quality);
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content:
        "#loading,.label-layer,.topbar,.exp-dock,.zoom-ctl,#legend{display:none!important}",
    });
    const lake = await p.evaluate(() => {
      const w = __park.world,
        l = w.water.lake;
      if (w.scene.getObjectByName("Lake lilies")) {
        const g = w.scene.getObjectByName("Lake lilies").geometry;
        g.computeBoundingBox();
        if (!Number.isFinite(g.boundingBox.max.y))
          throw Error("Invalid lily geometry");
      }
      w.clock.getDelta = () => 0;
      // Keep hourly automatic shows out of the fixed-time comparison.
      w.tide.update = (night) => {
        w.tide.night.value = +night;
      };
      w.controls.target.set(l.cx, 0, l.cz);
      w.camera.position.set(l.cx + 6, 49, l.cz + 69);
      w.controls.update();
      return l;
    });
    const clearance = await p.evaluate(() => {
      const scene = __park.world.scene;
      const pads =
        scene.getObjectByName("Lake lilies").geometry.attributes.position;
      const jets =
        scene.getObjectByName("FountainStreams").children[0].geometry.attributes
          .source;
      let nozzle = Infinity,
        duck = Infinity,
        island = Infinity,
        shore = Infinity;
      for (let i = 0; i < pads.count; i++) {
        const x = pads.getX(i),
          z = pads.getZ(i);
        for (let j = 0; j < jets.count; j++)
          nozzle = Math.min(
            nozzle,
            Math.hypot(x - jets.getX(j), z - jets.getZ(j)),
          );
        duck = Math.min(duck, Math.hypot(x + 15, z + 7) - 6);
        island = Math.min(
          island,
          Math.hypot(x - 29 * Math.sign(x), z + 12 - 3 * Math.sign(x)) - 5.6,
        );
        shore = Math.min(shore, 23 * (1 - Math.hypot(x / 38, (z + 12) / 23)));
      }
      return { nozzle, duck, island, shore };
    });
    console.log(quality, lake, clearance);
    if (+round >= 56) {
      assert(
        clearance.nozzle > 1 &&
          clearance.duck > 1 &&
          clearance.island > 0 &&
          clearance.shore > 0,
      );
      writeFileSync(
        dir + "/clearance-" + quality + ".json",
        JSON.stringify(clearance, null, 2) + "\n",
      );
    }
    for (const mode of [
      "day",
      "dawn",
      "sunset",
      "night",
      "rain",
      "show",
      "finale",
    ]) {
      const data = await p.evaluate(async (mode) => {
        const w = __park.world;
        w.setSunset(
          mode === "sunset",
          ["night", "show", "finale"].includes(mode),
          mode === "dawn",
        );
        w.sky.weather = mode === "rain" ? 1 : 0;
        w.time = mode === "show" ? 6 : 27;
        w.tide.phase.value = mode === "finale" ? 11 : -1;
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const u = w.scene.getObjectByName("LAKE__center").material.uniforms;
        const birds = [];
        w.scene.traverse((o) => {
          if (o.name === "Lake duck") birds.push(o);
        });
        const tracked = u.uDucks?.value.filter(
          (d, i) =>
            Math.abs(d.x - birds[i].position.x) < 0.001 &&
            Math.abs(d.y - birds[i].position.z) < 0.001 &&
            Math.abs(Math.hypot(d.z, d.w) - 1) < 0.001,
        ).length;
        return {
          tracked,
          mode,
          lilies:
            w.scene.getObjectByName("Lake lilies")?.geometry.attributes.position
              .count,
          calls: w.renderer.info.render.calls,
          probe: w.galleryProbe?.width ?? 0,
          night: u.uNight.value,
          warmth: u.uWarm?.value,
          rain: u.uRain?.value,
          glow: u.uPressure?.value,
          pressure:
            w.scene.getObjectByName("FountainStreams").children[0].material
              .uniforms.power.value,
        };
      }, mode);
      assert.deepEqual(errors, []);
      if (+round >= 55) assert.equal(data.tracked, 4);
      if (+round >= 54) assert(data.lilies > 0);
      assert.equal(data.pressure > 0, ["show", "finale"].includes(mode));
      if (+round >= 52) {
        assert.equal(data.pressure, data.glow);
        assert.equal(data.probe, { low: 0, medium: 64, high: 128 }[quality]);
      }
      assert.equal(data.night, +["night", "show", "finale"].includes(mode));
      if (+round >= 49)
        assert.equal(
          data.warmth,
          mode === "sunset" ? 1 : mode === "dawn" ? -1 : 0,
        );
      if (+round >= 51) assert.equal(data.rain, +(mode === "rain"));
      report.push({ quality, ...data });
      await p.screenshot({
        path: dir + "/" + quality + "-" + mode + ".jpg",
        quality: 90,
      });
    }
    if (+round >= 52) {
      await p.emulateMedia({ reducedMotion: "reduce" });
      await p.waitForFunction(
        () =>
          __park.world.scene.getObjectByName("LAKE__center").material.uniforms
            .uTime.value === 0,
      );
    }
    if (+round >= 55)
      assert(
        await p.evaluate(() =>
          __park.world.water.ducks.every((d) => d.lengthSq() === 0),
        ),
      );
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2) + "\n");
} finally {
  await browser.close();
  await server.close();
}
