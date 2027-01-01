import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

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
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 810 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      server.resolvedUrls.local[0] +
        "?quality=low&lang=" +
        (mobile ? "en" : "zh"),
    );
    await page.waitForFunction(() => window.__park?.world.train);
    await page.evaluate(() =>
      __park.selectFacility("treehouse", { focus: true }),
    );
    await page.waitForFunction(() => !__park.world.tween);
    const shot = async (name) => {
      if (process.env.TREE_SHOTS)
        await page.screenshot({
          path: process.env.TREE_SHOTS + "/" + name + ".jpg",
          quality: 94,
        });
    };
    await shot(mobile ? "mobile" : "tree");
    await page.click("#treeTrain");
    const result = await page.evaluate(async () => {
      const w = window.__park.world,
        t = w.train;
      w.active = false;
      const { Box3, Triangle, Vector3 } =
        await import("/node_modules/three/build/three.module.js");
      const site = w.poiObjects.find((o) => o.userData.poiId === "treehouse");
      site.updateMatrixWorld(true);
      // Only test solid faces near the train, excluding moving fireflies.
      const faces = [];
      site.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const attr = mesh.geometry.attributes.position;
        const vertex = (i) =>
          new Vector3()
            .fromBufferAttribute(attr, i)
            .applyMatrix4(mesh.matrixWorld);
        for (let i = 0; i < attr.count; i += 3) {
          const tri = new Triangle(vertex(i), vertex(i + 1), vertex(i + 2));
          if (
            [tri.a, tri.b, tri.c].some(
              (p) => Math.abs(p.x - 168) < 5 && p.y < 8,
            )
          )
            faces.push(tri);
        }
      });
      if (!faces.length) throw Error("Missing tunnel");
      const check = (box) => {
        if (faces.some((f) => box.intersectsTriangle(f)))
          throw Error(
            "Obstruction at " + box.getCenter(new Vector3()).toArray(),
          );
      };
      const cars = [t.engine, ...t.carriages];
      const passed = new Set();
      for (let i = 0; i < 460 && !t.getState().paused; i++) {
        t.update(0.04, w.camera);
        if (Math.abs(w.camera.position.z - 2) < 8)
          check(
            new Box3().setFromCenterAndSize(
              w.camera.position,
              new Vector3(0.6, 0.6, 0.6),
            ),
          );
        for (const car of cars) {
          if (Math.abs(car.position.z - 2) > 10) continue;
          car.updateMatrixWorld(true);
          check(new Box3().setFromObject(car, true).expandByScalar(0.15));
          if (car.position.z < 0) passed.add(car);
        }
      }
      return [passed.size, cars.length, t.getState().station?.id];
    });
    assert.equal(result[0], result[1]);
    assert.equal(result[2], "petting_zoo");
    assert.deepEqual(errors, []);
    console.log(mobile ? "mobile" : "desktop", result);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
