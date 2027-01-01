import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2]?.startsWith("--") ? "retest" : process.argv[2] ?? "retest";
if (!/^(6[7-9]|retest)$/.test(round)) throw Error("Specify round");
const dir = process.env.MELTWATER_SHOTS ?? (process.argv.includes("--rainforest")
  ? "docs/park-3d/v2/68/" + (process.argv.includes("--final") ? "72" : "retest") + "/meltwater"
  : "docs/park-3d/v2/57/" + round);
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
  for (const quality of ["high", "medium", "low"]) {
    const errors = [];
    const page = await browser.newPage({
      viewport: { width: 960, height: 600 },
    });
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.resolvedUrls.local[0] + "?quality=" + quality);
    await page.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    const report = await page.evaluate(() => {
      const world = __park.world;
      const creek = world.scene.getObjectByName("ENV__meltwater");
      const ray = new world.raycaster.constructor();
      const names = [
        "ENV__terrain",
        "ENV__iceLakeShore",
        "POI__center_lake",
        "POI__river_rafting",
        "ENV__crags",
        "ENV__glacier",
        "ENV__glacierRidge",
        "ENV__glacierCrystals",
        "ENV__guests",
        "ENV__roads",
        "ENV__furniture",
      ];
      const blockers = names
        .map((n) => world.scene.getObjectByName(n))
        .filter(Boolean);
      // The decorative shore opts out of pointer picking. Test a clone with
      // the standard mesh raycast so this check includes the frozen plates.
      const shore = blockers.find(o => o.name === "ENV__iceLakeShore");
      if (shore) blockers.push(shore.clone(false));
      const { position, uv } = creek.geometry.attributes;
      const banks = world.scene.getObjectByName("ENV__creek_banks");
      const bridges = [
        { x: -55.8, z: -50, angle: 2.6, width: 5.2 },
        { x: -34, z: -31.6, angle: 1.28, width: 5.4 },
      ].map(({ x, z, angle, width }) => {
        let gap = Infinity,
          samples = 0;
        // Shoot through the central 3 m of the channel, avoiding railings.
        // Both displacement terms can crest at once. Source and lake dips
        // only lower the surface, so .043 is a conservative upper bound.
        for (let u = -1.5; u <= 1.5; u += 0.25) {
          for (let v = -width / 2 + 0.25; v < width / 2 - 0.2; v += 0.25) {
            const px = x + u * Math.cos(angle) - v * Math.sin(angle);
            const pz = z - u * Math.sin(angle) - v * Math.cos(angle);
            ray.ray.origin.set(px, 5, pz);
            ray.ray.direction.set(0, -1, 0);
            const water = ray.intersectObject(creek, false)[0];
            if (!water) continue;
            ray.ray.origin.set(px, water.point.y + 0.043, pz);
            ray.ray.direction.set(0, 1, 0);
            const deck = ray.intersectObject(banks, false)[0];
            if (deck) {
              gap = Math.min(gap, deck.distance);
              samples++;
            }
          }
        }
        return { x, z, gap, samples };
      });
      const points = [];
      const blocked = [];
      for (let i = 0; i < position.count; i++) {
        if (Math.abs(uv.getX(i) - 0.5) > 0.002) continue;
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i);
        points.push(y);

        ray.ray.origin.set(x, 30, z);
        ray.ray.direction.set(0, -1, 0);
        const hit = ray.intersectObjects(blockers, true)[0];
        if (hit && hit.point.y > y + 0.05)
          blocked.push([hit.object.name, Math.round(x), Math.round(z)]);
      }
      return {
        bridges,
        count: points.length,
        low: Math.min(...points),
        high: Math.max(...points),
        blocked,
      };
    });

    assert.ok(report.count >= 190 && report.low < -0.35 && report.high > 0.7);
    assert.deepEqual(report.blocked, []);
    for (const bridge of report.bridges)
      assert(bridge.samples > 160 && bridge.gap > 0.3, JSON.stringify(bridge));
    await page.addStyleTag({
      content:
        "#loading,.label-layer,.topbar,.exp-dock,.zoom-ctl,#legend{display:none!important}",
    });
    await page.evaluate(() => {
      const w = __park.world;
      w.clock.getDelta = () => 0;
      w.tide.update = (night) => {
        w.tide.night.value = +night;
      };
      w.tide.phase.value = -1;
    });
    for (const [x, z, h, d, name] of [
      [-51, -42, 135, 30, "route"],
      [-29, -30, 30, 28, "outlet"],
      [-43, -64, 32, 46, "falls"],
      [-56, -65, 20, 37, "impact"],
      [-43, -64, 32, 46, "night"],
      [-43, -64, 32, 46, "rain"],
      [-77, -26, 46, 32, "basin"],
      [-77, -26, 46, 32, "basin-night"],
      [-56, -65, 20, 37, "quiet"],
      [-56, -65, 20, 37, "still"],
    ]) {
      await page.emulateMedia({
        reducedMotion: name === "still" ? "reduce" : "no-preference",
      });
      const state = await page.evaluate(
        async ([x, z, h, d, name]) => {
          const w = __park.world;
          w.setSunset(false, name.endsWith("night"), false);
          w.sky.weather = +(name === "rain");
          w.time = ["quiet", "still"].includes(name) ? 28 : 8;
          w.controls.target.set(x, 0, z);
          w.camera.position.set(x, h, z + d);
          w.controls.update();
          for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
          const obj = (n) => w.scene.getObjectByName(n);
          const foam = obj("Icefall foam");
          return {
            riverNight: obj("ENV__rapids").material.uniforms.night.value,
            wakes: Array.from(
              obj("ENV__rapids").material.uniforms.wakeSpeeds.value,
            ),
            mist: obj("Icefall mist")?.geometry.instanceCount ?? 0,
            foam: foam?.geometry.attributes.position.count,
            stream: obj("ENV__meltwater").material.uniforms.time.value,
            falls: obj("ENV__falls").material.uniforms.time.value,
            bow: obj("Mist rainbow").visible,
            calls: w.renderer.info.render.calls,
          };
        },
        [x, z, h, d, name],
      );
      assert.equal(state.foam, 18);

      assert.equal(state.mist, { high: 144, medium: 72, low: 0 }[quality]);
      assert.equal(
        state.stream,
        name === "still" ? 0 : name === "quiet" ? 28 : 8,
      );
      assert.equal(state.falls, state.stream);

      assert.equal(
        state.bow,
        !["night", "basin-night", "rain", "quiet"].includes(name),
      );
      assert.equal(state.riverNight, +name.endsWith("night"));
      assert.equal(state.wakes.length, 5);
      if (name === "still") assert(state.wakes.every((speed) => speed === 0));
      else assert(state.wakes.some((speed) => speed > 5));
      checks.push({ quality, name, ...report, ...state });
      await page.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 92,
      });
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const speeds = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      const w = __park.world;
      const u = w.scene.getObjectByName("ENV__rapids").material.uniforms;
      const ranges = Array.from(u.boats.value, () => [Infinity, 0]);
      for (let step = 0; step < 1250; step++) {
        w.updateRides(step * 0.05, 0.05);
        u.wakeSpeeds.value.forEach((speed, i) => {
          ranges[i][0] = Math.min(ranges[i][0], speed);
          ranges[i][1] = Math.max(ranges[i][1], speed);
        });
      }
      return ranges;
    });
    assert(
      speeds.every(([min, max]) => min === 0 && max > 12 && max <= 15.61),
      JSON.stringify(speeds),
    );
    writeFileSync(dir + "/wakes-" + quality + ".json", JSON.stringify(speeds));
    assert.deepEqual(errors, []);
    await page.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(checks, null, 2));
  console.log(round, checks.length, "checks passed");
} finally {
  await browser?.close();
  await server.close();
}
