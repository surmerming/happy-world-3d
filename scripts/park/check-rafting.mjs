import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
});
await server.listen();
const out = process.env.RAFT_SHOTS ?? "/private/tmp";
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
        : "?quality=low"),
  );
  await page.waitForFunction(() => window.__park);
  if (!process.argv.includes("--classic")) {
    await page.evaluate(() => __park.selectFacility("beluga_theater"));
    await page.waitForFunction(() => !__park.world.tween);
    await page.screenshot({ path: out + "/raft-beluga.png" });
  }
  await page.evaluate(() => __park.selectFacility("river_rafting"));
  await page.waitForFunction(() => !__park.world.tween);
  await page.screenshot({ path: out + "/raft-map.png" });
  await page.click("#enterInterior");
  await page.waitForFunction(() => __park.getInterior()?.controller?.path);
  await page.waitForSelector(".rendered");
  await page.waitForFunction(() => !__park.getInterior().approach);
  await page.screenshot({ path: out + "/raft-ride.png" });
  await page.getByText("上船出发", { exact: true }).click();
  await page.waitForFunction(
    () => __park.getInterior().controller.phase === "riding",
  );
  const result = await page.evaluate(() => {
    const c = __park.getInterior().controller;
    const track = JSON.parse(
      c.ctx.glb.getObjectByName("TRACK__raft").userData.path,
    );
    const river = __park.world.scene.getObjectByName("ENV__rapids");
    const map = river && JSON.parse(river.userData.path);
    const same =
      map?.length === track.length &&
      track.every(
        ([x, y, z], i) =>
          Math.hypot(x - 102 - map[i][0], y - map[i][1], z + 3 - map[i][2]) <
          0.01,
      );
    const uv = c.ctx.glb.getObjectByName("WATER__river").geometry.attributes.uv;
    const values = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
    const range = [Math.min(...values), Math.max(...values)];
    const top = c.path.heightAt(0);
    let peak = 0;
    for (let i = 0; i < 600 && c.carU * c.length < 54; i++) {
      c.updateTrack(1 / 60, i / 60);
      peak = Math.max(peak, c.carSpeed);
    }
    return {
      range,
      same,
      top,
      peak,
      pool: c.path.heightAt(c.carU),
      length: c.length,
    };
  });
  console.log(result);
  const blocked = await page.evaluate(() => {
    const c = __park.getInterior().controller;
    const hits = [];
    const pos = c.cars[0].position.clone();
    const q = c.cars[0].quaternion.clone();
    const v = pos.clone();
    const mesh = c.ctx.glb.getObjectByName("ENV__canyon");
    const attr = mesh.geometry.attributes.position;
    for (let d = 0; d < c.length; d += 1) {
      c.path.sample(d / c.length, pos, q);
      q.invert();
      for (let j = 0; j < attr.count; j++) {
        if (
          Math.abs(attr.getX(j) - pos.x) > 4 ||
          Math.abs(attr.getZ(j) - pos.z) > 4
        )
          continue;
        v.fromBufferAttribute(attr, j)
          .applyMatrix4(mesh.matrixWorld)
          .sub(pos)
          .applyQuaternion(q);
        if (v.y > 0.12 && v.y < 2.4 && v.x * v.x + v.z * v.z < 9) {
          hits.push(
            [d, attr.getX(j) - 102, attr.getY(j), attr.getZ(j) + 3].map(
              Math.round,
            ),
          );
          break;
        }
      }
    }
    return hits;
  });
  console.log({ blocked });
  assert.deepEqual(blocked, []);
  await page.screenshot({ path: out + "/raft-pool.png" });
  await page.evaluate(() => {
    const c = __park.getInterior().controller;
    c.viewMode = "chase";
    c.chaseInit = false;
    for (let i = 0; i < 1800 && (1 - c.carU) * c.length > 49; i++)
      c.updateTrack(0.05, i * 0.05);
  });
  await page.waitForFunction(
    () => {
      const c = __park.getInterior().controller;
      return c.carSpeed < 4.3 && (1 - c.carU) * c.length < 48;
    },
    undefined,
    { timeout: 5000 },
  );
  const lift = await page.evaluate(() => {
    const c = __park.getInterior().controller;
    const conveyor = c.ctx.glb.getObjectByName("RaftConveyor");
    return {
      aboveWater: c.cars[0].position.y - c.path.heightAt(c.carU),
      moving: conveyor.children[2].instanceMatrix.version > 1,
    };
  });
  assert.ok(lift.aboveWater > 0.65 && lift.moving);
  await page.screenshot({ path: out + "/raft-lift.png" });
  const lap = await page.evaluate(() => {
    const c = __park.getInterior().controller;
    for (let i = 0; i < 1800 && !c.lap; i++) c.updateTrack(0.05, i * 0.05);
    return { laps: c.lap, height: c.path.heightAt(c.carU) };
  });
  console.log(lap);
  assert.ok(lap.laps === 1 && lap.height > 20);
  assert.ok(Math.abs(result.range[1] * 16 - result.length) < 0.2);
  assert.ok(result.top > 20 && result.pool < 1 && result.peak > 12);
  if (!process.argv.includes("--classic")) assert.ok(result.same);
} finally {
  await browser?.close();
  await server.close();
}
