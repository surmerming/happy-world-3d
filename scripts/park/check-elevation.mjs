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
  const heights = await p.evaluate(async () => {
    const w = __park.world,
      T = await import("/node_modules/three/build/three.module.js");
    const peak = (name) =>
      new T.Box3().setFromObject(w.scene.getObjectByName(name)).max.y;
    const deck = w.cable.stations.map((station) => station.position.y);
    const ray = new T.Raycaster();
    const terrain = w.scene.getObjectByName("ENV__terrain");
    const ground = (x, z) => {
      ray.set(new T.Vector3(x, 100, z), new T.Vector3(0, -1, 0));
      return ray.intersectObject(terrain)[0]?.point.y;
    };
    return {
      deck,
      ground: [ground(-96, -141), ground(96, -141)],
      snow: peak("POI__polar_world"),
      tunnel: peak("ENV__snow_ridge"),
      rail: ground(0, -132),
    };
  });
  console.log(heights);
  assert.ok(heights.snow > 50 && heights.tunnel > 34);
  assert.ok(heights.ground.every((y, i) => y > 20 && y < heights.deck[i]));
  assert.ok(heights.rail < 0.5);
  if (process.env.RIDGE_SHOTS) {
    await p.evaluate(() => {
      const w = __park.world;
      document.querySelector("#stage").classList.add("labels-off");
      w.controls.target.set(0, 23, -108);
      w.camera.position.set(92, 98, 190);
      w.camera.fov = 27;
      w.camera.updateProjectionMatrix();
    });
    await p.waitForTimeout(700);
    await p.screenshot({ path: "/tmp/highlands.jpg" });
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await s.close();
}
