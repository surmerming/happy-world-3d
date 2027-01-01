import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5360, hmr: false },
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
  const out = "docs/park-3d/v2/36/";
  const shot = (id) => p.screenshot({ path: out + id + ".jpg", quality: 90 });
  const report = {};
  report.routes = await p.evaluate(() => {
    const w = __park.world,
      avatar = w.scene.getObjectByName("Explorer");
    return __park.config.facilities.map(({ id }) => {
      w.navigate(id);
      const label = document.querySelector(".exp-hud output").textContent;
      const pause = document.querySelector("#routePause");
      let steps = 0;
      const last = avatar.position.clone();
      while (!pause.hidden && steps < 1500) {
        w.expedition.update(0.05);
        steps++;
        const distance = last.distanceTo(avatar.position);
        if (!Number.isFinite(distance) || distance > 1)
          throw Error("Route discontinuity " + id);
        last.copy(avatar.position);
      }
      const { x, z } = avatar.position,
        a = w.anchors.get(id);
      const gap = Math.round(Math.hypot(a.x - x, a.z - z));
      const arrived = document.querySelector("#routePause").hidden;
      document.querySelector("#endExp").click();
      return { id, label, x, z, gap, arrived, steps };
    });
  });
  console.log(report.routes.map((r) => r.id + " " + r.gap).join(", "));
  assert(
    report.routes.length === 37 &&
      report.routes.every((r) => r.arrived && r.gap <= 41 && r.steps > 0),
  );
  await p.evaluate(() => __park.selectFacility("kitty"));
  await p.waitForFunction(() => !__park.world.tween);
  await p.waitForTimeout(400);
  await shot("preview");
  await p.click("#navigate");
  await p.click("#routePause");
  await shot("route");
  await p.click("#routePause");
  await p.evaluate(() => __park.world.expedition.update(120));
  await p.waitForFunction(() => !__park.world.tween);
  await shot("arrived");
  await p.click("#routeVisit");
  await p.waitForSelector("#petKitty");
  await p.click(".detail-close");
  await p.click("#quickPhoto");
  await p.click("#photoLight");
  await p.click("#grid");
  await p.waitForFunction(() => !__park.world.tween);
  await shot("photo");
  await p.click("#endExp");
  await p.addStyleTag({
    content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
  });
  report.effects = await p.evaluate(async () => {
    const w = __park.world,
      scene = w.scene,
      obj = (name) => scene.getObjectByName(name);
    const { resolutionBudget } =
      await import("/prototype/park-3d/core/quality.ts");
    const resolution = [];
    for (const touch of [false, true]) {
      const step = resolutionBudget(2, touch);
      let ratio;
      for (let i = 0; i < 500; i++) ratio = step(0.06);
      const floor = ratio;
      for (let i = 0; i < 4000; i++) ratio = step(1 / 60);
      resolution.push([floor, ratio]);
    }
    w.setActive(false);
    w.setSunset(false, false);
    const behaviours = new Set();
    const deer = obj("Meadow deer");
    for (let i = 0; i < 65; i++) {
      w.updateRides(i + 0.01, 0.05);
      behaviours.add(deer.userData.behaviour);
    }
    const actor = obj("Explorer");
    actor.visible = true;
    actor.position.set(62, 0.2, -72);
    w.updateRides(65, 0.05);
    behaviours.add(deer.userData.behaviour);
    actor.visible = false;
    w.sky.weather = 1;
    for (let i = 66; i < 340; i++) w.updateRides(i, 1);
    const level = scene.userData.hydro.level;
    const water = obj("Estuary 1").position.y;
    const dock = obj("Bay landing").position.y;
    const families = obj("Queue families").count;
    const umbrellas = obj("Queue umbrellas").count;
    w.sky.weather = 0;
    w.setSunset(false, true);
    w.updateRides(340, 0.05);
    const lamps = obj("Queue lanterns").count;
    const closed = obj("Queue umbrellas").count;
    w.sky.update(340, -1);
    w.sky.launch();
    w.sky.update(349, -1);
    const trail = obj("Whale stardust").visible;
    w.sky.update(370, -1);
    const meteor = obj("Shooting star").visible;
    w.sky.update(369.4, -1);
    const dolphin = obj("Lagoon dolphin").visible;
    const stream = obj("FountainStreams");
    w.water.update(369.4, 0.05, -1);
    const quiet = !stream.visible;
    w.water.update(369.4, 0.05, 4);
    const lit =
      stream.visible &&
      stream.children[1].material.uniforms.showLight.value === 1;
    const camera = w.camera;
    window.drawScene = (pose, night, t) => {
      w.setSunset(false, night);
      w.sky.update(t, -1);
      w.updateRides(t, 0);
      w.water.update(t, 0.05, -1);
      camera.position.set(...pose.slice(0, 3));
      camera.lookAt(...pose.slice(3));
      camera.fov = 47;
      camera.updateProjectionMatrix();
      w.renderer.render(w.scene, camera);
    };
    return {
      quiet,
      lit,
      behaviours: [...behaviours],
      level,
      water,
      dock,
      families,
      umbrellas,
      lamps,
      closed,
      resolution,
      trail,
      meteor,
      dolphin,
    };
  });
  const e = report.effects;
  console.log(e);
  assert.equal(e.behaviours.length, 5);
  assert(
    e.level > 0.23 &&
      e.level === e.water &&
      Math.abs(e.dock + 4.26 - e.water) < 0.001,
  );
  assert(
    e.families > 0 &&
      e.umbrellas === e.families &&
      e.closed === 0 &&
      e.lamps > 0,
  );
  assert.deepEqual(e.resolution, [
    [1.2, 2],
    [1.2, 2],
  ]);
  assert(e.trail && e.meteor && e.dolphin && e.quiet && e.lit);
  for (const [id, pose, night, t] of [
    ["meadow", [60, 2.5, -66, 59, 1, -72], false, 361],
    ["volcano", [157, 58, -18, 117, 36, -67], true, 352],
    ["dolphin", [13, 4, 23, 13, 2, 10], false, 369.4],
    ["stardust", [-54, 118, 193, -121, 91, 46], true, 352],
  ]) {
    await p.evaluate((args) => window.drawScene(...args), [pose, night, t]);
    await shot(id);
  }
  assert.deepEqual(errors, []);
  writeFileSync(out + "horizons.json", JSON.stringify(report, null, 2));
} finally {
  await b.close();
  await server.close();
}
