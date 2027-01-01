import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const canyon = process.argv.includes("--canyon");
const quality = canyon ? (process.env.PARK_QUALITY ?? "low") : "low";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5353, hmr: false },
  logLevel: "error",
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
async function run() {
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
  await p.goto(server.resolvedUrls.local[0] + "?quality=" + quality);
  await p.waitForFunction(() => window.__park?.world.train, null, {
    timeout: 90000,
  });
  const out =
    "docs/park-3d/v2/" +
    (process.env.PARK_STAGE || (canyon ? "135/retest/canyon" : "10")) +
    "/";
  if (process.argv.includes("--layout")) {
    console.log(
      await p.evaluate(async () => {
        const w = __park.world,
          T = await import("/node_modules/three/build/three.module.js");
        w.setActive(false);
        const c = new T.OrthographicCamera(-240, 240, 152, -152, 0.1, 800);
        c.position.set(0, 500, 0);
        c.up.set(0, 0, -1);
        c.lookAt(0, 0, 0);
        w.renderer.render(w.scene, c);
        return [
          Array.from(
            w.anchors,
            ([id, v]) => id + " " + v.toArray().map(Math.round),
          ).join("\n"),
          w.water.lake,
          w.train.stations.map((s) =>
            w.train.curve.getPointAt(s.t).toArray().map(Math.round),
          ),
          JSON.parse(
            w.scene.getObjectByName("POI__jungle_coaster").userData.route,
          )
            .filter((_, i) => i % 12 === 0)
            .map((v) => v.map(Math.round)),
        ];
      }),
    );
    await p.locator("#gl").screenshot({ path: out + "layout.jpg" });
    await p.evaluate(() => __park.world.setActive(true));
  }
  const collision = await p.evaluate(async () => {
    const w = __park.world,
      T = await import("/node_modules/three/build/three.module.js");
    const route = JSON.parse(
      w.scene.getObjectByName("POI__jungle_coaster").userData.route,
    );
    const rail = new T.CatmullRomCurve3(
      route.map((p) => new T.Vector3().fromArray(p)),
      true,
    );
    const data = [];
    for (let j = 0; j < 600; j++) {
      const p = rail.getPointAt(j / 600),
        dir = rail.getTangentAt(j / 600);
      const up = new T.Vector3(0, 1, 0)
        .addScaledVector(dir, -dir.y)
        .normalize();
      data.push(
        p.clone().addScaledVector(up, 0.9),
        p.clone().addScaledVector(up, 2.05).addScaledVector(dir, 1.5),
      );
    }
    const tri = new T.Triangle(),
      q = new T.Vector3(),
      box = new T.Box3(),
      hits = {};
    for (const name of [
      "ENV__realmRelief",
      "ENV__districts",
      "ENV__lava",
      "ENV__canyon",
      "Cascade veil",
      "Canyon eyes",
    ]) {
      const m = w.scene.getObjectByName(name),
        pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += 3) {
        tri.a.fromBufferAttribute(pos, i);
        if (tri.a.x < 72) continue;
        tri.b.fromBufferAttribute(pos, i + 1);
        tri.c.fromBufferAttribute(pos, i + 2);
        box.setFromPoints([tri.a, tri.b, tri.c]).expandByScalar(1.2);
        for (const [k, p] of data.entries()) {
          if (!box.containsPoint(p)) continue;
          tri.closestPointToPoint(p, q);
          if (p.distanceTo(q) < (k % 2 ? 0.6 : 1.15))
            hits[name + "-" + Math.floor(k / 30)] = q.toArray().map(Math.round);
        }
      }
    }
    return hits;
  });
  if (canyon) return await inspectCanyon(p, out, collision, errors);
  const lakeGrowth = await p.evaluate(() => {
    const m = __park.world.scene.getObjectByName("LAKE__center");
    const g = m.geometry,
      idx = g.index,
      p = g.attributes.position;
    const at = (i) =>
      m.position
        .clone()
        .fromBufferAttribute(p, idx ? idx.getX(i) : i)
        .applyMatrix4(m.matrixWorld);
    let area = 0;
    for (let i = 0; i < (idx?.count ?? p.count); i += 3) {
      const a = at(i),
        b = at(i + 1).sub(a),
        c = at(i + 2).sub(a);
      area += Math.abs(b.x * c.z - b.z * c.x) / 2;
    }
    const base = 24 * Math.sin(Math.PI / 24) * 38 * 23 * 0.985 ** 2;
    return +(100 * (area / base - 1)).toFixed(1);
  });
  console.log({ collision, lakeGrowth });
  assert(lakeGrowth >= 30 && lakeGrowth <= 40);
  assert.deepEqual(collision, {});
  p.setDefaultTimeout(12000);
  await p.waitForSelector("#loading", { state: "hidden" });
  const shot = (name) =>
    p.screenshot({ path: out + name + ".jpg", quality: 90 });
  const open = async (id) => {
    await p.click("#explore");
    await p.click("#" + id);
  };
  const exit = async () => {
    await p.click("#endExp");
    await p.waitForFunction(() => !__park.world.tween);
  };
  await shot("overview");
  await p.click("#quickNight");
  await p.waitForFunction(
    () => __park.world.scene.userData.lightMode === "night",
  );
  await p.click("#quickNight");
  await p.waitForFunction(
    () => __park.world.scene.userData.lightMode === "day",
  );
  await p.click("#quickWalk");
  const before = await p.evaluate(
    () => __park.world.scene.getObjectByName("Explorer").position.z,
  );
  await p.keyboard.down("w");
  await p.waitForFunction(
    (before) =>
      __park.world.scene.getObjectByName("Explorer").position.z < before - 3,
    before,
  );
  await p.keyboard.up("w");
  await exit();
  await p.click("#quickPhoto");
  await p.click("#hidePhoto");
  await p.click("#gl");
  await exit();
  const modes = await p.evaluate(async () => {
    const w = __park.world,
      seen = new Set();
    for (let i = 0; i <= 300; i++) {
      w.updateRides(i, 0.05);
      w.sky.update(i, -1);
      for (const name of [
        "Lantern parade",
        "Sky whale",
        "Mist rainbow",
        "Dragon breath",
      ]) {
        if (w.scene.getObjectByName(name).visible) seen.add(name);
      }
    }
    w.time = 300;
    return [...seen];
  });
  assert(modes.includes("Lantern parade") && modes.includes("Sky whale"));
  for (const id of ["jungle_coaster", "fossil_dig"]) {
    await p.evaluate((id) => __park.selectFacility(id), id);
    await p.click("#extraRide");
    assert.equal(
      await p.getAttribute("body", "data-exp"),
      id === "fossil_dig" ? "voyage" : "coaster",
    );
    await exit();
  }
  await p.click("#explore");
  await shot("menu");
  await p.selectOption("#daypart", { index: 0 });
  for (const i of [1, 2, 3, 0]) {
    await p.selectOption("#weather", { index: i });
    await p.waitForFunction((i) => __park.world.sky.weather === i, i);
  }
  await p.selectOption("#season", { index: 2 });
  await p.click("#closeExplore");
  await shot("dawn");
  await p.click("#explore");
  for (const [id, i] of [
    ["backdrop", 1],
    ["daypart", 3],
    ["season", 3],
    ["fest", 1],
  ])
    await p.selectOption("#" + id, { index: i });
  await p.click("#whale");
  await p.waitForFunction(
    () =>
      __park.world.scene.getObjectByName("Sky whale").visible &&
      !__park.world.tween,
  );
  await p.evaluate(() => {
    const w = __park.world;
    w.time += 12;
    w.tide.start = performance.now() - 8200;
  });
  await p.waitForTimeout(250);
  await shot("night");
  await p.click("#explore");
  for (const [id, i] of [
    ["daypart", 1],
    ["season", 1],
    ["fest", 0],
  ])
    await p.selectOption("#" + id, { index: i });
  await p.click("#walk");
  await p.keyboard.down("w");
  await p.waitForTimeout(650);
  await p.keyboard.up("w");
  await shot("walk");
  await exit();
  await open("coaster");
  await p.waitForTimeout(720);
  await shot("coaster");
  await exit();
  await open("voyage");
  for (let i = 0; i < 5; i++) {
    if (i) await p.click("#nextStop");
    await p.click("#interact");
    await p.waitForTimeout(200);
    await shot("stop-" + i);
  }
  await exit();
  await open("photo");
  await p.click("#followWhale");
  await p.waitForFunction(() => __park.world.sky.whale.visible);
  await p.evaluate(() => (__park.world.time += 18));
  await p.waitForTimeout(500);
  await shot("whale");
  const download = p.waitForEvent("download");
  await p.click("#capture");
  assert.equal((await download).suggestedFilename(), "happy-world.png");
  await exit();
  await open("stars");
  await p.waitForFunction(() => !__park.world.tween);
  await shot("hunt");
  await p.click("#star-gate");
  assert.deepEqual(
    await p.evaluate(() => JSON.parse(localStorage.getItem("park.stars.v2"))),
    ["gate"],
  );
  await exit();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.goto(server.resolvedUrls.local[0] + "?lang=en&quality=low");
  await p.waitForFunction(() => window.__park?.world.train);
  await p.click("#explore");
  assert.match(await p.innerText("#stars"), /1 ?\/ ?30/);
  await shot("mobile");
  await p.click("#tour");
  await p.waitForFunction(() => !__park.world.tween);
  await exit();
  await open("stars");
  const collected = await p.evaluate(async () => {
    const w = __park.world,
      results = [];
    for (let i = 1; i < 30; i++) {
      if (i > 1) document.querySelector("#hint").click();
      if (w.tween) w.tween.t = 1;
      await new Promise(requestAnimationFrame);
      const s = document.querySelector('.treasure[data-n="' + i + '"]');
      if (!s || s.hidden) throw Error("Invisible stamp " + i);
      const r = s.getBoundingClientRect();
      if (
        document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== s
      )
        throw Error("Covered " + s.id);
      s.click();
      results.push(s.id);
    }
    return results;
  });
  assert.equal(collected.length, 29);
  await shot("passport");
  await exit();
  await p.evaluate(() => __park.world.startRide());
  const views = await p.evaluate(() =>
    Array.from({ length: 5 }, () => {
      let w = __park.world;
      w.toggleRideView();
      w.train.update(0.03, w.camera);
      return w.train.getState().view;
    }),
  );
  assert.equal(new Set(views).size, 5);
  await p.goto(server.resolvedUrls.local[0] + "?quality=cinema&lang=zh");
  await p.waitForFunction(() => window.__park?.world.train);
  const shadow = await p.evaluate(
    () =>
      __park.world.scene.children.find(
        (o) => o.isDirectionalLight && o.castShadow,
      ).shadow.mapSize.x,
  );
  assert.equal(shadow, 4096);
  const report = {
    views,
    stamps: collected.length + 1,
    events: modes,
    collision,
    lakeGrowth,
    shadow,
    errors,
  };
  console.log(report);
  writeFileSync(out + "realms.json", JSON.stringify(report, null, 2) + "\n");
  assert.deepEqual(errors, []);
}
try {
  await run();
} finally {
  await b.close();
  await server.close();
}

async function inspectCanyon(p, out, collision, errors) {
  mkdirSync(out, { recursive: true });
  await p.waitForSelector("#loading", { state: "hidden" });
  await p.addStyleTag({
    content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
  });
  const survey = await p.evaluate(async () => {
    const w = __park.world,
      T = await import("/node_modules/three/build/three.module.js");
    w.setActive(false);
    const get = (n) => w.scene.getObjectByName(n);
    const line = new T.CatmullRomCurve3(
      JSON.parse(get("POI__jungle_coaster").userData.route).map(
        (p) => new T.Vector3(...p),
      ),
      true,
    );
    const car = get("RIDE__car"),
      fire = get("Dragon breath"),
      jaw = line.getPointAt(136 / 600);
    let nearest = Infinity,
      active = 0,
      peak = 0,
      atJaw = false;
    for (let i = 0; i < 140; i++) {
      w.updateRides(5 + i * 0.04, 0.04);
      if (fire.visible) {
        active++;
        peak = Math.max(peak, fire.scale.y);
      }
      nearest = Math.min(nearest, car.position.distanceTo(jaw));
      if (nearest < 1) {
        atJaw = fire.visible;
        break;
      }
    }
    // Enclose all flame scales from the nozzle to peak extension in a
    // box in local axes. Compare the same two clearance probes as above.
    const bounds = new T.Box3(),
      vertex = new T.Vector3(),
      pos = fire.geometry.attributes.position;
    const inverse = fire.quaternion.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i);
      vertex.x *= 1.18;
      bounds.expandByPoint(vertex);
    }
    bounds.expandByPoint(new T.Vector3());
    let gap = Infinity;
    for (let i = 0; i < 600; i++) {
      const point = line.getPointAt(i / 600),
        tangent = line.getTangentAt(i / 600);
      const up = new T.Vector3(0, 1, 0)
        .addScaledVector(tangent, -tangent.y)
        .normalize();
      for (const [h, d, r] of [
        [0.9, 0, 1.15],
        [2.05, 1.5, 0.6],
      ]) {
        const local = point
          .clone()
          .addScaledVector(up, h)
          .addScaledVector(tangent, d)
          .sub(fire.position)
          .applyQuaternion(inverse);
        gap = Math.min(gap, bounds.distanceToPoint(local) - r);
      }
    }
    const cam = w.camera;
    cam.position.copy(line.getPointAt(98 / 600));
    cam.position.y += 8;
    cam.lookAt(jaw);
    cam.fov = 59;
    cam.updateProjectionMatrix();
    w.renderer.render(w.scene, cam);
    return {
      gap,
      atJaw,
      jaw: jaw.toArray(),
      source: fire.position.toArray(),
      offset: fire.position.distanceTo(jaw),
      nearest,
      active,
      peak,
    };
  });
  await p.screenshot({ path: out + "jaw.jpg" });
  await p.emulateMedia({ reducedMotion: "reduce" });
  survey.still = await p.evaluate(() => {
    const w = __park.world;
    w.updateRides(13, 0);
    return (
      !w.scene.getObjectByName("Dragon breath").visible &&
      !w.scene.getObjectByName("Volcano sparks").visible
    );
  });
  console.log(survey);
  writeFileSync(
    out + "canyon.json",
    JSON.stringify({ quality, collision, survey, errors }, null, 2),
  );
  assert.ok(
    survey.gap > 0 &&
      survey.still &&
      survey.atJaw &&
      survey.offset < 6 &&
      survey.peak <= 1,
  );
  assert.deepEqual(collision, {});
  assert.deepEqual(errors, []);
}
