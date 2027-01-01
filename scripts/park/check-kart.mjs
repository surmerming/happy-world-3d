import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const shots = process.env.KART_SHOTS ?? "/private/tmp";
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
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  page.on("pageerror", console.error);
  await page.goto(
    server.resolvedUrls.local[0] +
      (process.argv.includes("--classic")
        ? "?quality=low&v=1"
        : "?quality=" + (process.env.KART_QUALITY ?? "low")),
  );
  await page.waitForFunction(() => window.__park);
  await page.evaluate(() => __park.selectFacility("kids_driving_school"));
  await page.waitForFunction(() => !__park.world.tween);
  await page.screenshot({ path: shots + "/kart-map.png" });
  const clearance = await page.evaluate(() => {
    const root = __park.world.scene.getObjectByName("POI__kids_driving_school");
    const road =
      root.getObjectByName("KartAsphalt").geometry.attributes.position;
    const candy =
      root.getObjectByName("Kart macarons").geometry.attributes.position;
    let gap = Infinity;
    for (let i = 0; i < road.count; i += 2) {
      const x = (road.getX(i) + road.getX(i + 1)) / 2,
        z = (road.getZ(i) + road.getZ(i + 1)) / 2;
      for (let j = 0; j < candy.count; j++)
        gap = Math.min(
          gap,
          (x - candy.getX(j)) ** 2 + (z - candy.getZ(j)) ** 2,
        );
    }
    return {
      samples: road.count / 2,
      centre: Math.sqrt(gap),
      margin: Math.sqrt(gap) - 4.4,
    };
  });
  console.log("infield", clearance);
  assert.ok(clearance.margin > 1);
  await page.click("#enterInterior");
  await page.waitForSelector(".rendered .kart-panel");
  assert.match(await page.locator(".kart-panel small").innerText(), /153 米/);
  assert.ok(
    await page.evaluate(() => {
      const venue = __park.world.scene.getObjectByName(
        "POI__kids_driving_school",
      );
      const race = __park.getInterior().controller.ctx.glb;
      const road = (root) =>
        root.getObjectByName("KartAsphalt").geometry.attributes.position.array;
      const pads = (root) =>
        root.children
          .filter((o) => o.name === "KartBoostPad")
          .map((o) => o.matrix.toArray());
      const track = road(venue),
        same = road(race);
      return (
        venue.userData.poiId === "kids_driving_school" &&
        race.getObjectByName("Kart macarons").geometry.attributes.position
          .count ===
          venue.getObjectByName("Kart macarons").geometry.attributes.position
            .count &&
        track.length === same.length &&
        track.every((v, i) => v === same[i]) &&
        pads(venue).length === 6 &&
        JSON.stringify(pads(venue)) === JSON.stringify(pads(race)) &&
        !__park.world.scene.getObjectByName("MINI__0")
      );
    }),
  );
  const checks = await page.evaluate(async () => {
    const { KartBody, solveContacts } =
      await import("/prototype/park-3d/interiors/kart/physics.ts");
    const { path } = __park.getInterior().controller;
    const body = (d, lane, speed, lateral = 0, yaw = 0) => {
      const b = new KartBody(d, lane);
      Object.assign(b, { speed, lateral, yaw });
      b.pose(path);
      return b;
    };
    const rear = body(-1, 0, 19),
      front = body(1, 0, 9);
    solveContacts([rear, front], path);
    const left = body(0, -0.7, 10, 4),
      right = body(0, 0.7, 10);
    solveContacts([left, right], path);
    const seam = body(path.length - 1, 0, 17),
      leader = body(1, 0, 8);
    solveContacts([seam, leader], path);
    const queue = [body(-2, 0, 16), body(0, 0, 9), body(2, 0, 9)];
    solveContacts(queue, path);
    const drift = body(path.length * 0.375, 1.65, 12, 5, 0.39),
      wall = body(path.length * 0.375, 2.8, 12);
    solveContacts([drift, wall], path);
    const slow = body(-1, 0, 6),
      fast = body(1, 0, 12);
    solveContacts([slow, fast], path);
    const pass = body(0, -1, 19),
      beside = body(0, 1, 8);
    solveContacts([pass, beside], path);
    return {
      rearEnd:
        rear.speed < front.speed && front.distance - rear.distance > 2.11,
      momentum: Math.abs(rear.speed + front.speed - 28) < 0.02,
      side: left.lateral < right.lateral && right.lane - left.lane >= 1.499,
      lapSeam: seam.speed < leader.speed,
      pileup:
        queue[2].speed > 9 &&
        queue.slice(1).every((b, i) => b.distance - queue[i].distance > 2.11),
      driftAgainstWall:
        wall.lane <= 3.091 &&
        wall.lane - drift.lane > 1.84 &&
        drift.lateral < 5,
      separating: slow.speed === 6 && fast.speed === 12,
      clearPass: pass.speed === 19 && beside.speed === 8,
    };
  });
  for (const [name, ok] of Object.entries(checks)) assert.ok(ok, name);
  await page.click(".kart-panel button");
  await page.evaluate(() => {
    const c = __park.getInterior().controller;
    for (let i = 0; i < 62; i++) c.update(0.05);
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots + "/kart.png" });
  await page.keyboard.down("ArrowLeft");
  await page.evaluate(() => {
    const c = __park.getInterior().controller;
    for (let i = 0; i < 8; i++) c.update(0.05);
  });
  await page.keyboard.up("ArrowLeft");
  assert.ok(
    await page.evaluate(() => {
      const c = __park.getInterior().controller;
      while (c.elapsed < 3 && !c.boost) c.update(0.025);
      return c.boost > 0 && c.player.lane < -0.8;
    }),
  );
  await page.keyboard.down("Space");
  assert.equal(
    await page.evaluate(() => {
      const c = __park.getInterior().controller;
      while (c.elapsed < 9 && c.charge < 1) c.update(0.05);
      return c.charge;
    }),
    1,
  );
  await page.keyboard.up("Space");
  assert.ok(
    await page.evaluate(() => {
      const c = __park.getInterior().controller;
      c.update(0.05);
      return c.boost >= 1.65 && c.boost <= 2.7;
    }),
  );
  await page.setViewportSize({ width: 390, height: 790 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: shots + "/kart2.png" });

  const right = await page.locator('[data-key="right"]').boundingBox();
  await page.mouse.move(right.x + 15, right.y + 15);
  await page.mouse.down();
  assert.ok(
    await page.evaluate(() => {
      const c = __park.getInterior().controller;
      for (let i = 0; i < 12; i++) c.update(0.05);
      return c.player.lane > 0;
    }),
  );
  await page.mouse.up();
  await page.evaluate(() => {
    const c = __park.getInterior().controller;
    for (let i = 0; i < 1200; i++) c.update(0.05);
  });
  assert.match(await page.locator(".kart-panel p").innerText(), /三圈用时/);
  await page.click(".kart-panel button");
  assert.equal(
    await page.evaluate(() => __park.getInterior().controller.phase),
    "count",
  );
  // Verify top speed independently of traffic, then drive into a slower kart.
  const result = await page.evaluate(() => {
    const c = __park.getInterior().controller;
    while (c.phase === "count") c.update(0.05);
    c.bodies.forEach((b, i) => {
      b.distance = i * 15 - 6;
      b.lane = 0;
    });
    c.boost = 1.5;
    for (let i = 0; i < 8; i++) c.update(0.05);
    const top = c.player.speed;
    const rival = c.bodies[1];
    rival.distance = c.player.distance + 2.16;
    rival.lane = 0;
    rival.speed = 8;
    c.update(0.05);
    return {
      top,
      slower: c.player.speed < top - 1,
      pushed: rival.speed > 10,
      gap: rival.distance - c.player.distance,
    };
  });
  assert.ok(
    result.top > 17 && result.slower && result.pushed && result.gap > 2.1,
    JSON.stringify(result),
  );
  await page.click("[data-interior-exit]");
  assert.equal(await page.evaluate(() => __park.getInterior()), null);
} finally {
  await browser?.close();
  await server.close();
}
