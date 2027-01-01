import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5353, hmr: false },
  logLevel: "error",
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 200));
    }
  });
  await p.goto(server.resolvedUrls.local[0] + "?quality=low");
  await p.waitForFunction(() => window.__park?.world.train, null, {
    timeout: 90000,
  });
  const out = "docs/park-3d/v2/" + (process.env.PARK_STAGE || "20") + "/";
  await p.evaluate(() =>
    document.querySelector(".legend-item[data-id=aquarium]").click(),
  );
  await p.waitForSelector(".detail-line");
  await p.click("#reefTrain");
  await p.waitForFunction(() => __park.world.train.getState().riding);
  await p.click("#trainBtn");
  await p.evaluate(async () => {
    const { audio } = await import("/prototype/park-3d/core/audio.ts");
    window.sound = audio;
    const before = audio.isMuted;
    audio.setMuted(true);
    if (!audio.isMuted) throw Error("mute");
    audio.setMuted(before);
  });
  await p.click("#explore");
  for (let i = 2; i < 14; i++) {
    await p.selectOption("#fest", { index: i });
    await p.waitForFunction(
      (i) =>
        __park.world.scene.userData.month === i - 2 &&
        __park.world.scene.children.filter((o) => o.name === "Monthly garland")
          .length === 1,
      i,
    );
  }
  await p.selectOption("#fest", { index: 0 });
  await p.waitForFunction(
    () => !__park.world.scene.getObjectByName("Monthly garland"),
  );
  await p.selectOption("#fest", { index: 5 });
  await p.click("#walk");
  const origins = [];
  for (let i = 0; i < 8; i++) {
    await p.selectOption("#walkPlace", { index: i });
    await p.evaluate(() => new Promise(requestAnimationFrame));
    await p.waitForFunction((i) => window.sound.district === i, i, {
      timeout: 3000,
    });
    origins.push(
      await p.evaluate(() =>
        __park.world.scene.getObjectByName("Explorer").position.toArray(),
      ),
    );
  }
  assert.equal(new Set(origins.map(String)).size, 8);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: out + "district-walk.jpg" });
  await p.click("#nearby");
  await p.waitForSelector("#interact");
  await p.click("#endExp");
  await p.waitForSelector("#walkPlace");
  await p.click("#endExp");
  assert.equal(await p.evaluate(() => window.sound.district), -1);
  await p.setViewportSize({ width: 1200, height: 760 });
  const data = await p.evaluate(() => {
    const w = __park.world,
      t = w.train;
    w.setActive(false);
    const scene = w.scene,
      stats = scene.userData.visits;
    let peak = 0,
      maxWait = 0;
    const base = w.time;
    for (let i = 1; i <= 900; i++) {
      w.updateRides(base + i * 0.2, 0.2);
      peak = Math.max(stats.onboard, peak);
      maxWait = Math.max(...stats.waiting, maxWait);
    }
    const sim = w.crowds;
    for (let i = 0; i < 1800; i++) {
      sim.update(1, {
        rain: i % 120 < 30,
        parade: i % 96 > 60,
        lightMode: i % 300 < 70 ? "night" : "day",
      });
      if (sim.population() !== sim.totals.guests)
        throw Error("Population mismatch");
    }
    const attendance = {
      ...sim.totals,
      sites: sim.byId.size,
      served: [...sim.byId.values()].filter((s) => s.admitted).length,
    };
    const pts = t.curve.getSpacedPoints(3200);
    const height = pts.map((p) => p.y);
    const gate = t.stations.find((s) => s.station.id === "gate");
    window.draw = (id) => {
      const c = w.camera;
      c.fov = 54;
      if (id === "gate") {
        t.trainT = gate.t;
        t.speed = 0;
        t.update(0, c);
      }
      if (id === "reef" || id === "ramp") {
        t.start();
        let best = 0;
        const dist = (p) =>
          Math.hypot(p.x + 180, p.z + (id === "reef" ? 48 : 66));
        pts.forEach((p, i) => {
          if (dist(p) < dist(pts[best])) best = i;
        });
        t.trainT = best / 3200;
        t.camInit = false;
        t.update(0, c);
      } else {
        const [x, y, z, a, b, d] = {
          gate: [-39, 19, 140, -44, 6, 110],
          festival: [0, 5, 96, 0, 5, 38],
          basin: [-162, 104, 91, -142, 0, 15],
          cups: [-2, 5, 84, 7, 2, 78],
        }[id];
        c.position.set(x, y, z);
        c.lookAt(a, b, d);
      }
      c.updateProjectionMatrix();
      w.renderer.render(scene, c);
    };
    return {
      stats,
      attendance,
      peak,
      maxWait,
      high: Math.max(...height),
      low: Math.min(...height),
      gate: t.curve.getPointAt(gate.t).toArray(),
      channels: scene.children.flatMap((o) =>
        o.children
          .filter((c) => /^Estuary \d+$/.test(c.name))
          .map((c) => c.name),
      ),
    };
  });
  console.log(data, origins);
  assert.equal(data.attendance.served, 37);
  assert(
    data.attendance.meals > 0 &&
      data.attendance.tickets > 0 &&
      data.attendance.departures > 0,
  );
  assert.deepEqual(data.channels.slice().sort(), ["Estuary 0", "Estuary 1", "Estuary 2"]);
  assert(data.high > 7 && data.low < -7 && data.gate[1] > 7);
  assert(
    data.peak === 2 &&
      data.maxWait <= 8 &&
      data.stats.rides > 0 &&
      data.stats.sales > 0,
  );
  assert.equal(data.stats.coins, data.stats.rides * 4 + data.stats.sales * 2);
  await p.addStyleTag({
    content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
  });
  for (const id of ["gate", "basin", "cups", "festival", "ramp", "reef"]) {
    await p.evaluate((id) => draw(id), id);
    await p.locator("#gl").screenshot({ path: out + id + ".jpg" });
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    out + "crossing.json",
    JSON.stringify({ data, origins, errors }, null, 2),
  );
} finally {
  await b.close();
  await server.close();
}
