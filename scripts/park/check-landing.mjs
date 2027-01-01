import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/97/" + round;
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
  for (const quality of round === "before"
    ? ["high"]
    : ["high", "medium", "low"]) {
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
        "#loading,.label-layer,.zoom-ctl,#legend{display:none!important}",
    });
    const shot = (name) =>
      p.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 91,
      });
    for (const [name, x, z, dx, h, dz] of [
      ["site", -191, 43, -5, 58, 8],
      ["bank", -195, 38, 1, 3, 16],
      ["bank2", -195, 52, 1, 3, -16],
      ["dock", -197, 44, -13, 7, 13],
    ]) {
      await p.evaluate(
        async ([x, z, dx, h, dz]) => {
          const w = __park.world;
          w.controls.target.set(x, -4, z);
          w.camera.position.set(x + dx, h, z + dz);
          w.controls.update();
          for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
        },
        [x, z, dx, h, dz],
      );
      await shot(name);
    }
    const calf = [];
    for (const [time, reduce] of [
      [2.4, false],
      [6, false],
      [2.4, true],
      [10, true],
    ]) {
      await p.emulateMedia({
        reducedMotion: reduce ? "reduce" : "no-preference",
      });
      const state = await p.evaluate(async (time) => {
        const w = __park.world,
          get = (n) => w.scene.getObjectByName(n);
        w.clock.getDelta = () => 0;
        w.time = time;
        w.controls.target.set(-234, -11, 36);
        w.camera.position.set(-219, -3, 42);
        w.controls.update();
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const spray = get("Calf spray"),
          whale = get("Bay calf");
        const ray = new w.raycaster.constructor();
        ray.ray.origin.set(-234, 10, 36);
        ray.ray.direction.set(0, -1, 0);
        return {
          count: spray.count,
          visible: spray.visible,
          pose: whale.matrixWorld.toArray(),
          sea: ray.intersectObject(get("Azure bay"))[0]?.point.y,
        };
      }, time);
      assert.equal(state.visible, !reduce && time === 2.4);
      assert.equal(state.count, { high: 48, medium: 28, low: 14 }[quality]);
      assert.ok(Math.abs(state.sea + 11.86) < 0.01, JSON.stringify(state));
      if (calf.length === 0) await shot("calf");
      calf.push(state);
    }
    assert.deepEqual(calf[2], calf[3]);
    const flight = [];
    for (const [time, reduce] of [
      [0, false],
      [6, false],
      [8, true],
      [16, true],
    ]) {
      await p.emulateMedia({
        reducedMotion: reduce ? "reduce" : "no-preference",
      });
      const state = await p.evaluate(async (time) => {
        const w = __park.world;
        w.clock.getDelta = () => 0;
        w.time = time;
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const bird = w.scene.getObjectByName("Estuary gulls");
        return { count: bird.userData.count, pose: bird.matrixWorld.toArray() };
      }, time);
      assert.equal(state.count, quality === "low" ? 3 : 5);
      flight.push(state);
    }
    assert.notDeepEqual(flight[0], flight[1]);
    assert.deepEqual(flight[0], flight[2]);
    assert.deepEqual(flight[2], flight[3]);
    await p.evaluate(() => {
      const w = __park.world;
      w.controls.target.set(-197, -4, 44);
      w.camera.position.set(-210, 7, 57);
      w.controls.update();
    });
    const lighting = [];
    for (const mode of ["sunset", "night", "still", "day"]) {
      await p.emulateMedia({
        reducedMotion:
          mode === "still" || quality === "low" ? "reduce" : "no-preference",
      });
      const sample = await p.evaluate(async (mode) => {
        const w = __park.world,
          get = (n) => w.scene.getObjectByName(n);
        w.setSunset(
          mode === "sunset",
          mode === "night" || mode === "still",
          false,
        );
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const u = get("Estuary 2").material.uniforms;
        return {
          mode,
          lights: get("Quay lights").visible,
          time: u.time.value,
          night: u.night.value,
        };
      }, mode);
      assert.equal(sample.lights, mode !== "day");
      assert.equal(
        sample.night,
        mode === "day" ? 0 : mode === "sunset" ? 0.32 : 1,
      );
      if (mode === "still" || quality === "low") assert.equal(sample.time, 0);
      lighting.push(sample);
      if (mode === "night" || mode === "sunset") await shot(mode);
    }
    const terrain = await p.evaluate(() => {
      const w = __park.world,
        r = new w.raycaster.constructor();
      r.ray.direction.set(0, -1, 0);
      return [
        [-192, 38],
        [-195.5, 34.86],
        [-195.5, 56.535],
        [-191, 30],
      ].map(([x, z]) => {
        r.ray.origin.set(x, 80, z);
        return ["ENV__terrain", "ENV__crags"].map((n) =>
          r.intersectObject(w.scene.getObjectByName(n)).map((h) => h.point.y),
        );
      });
    });
    assert.equal(terrain[0][1].length, 0);
    assert.ok(terrain[3][1][0] > terrain[3][0][0]);
    assert.ok(Math.abs(terrain[1][0][0] + 1.88) < 0.02);
    assert.ok(Math.abs(terrain[2][0][0] + 2.085) < 0.02);
    {
      const samples = await p.evaluate(async () => {
        const w = __park.world,
          get = (n) => w.scene.getObjectByName(n);
        w.clock.getDelta = () => 0;
        const out = [];
        for (const level of [0, 0.12, 0.24]) {
          w.scene.userData.hydro.marsh = 70 + (level / 0.24) * 52.5;
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          const dock = get("Bay landing");
          for (const name of ["Bay gangway", "Bay gangway south"]) {
            const mesh = get(name),
              pos = (z) =>
                mesh.localToWorld(mesh.position.clone().set(0, 0, z));
            const a = pos(0),
              b = pos(2.42);
            out.push({
              level,
              name,
              a: a.toArray(),
              b: b.toArray(),
              deck: dock.position.y + 0.22,
              water: get("Estuary 2").position.y,
            });
          }
        }
        return out;
      });
      for (const s of samples) {
        assert.ok(
          Math.abs(s.deck - s.b[1]) < 1e-6 &&
            Math.abs(s.water - s.level) < 1e-6 &&
            Math.abs(s.deck + 4.04 - s.level) < 1e-6,
          JSON.stringify(s),
        );
        assert.ok(Math.abs(Math.abs(s.b[2] - 45) - 3.88) < 1e-6);
      }
      const rain = await p.evaluate(() => {
        const w = __park.world;
        w.scene.userData.hydro.marsh = 70;
        w.sky.weather = 1;
        const result = [];
        for (let t = 17; t <= 320; t++) {
          w.updateRides(t, 1);
          if (t % 30 === 0) {
            const get = (n) => w.scene.getObjectByName(n);
            const dock = get("Bay landing");
            const ramp = get("Bay gangway");
            const y = ramp.localToWorld(
              ramp.position.clone().set(0, 0, 2.42),
            ).y;
            result.push({
              t,
              water: get("Estuary 2").position.y,
              base: dock.position.y,
              y,
            });
          }
        }
        w.sky.weather = 0;
        return result;
      });
      assert.ok(rain.at(-1).water > 0.23 && rain[0].water < 0.1);
      for (const s of rain)
        assert.ok(
          Math.abs(s.water - s.base - 4.26) < 1e-6 &&
            Math.abs(s.y - s.base - 0.22) < 1e-6,
        );
      report.push({ quality, terrain, samples, lighting, flight, rain, calf });
    }
    await p.click("#explore", { force: true });
    await p.click("#boat", { force: true });
    await p.evaluate(() => {
      for (let i = 0; i < 600; i++) __park.world.expedition.update(0.05);
    });
    await p.waitForFunction(
      () => __park.world.scene.getObjectByName("Swan ferry").position.x < -198,
    );
    await shot("arrival");
    await p.evaluate(() => {
      __park.world.time = 2.4;
    });
    await p.waitForTimeout(180);
    await shot("spout");
    await p.evaluate(() => {
      __park.world.time = 0;
    });
    await p.waitForTimeout(150);
    await shot("glide");
    await p.click("#stream");
    await p.evaluate(() => {
      for (let i = 0; i < 600; i++) __park.world.expedition.update(0.05);
    });
    await p.waitForFunction(
      () => __park.world.scene.getObjectByName("Swan ferry").position.x < -198,
    );
    await p.click("#endExp");
    assert.equal(
      await p.evaluate(
        () => __park.world.scene.getObjectByName("Swan ferry").visible,
      ),
      false,
    );
    assert.deepEqual(errors, []);
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
