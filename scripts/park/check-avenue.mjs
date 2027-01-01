// Run from the repository root with node scripts/park/check-avenue.mjs.
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0] + "?quality=low");
  await page.waitForFunction(() => window.__park);
  await page.evaluate(() => __park.selectFacility("gate"));
  await page.click("#enterAvenue");
  await page.waitForSelector(".rendered .walk-hotspot", { state: "attached" });
  const stops = await page.evaluate(() => {
    const { controller, camera } = __park.getInterior();
    const guide = controller.guide;
    if (controller.cardId || camera.position.z > -22)
      throw Error("Street shortcut failed");
    // Advance the guide clock without waiting for a full lap in real time.
    const visited = [];
    const report = guide.showBubble.bind(guide);
    guide.showBubble = (title, ...args) => {
      visited.push(title);
      report(title, ...args);
    };
    for (let i = 0; i < 4000 && !visited.includes("中心大街"); i++) {
      guide.update(0.05, i * 0.05);
      guide.applyCamera(0.05, camera, 0, 0);
      if (guide.position.z < -40 && camera.position.z > -30)
        throw Error("Camera left the street");
    }
    return visited;
  });
  console.log(stops);
  assert.equal(stops[0], "彩棚商店街");
  assert.equal(stops[1], "湖畔观景台");
  assert.ok(stops.includes("售票亭"));
  assert.equal(stops.at(-1), "中心大街");
  await page.click('[data-act="reset"]');
  await page.waitForFunction(() => __park.getInterior().camera.position.z > 20);
  for (const key of ["w", "s"]) {
    await page.keyboard.down(key);
    const z = await page.evaluate(() => {
      const { controller, camera } = __park.getInterior();
      for (let i = 0; i < 950; i++) controller.mover.applyCamera(0.05, camera);
      return camera.position.z;
    });
    await page.keyboard.up(key);
    if (key === "w") assert.equal(z, -118);
    else assert.ok(z > 20);
  }
  // Test both ways through every doorway and try to walk through a display window.
  const shops = await page.evaluate(async () => {
    const { controller, camera, scene } = __park.getInterior();
    const { shops } =
      await import("/prototype/park-3d/interiors/walk/shops.ts");
    const mover = controller.mover;
    const walk = (key, count) => {
      mover.setKey(key, true);
      for (let i = 0; i < count; i++) mover.applyCamera(0.05, camera);
      mover.setKey(key, false);
      controller.updateShops(camera);
    };
    for (const { name, side, door, center } of shops) {
      const room = scene.getObjectByName("Shop__" + name);
      const leaf = room.getObjectByName("SlidingDoor");
      const start = (z) =>
        mover.teleport({ x: side * 8, z }, (-side * Math.PI) / 2);
      start(door);
      walk("fwd", 0);
      const closed = leaf.position.x;
      walk("fwd", 36);
      if (Math.abs(leaf.position.x - closed) < 1.4)
        throw Error(name + " door blocked");
      walk("fwd", 60);
      if (Math.abs(camera.position.x) < 20) throw Error(name + " entry failed");
      document.getElementById("souvenir").click();
      walk("back", 80);
      if (Math.abs(camera.position.x) > 9) throw Error(name + " exit failed");
      start(center + (door <= center ? 3 : -3));
      walk("fwd", 60);
      if (Math.abs(camera.position.x) > 9)
        throw Error(name + " crossed window");
    }
    mover.teleport({ x: 0, z: -36 });
    if (
      new Set(JSON.parse(localStorage.getItem("park.souvenirs.v1"))).size !== 12
    )
      throw Error("Shop stamps");
    return shops.length;
  });
  assert.equal(shops, 12);
  await page.getByRole("button", { name: "进店 · 小熊玩具屋" }).click();
  await page.waitForFunction(
    () => __park.getInterior().camera.position.x < -14,
  );
  await page.getByRole("button", { name: "返回中心大街" }).click();
  await page.waitForFunction(
    () => Math.abs(__park.getInterior().camera.position.x) < 9,
  );
  await page.click("[data-interior-exit]");
  await page.waitForFunction(() => !__park.getInterior());
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await server.close();
}
