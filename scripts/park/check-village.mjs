import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = process.env.VILLAGE_SHOTS ?? "docs/park-3d/v2/135/" + round;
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
      ["train"],
      ["slide", -74, 2, -99, -69, 1, -96.4],
      ["snowman", -75, 1.6, -114, -71, 1, -114],
      ["aurora", -112, 46, -28, -108, 66, -168],
      ["plot", -74, 32, -104, -74, 0, -104],
      ["walk", -77, 2, -112, -70, 1, -104],
      ["family", -74.4, 1.1, -108, -71, 0.63, -108],
      ["front", -76, 2, -106, -69, 1, -106],
      ["track", -104, 11, -110, -79, 4, -109],
      ["night", -77, 3, -103, -70, 1, -106],
    ]) {
      const result = await p.evaluate(
        async ([name, x, y, z, a, b, c]) => {
          const w = __park.world;
          w.setActive(false);
          w.setSunset(false, ["night", "aurora"].includes(name), false);
          w.sky.season = { spring: 0, autumn: 2, winter: 3 }[name] ?? 1;
          w.updateRides(8, 0);
          w.sky.update(8, -1);
          const cam = w.camera;
          if (name === "train") {
            const t = w.train;
            t.trainT = t.stations.find((s) => s.station.id === "polar_world").t;
            t.update(0, cam);
            const car = t.carriages[0];
            const wrap = car.getObjectByName("Snow coach");
            wrap.geometry.computeBoundingBox();
            const { min, max } = wrap.geometry.boundingBox;
            if (
              min.x < -1.09 ||
              max.x > 1.09 ||
              max.y > 3.52 ||
              min.y < 1.23 ||
              min.z < -1.85 ||
              max.z > 1.85
            )
              throw Error("Coach trim out of bounds");
            const local = (x, y, z) =>
              car.localToWorld(cam.position.clone().set(x, y, z));
            cam.position.copy(local(4, 2.65, 1.5));
            cam.lookAt(local(0, 1.8, 0));
          } else {
            cam.position.set(x, y, z);
            cam.lookAt(a, b, c);
          }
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
          snow = w.scene.getObjectByName("Polar flurries"),
          sky = w.scene.getObjectByName("Aurora");
        const sample = () => [
          snow.geometry.attributes.position.getY(0),
          sky.position.y,
        ];
        const initial = sample();
        if (!sky.visible || !snow.visible) throw Error("Missing polar night");
        w.sky.update(10, -1);
        const after = sample();
        w.setSunset(false, false, false);
        const hidden = [1, 2, 3].map((mode) => {
          w.sky.weather = mode;
          w.sky.update(11, -1);
          return !snow.visible;
        });
        return {
          initial,
          after,
          hidden,
          day: sky.visible,
          count: snow.geometry.attributes.position.count,
        };
      });
      report.at(-1).weather = weather;
      assert.ok(weather.hidden.every(Boolean) && !weather.day);
      for (let i = 0; i < 2; i++)
        assert.equal(
          weather.initial[i] === weather.after[i],
          quality === "low",
        );
      const clearance = await p.evaluate(() => {
        const w = __park.world,
          get = (n) => w.scene.getObjectByName(n);
        const roads = JSON.parse(get("ENV__roads").userData.paths)
          .flat()
          .filter(([x, b]) => x > -90 && x < -50 && b > 80 && b < 135);
        const rails = w.train.curve
          .getSpacedPoints(3200)
          .filter((q) => q.x > -100 && q.x < -40 && q.z < -80);
        return ["Village", "Windows", "Penguins"]
          .map((name) => get("ENV__polar" + name))
          .filter(Boolean)
          .map((m) => {
            let road = Infinity,
              rail = Infinity;
            const a = m.geometry.attributes.position;
            for (let i = 0; i < a.count; i++) {
              const x = a.getX(i),
                z = a.getZ(i);
              for (const [u, v] of roads)
                road = Math.min(road, (x - u) ** 2 + (z + v) ** 2);
              for (const q of rails)
                rail = Math.min(rail, (x - q.x) ** 2 + (z - q.z) ** 2);
            }
            return {
              name: m.name,
              triangles: a.count / 3,
              road: Math.sqrt(road),
              rail: Math.sqrt(rail),
            };
          });
      });
      report.at(-1).clearance = clearance;
      console.log(quality, clearance);
      assert.equal(clearance.length, 3);
      for (const m of clearance)
        assert.ok(
          Number.isFinite(m.road + m.rail) && m.road > 3 && m.rail > 2.7,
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
