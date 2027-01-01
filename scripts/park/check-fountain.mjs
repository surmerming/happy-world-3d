import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", port: 5311, hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on("pageerror", console.error);
  await page.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await page.waitForFunction(() => window.__park?.world.train);
  // Inspect the materials actually drawn after garden styling, without clicking or zooming.
  const read = () =>
    page.evaluate(() => {
      const world = window.__park.world;
      const jets = world.scene.getObjectByName("FountainStreams");
      const pad = world.scene.getObjectByName("SplashPadWater");
      const drops = pad.getObjectByName("SplashPadDrops");
      const fountains = pad.children.filter(
        (obj) => obj.name === "FountainStreams",
      );
      return {
        dropY: drops.instanceMatrix.array[13],
        padClocks: fountains.map(
          (f) => f.children[1].material.uniforms.clock.value,
        ),
        time: world.time,
        clocks: jets.children.map((mesh) => mesh.material.uniforms.clock.value),
        visible: jets.visible && jets.children.every((mesh) => mesh.visible),
      };
    });
  await page.waitForTimeout(1500);
  const frame = () =>
    page.screenshot({
      clip: { x: 445, y: 232, width: 70, height: 62 },
    });
  const first = await frame();
  const before = await read();
  await page.waitForFunction(
    (t) => window.__park.world.time > t + 1,
    before.time,
  );
  const after = await read();
  const next = await frame();
  assert(!first.equals(next), "The lake image stayed frozen");
  console.log({ before, after });
  assert.notEqual(
    before.dropY,
    after.dropY,
    "Splash pad droplets stayed frozen",
  );
  assert.equal(after.padClocks.length, 2);
  after.padClocks.forEach((clock, i) =>
    assert(
      clock > before.padClocks[i] + 0.9,
      "Frozen splash pad fountain " + i,
    ),
  );
  assert(before.visible && after.visible);
  assert.equal(after.clocks.length, 3);
  after.clocks.forEach((clock, i) =>
    assert(clock > before.clocks[i] + 0.9, "Frozen fountain layer " + i),
  );
  if (process.env.PARK_PREVIEW) {
    await page.screenshot({ path: "/tmp/splash-map.jpg" });
    await page.evaluate(() => {
      const world = window.__park.world;
      world.controls.target.set(99, 2.5, 60);
      world.controls.minDistance = 10;
      world.camera.position.set(101, 20, 102);
      world.camera.lookAt(world.controls.target);
    });
    await page.waitForTimeout(640);
    await page.screenshot({ path: "/tmp/splash-close.jpg" });
  }
  for (const mode of ["garden", "classic"]) {
    if (mode === "classic") {
      await page.goto(server.resolvedUrls.local[0] + "?v=1&quality=low");
      await page.waitForFunction(() => window.__park?.world.train);
    }
    await page.evaluate(() => __park.selectFacility("center_lake"));
    await page.waitForFunction(() => !__park.world.tween);
    const layout = await page.evaluate(() => {
      const { scene, selectRing, water: { lake } } = __park.world;
      const source = scene.getObjectByName("FountainStreams").children[1].geometry.attributes.source;
      const radii = Array.from({ length: source.count }, (_, i) => Math.round(100 * Math.hypot(
        (source.getX(i) - lake.cx) / lake.rx, (source.getZ(i) - lake.cz) / lake.rz,
      )));
      return {
        counts: [75, 42, 0].map(r => radii.filter(n => n === r).length),
        centered: selectRing.visible && selectRing.position.x === lake.cx && selectRing.position.z === lake.cz,
        aligned: selectRing.rotation.z === 0 && Math.abs(selectRing.scale.x / selectRing.scale.y - lake.rx / lake.rz) < 1e-6,
      };
    });
    assert.deepEqual(layout, { counts: [28, 16, 1], centered: true, aligned: true });
    await page.screenshot({ path: "/private/tmp/lake-rings-" + mode + ".jpg" });
    console.log(mode, layout);
  }
} finally {
  await browser?.close();
  await server.close();
}
