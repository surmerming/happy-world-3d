import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = process.env.CANOPY_SHOTS ?? "docs/park-3d/v2/135/" + round;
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
    const p = await browser.newPage({
      viewport: { width: 960, height: 600 },
      reducedMotion: quality === "low" ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(
      server.resolvedUrls.local[0] + "?quality=" + quality + "&lang=zh",
    );
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
    });
    for (const [name, x, y, z, a, b, c] of [
      ["tree", 157, 22, 49, 170, 16, 2],
      ["bridge", 164, 15, 7, 163, 16, 1],
      ["bough", 162, 16, 5, 162, 15.8, 2],
      ["night", 153, 16, 33, 170, 14, 2],
    ]) {
      const result = await p.evaluate(
        async ([name, x, y, z, a, b, c]) => {
          const w = __park.world;
          w.setActive(false);
          w.setSunset(false, name === "night", false);
          w.sky.season = 1;
          w.updateRides(1.8, 0);
          w.sky.update(8, -1);
          const cam = w.camera;
          cam.position.set(x, y, z);
          cam.lookAt(a, b, c);
          cam.fov = 52;
          cam.updateProjectionMatrix();
          w.treeLod?.update(cam);
          w.renderer.render(w.scene, cam);
          return {
            eye: cam.position.toArray(),
            triangles: w.renderer.info.render.triangles,
          };
        },
        [name, x, y, z, a, b, c],
      );
      report.push({ quality, name, ...result });
      await p.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 90,
      });
    }
    if (round !== "before") {
      const weather = await p.evaluate(() => {
        const w = __park.world,
          pollen = w.scene.getObjectByName("Canopy pollen"),
          shafts = w.scene.getObjectByName("Canopy sunbeams");
        const night = pollen.visible || shafts.visible;
        w.setSunset(false, false, false);
        const modes = [0, 1, 2, 3, 0].map((mode, i) => {
          w.sky.weather = mode;
          w.updateRides(i, 0);
          return [
            pollen.visible,
            shafts.visible,
            pollen.geometry.attributes.position.getY(0),
          ];
        });
        return { night, modes };
      });
      report.at(-1).weather = weather;
      assert.equal(weather.night, false);
      weather.modes.forEach(([p, s], i) =>
        assert.ok(p === s && s === (i === 0 || i === 4)),
      );
      assert.equal(
        weather.modes[0][2] === weather.modes[4][2],
        quality === "low",
      );
      const movement = await p.evaluate(() => {
        const w = __park.world,
          body = w.scene.getObjectByName("Canopy squirrel");
        const frames = [];
        for (let i = 0; i <= 96; i++) {
          w.updateRides(i / 12, 0);
          frames.push([
            ...body.position.toArray(),
            body.getObjectByName("Brush").rotation.z,
          ]);
        }
        const span = (i) =>
          Math.max(...frames.map((f) => f[i])) -
          Math.min(...frames.map((f) => f[i]));
        return {
          samples: frames.length,
          dx: span(0),
          dy: span(1),
          tail: span(3),
          loop: frames[0].every(
            (n, i) => Math.abs(n - frames.at(-1)[i]) < 1e-5,
          ),
        };
      });
      report.at(-1).movement = movement;
      console.log(quality, movement);
      assert.ok(movement.loop);
      if (quality === "low")
        assert.equal(movement.dx + movement.dy + movement.tail, 0);
      else
        assert.ok(
          movement.dx > 3.6 && movement.dy > 0.09 && movement.tail > 0.2,
        );
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
