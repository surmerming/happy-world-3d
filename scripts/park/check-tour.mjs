import { createServer } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await createServer({ server: { host: "127.0.0.1", port: 5221, hmr: false } });
await server.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const [round, ...visits] = process.argv.slice(2);
const mobile = round.includes("mobile");
const p = await b.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 710 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (m.text().includes("Bird model")) console.log(m.text());
  if (m.type() === "error") errors.push(m.location().url + " " + m.text());
});
const shot = async (id) => p.screenshot({ path: "docs/park-3d/" + round + "/" + id + ".jpg", quality: 85 });
try {
  if (visits.includes("compare")) {
    await p.goto(server.resolvedUrls.local[0] + "docs/park-3d/compare.html");
    const count = await p.locator("#venue option").count();
    for (let i = 0; i < count; i++) {
      await p.click("#next");
      await p.evaluate(async () => Promise.all([...document.images].map((im) => im.decode())));
    }
    assert.equal(await p.inputValue("#venue"), "whale_shark");
    await p.locator("input").fill("65");
    assert.equal(await p.evaluate(() => document.querySelector("figure").style.getPropertyValue("--split")), "65%");
    await shot("comparison");
    visits.splice(visits.indexOf("compare"), 1);
  }
  await p.goto(
    server.resolvedUrls.local[0] +
      "prototype/park-3d.html" +
      (round.includes("low") ? "?quality=low" : round.includes("classic") ? "?v=1" : visits.includes("lod") ? "?quality=high" : ""),
  );
  await p.waitForFunction(() => window.__park);
  for (const visit of visits) {
    const [key, ...ids] = visit.split(",");
    if (key === "all" || key === "survey") {
      const facilities = await p.evaluate(() => __park.config.facilities.filter((f) => f.interior));
      const selected = facilities.filter((f) => !ids.length || ids.includes(f.interior));
      assert.equal(selected.length, ids.length || 23);
      for (const f of selected) {
        await p.evaluate(async (f) => {
          await __park.openInterior(f);
        }, f);
        await p.waitForFunction(() => __park.getInterior()?.renderer?.info.render.calls > 0, null, { timeout: 5500 });
        if (key === "survey") {
          await p.waitForTimeout(600);
          if (process.env.PARK_INSPECT)
            console.log(
              f.interior,
              await p.evaluate(() => {
                const { camera, scene, controller } = __park.getInterior();
                const names = [];
                scene.traverse((o) => {
                  if (o.isMesh && o.name.startsWith("ENV__")) names.push(o.name);
                });
                return [
                  camera.position.toArray().map(Math.round),
                  controller.guide?.pos.toArray().map(Math.round),
                  names.slice(0, 8),
                ];
              }),
            );
          await shot(f.interior);
        }
        await p.click("[data-interior-exit]");
        await p.waitForFunction(() => !__park.getInterior());
      }
      console.log("Rendered and exited", selected.length);
      await shot("after-loop");
      continue;
    }
    if (key === "missing") {
      await p.reload();
      await p.waitForFunction(() => window.__park);
      await p.route("**/wildlife/hornbill.glb", (r) => r.fulfill({ status: 200, body: "invalid" }));
      await p.evaluate(async () => {
        await __park.openInterior(__park.config.facilities.find((f) => f.id === "wetlands"));
        window.w = __park.getInterior().controller;
      });
      await p.waitForFunction(() => w.world.realBirds.count === 16);
      await p.evaluate(() => w.openCard("hornbill"));
      assert.equal(await p.locator(".observe button").count(), 0);
      await shot("missing");
      await p.evaluate(() => __park.getInterior().exit());
      await p.unroute("**/wildlife/hornbill.glb");
      continue;
    }
    if (key === "progress") {
      await p.evaluate(() => localStorage.setItem("park.observed.v1", JSON.stringify(["polar/bear"])));
      await p.reload();
      await p.waitForFunction(() => window.__park);
      await p.click("#atlas");
      const bear = p.locator('[data-lesson="polar/bear"]');
      assert.match(await bear.innerText(), /已观察/);
      await p.locator('[data-lesson="polar/penguin"]').click();
      await p.click("#enterInterior");
      await p.waitForFunction(() => __park.getInterior()?.controller?.cardId === "penguin");
      const opts = p.locator(".observe button");
      await opts.last().click();
      const score = () => p.evaluate(() => JSON.parse(localStorage.getItem("park.fieldbook.v2")));
      assert.equal((await score())["polar/penguin"], 2);
      await opts.first().click();
      await opts.first().click();
      assert.equal((await score())["polar/penguin"], 3);
      for (const id of ["bear", "seal"]) {
        await p.evaluate((id) => __park.getInterior().controller.openCard(id), id);
        await opts.nth(id === "bear" ? 1 : 0).click();
      }
      await p.waitForSelector(".award");
      await shot("award");
      await p.evaluate(() => __park.getInterior().exit());
      await p.reload();
      await p.waitForFunction(() => window.__park);
      await p.click("#atlas");
      assert.equal(await p.locator(".earned").count(), 1);
      await shot("progress");
      await p.getByText("已掌握", { exact: true }).click();
      assert.equal(await p.locator(".mastered").count(), 3);
      await p.getByText("未发现", { exact: true }).click();
      assert.equal(await p.locator("[data-lesson]").count(), 13);
      await p.keyboard.press("Escape");
      console.log("migration, review, mastery, badge and reload OK");
      continue;
    }
    if (key === "atlas") {
      await p.reload();
      await p.waitForFunction(() => window.__park);
      await p.click("#atlas");
      assert.ok(await p.locator(".field-book .seen").count());
      await shot("atlas");
      await p.click(".field-book .seen");
      await p.waitForSelector("#detail.open");
      await p.keyboard.press("Escape");
      for (const term of ["黑天鹅", "白鹈鹕", "双角犀鸟", "巨嘴鸟", "彩虹吸蜜鹦鹉", "太阳锥尾鹦鹉", "帝企鹅", "斑海豹"]) {
        await p.fill("#search", term);
        assert.ok(
          await p
            .locator(
              "#searchResults .search-item[data-id=" + (["帝企鹅", "斑海豹"].includes(term) ? "polar_world" : "wetlands") + "]",
            )
            .count(),
          term,
        );
      }
      await p.fill("#search", "");
      const stops = await p.evaluate(() => {
        const { train, camera } = __park.world;
        train.start();
        const stops = [];
        for (let i = 0; i < 20000 && stops.length < train.stationCount; i++) {
          train.update(0.05, camera);
          const st = train.getState().station;
          if (st) {
            stops.push(st.id);
            if (stops.length < train.stationCount) train.continueRide();
          }
        }
        return stops;
      });
      console.log(stops);
      assert.equal(new Set(stops).size, await p.evaluate(() => __park.world.train.stationCount));
      await shot("train");
      continue;
    }
    if (key === "lod") {
      const vertices = () =>
        p.evaluate(() =>
          __park.world.scene.children.reduce(
            (n, obj) => n + (obj.isInstancedMesh ? obj.geometry.attributes.position.count * obj.count : 0),
            0,
          ),
        );
      const far = await vertices();
      await p.evaluate(() => __park.world.focusFacility("petting_zoo"));
      await p.waitForFunction(() => !__park.world.tween);
      const near = await vertices();
      assert.ok(near > far);
      await shot("near");
      await p.click("#zoomReset");
      await p.waitForFunction(() => !__park.world.tween);
      assert.equal(await vertices(), far);
      console.log({ far, near });
      continue;
    }
    if (key === "sunset") {
      await p.click("#sunset");
      await p.waitForTimeout(450);
      assert.equal(await p.getAttribute("#sunset", "aria-pressed"), "true");
      await shot(key);
      await p.click("#sunset");
      assert.equal(await p.getAttribute("#sunset", "aria-pressed"), "false");
      continue;
    }
    if (["dolphin_theater-garden","sea_lion_theater-garden","beluga_theater-garden","river_rafting-garden", "forest-garden", "splash_pad-garden", "underwater_restaurant-garden"].includes(key)) {
      const item = p.locator(`.legend-item[data-id="${key.split("-")[0]}"]`);
      if (!(await item.isVisible())) await p.click("#legendToggle");
      await item.click();
      if (await item.isVisible()) await p.click("#legendToggle");
      await p.waitForFunction(() => !__park.world.tween);
      await p.waitForTimeout(450);
      await shot(key);
      if(round.startsWith("approach")){
        const id=key.split("-")[0];
        await p.click("#enterInterior");
        await p.waitForSelector(".garden-venue.rendered");
        await p.waitForTimeout(360);
        await shot(id+"-approach");
        await p.waitForTimeout(700);
        await shot(id);
        assert.ok(await p.evaluate(()=>!!__park.getInterior().scene.getObjectByName("GardenBackdrop")));
        await p.click("[data-interior-exit]");
        await p.waitForFunction(()=>!__park.getInterior() && !__park.world.tween);
        await p.waitForTimeout(360);
        await shot(id+"-return");
        await p.click("#detail.open .detail-close");
      }
      continue;
    }
    if (key === "park") {
      await p.waitForTimeout(1350);
      await shot(key);
      continue;
    }
    await p.evaluate(async (key) => {
      const a = window.__park;
      await a.openInterior(a.config.facilities.find((f) => f.interior === key));
      window.w = a.getInterior().controller;
    }, key);
    await p.waitForLoadState("networkidle");
    if (key === "polar_world")
      await p.waitForFunction(() => w.world.wildlife.models.length === 13 && w.world.belugas.bodies.length === 2);
    if (key === "bird_paradise") await p.waitForFunction(() => w.world.realBirds.count === 17);
    if (key === "whale_shark") await p.waitForFunction(() => w.world.wildlife.models.length === 1);
    console.log(key, await p.evaluate(() => w.world?.realBirds?.count ?? w.world?.wildlife?.models.length));
    if (round.endsWith("-ride")) {
      await p.click("[data-act=start]", { timeout: 4500 });
      await p.waitForFunction(() => w.phase === "riding", null, { timeout: 5000 });
      await p.waitForTimeout(660);
      await shot(key);
      if (key === "river_rafting") {
        await p.evaluate(() => {
          const update = w.update.bind(w);
          w.update = () => update(0, 12);
        });
        for (const [view, u] of [["seat", .08], ["front", .2], ["chase", .57], ["orbit", .79]]) {
          await p.evaluate(([view,u]) => {
            w.viewMode = view;
            w.carU = u;
            w.chaseInit = false;
            w.syncViewBtn();
          }, [view, u]);
          await p.waitForTimeout(420);
          await shot(view);
        }
      }
    }
    if (key.endsWith("_theater")) {
      await p.click("[data-act=seat]");
      await p.evaluate((key) => {
        w.phase = "playing";
        w.viewMix = 0;
        w.paused = true;
        w.t = key.startsWith("dolphin") ? 7.25 : key.startsWith("sea") ? 15.2 : 6.8;
      }, key);
      await p.waitForSelector(".watch-cue");
      await p.waitForTimeout(650);
      await shot(key);
      await p.click(".watch-cue");
      assert.ok(!(await p.innerText(".watch-cue")).includes("看答案"));
      const errors = await p.evaluate(() => {
        const passes = w.jumps.filter((j) => j.viaHoop);
        return passes.map((j) => {
          const pos = (t) => {
            w.applyActors(t);
            return w.actors[j.actor].node.position.clone();
          };
          const end = j.at + j.dur;
          const center = pos(j.at + j.dur / 2);
          return Math.max(
            center.distanceTo(center.clone().fromArray(j.viaHoop)),
            pos(j.at - 0.001).distanceTo(pos(j.at)),
            pos(end - 0.001).distanceTo(pos(end)),
          );
        });
      });
      assert.ok(errors.length && errors.every((e) => e < 0.015), JSON.stringify(errors));
      if (key === "beluga_theater") {
        await p.evaluate(() => {
          w.t = 19;
        });
        await p.waitForTimeout(450);
        await shot("beluga-pass");
      }
    }
    if (["forest", "splash_pad", "underwater_restaurant"].includes(key) && round.endsWith("-stage")) {
      const stops = await p.evaluate(() => w.guide.stops.map((s) => s.id));
      assert.equal(stops.length, key === "forest" ? 6 : 5);
      for (const id of stops) {
        await p.evaluate((id) => {
          const g = w.guide;
          g.hideBubble();
          g.holdT = 0;
          g.pendingArrival = undefined;
          g.stopIndex = g.stops.findIndex((s) => s.id === id);
          g.u = g.stops[g.stopIndex].u;
          g.camReady = false;
          g.update(0.01, 0);
        }, id);
        await p.waitForTimeout(430);
        await shot(key === "underwater_restaurant" && id === "fish" ? "window" : id);
        if (key === "underwater_restaurant" && id === "chef") {
          await p.evaluate(() => w.openCard("chef"));
          await p.click('[data-act="action"]', { timeout: 3500 });
          await p.waitForFunction(() => {
            const meal = w.ctx.scene.getObjectByName("MEAL__kids");
            return meal.visible && meal.position.z > -9.01;
          }, null, { timeout: 5000 });
          await p.click('[data-act="close-card"]');
          await p.waitForTimeout(300);
          await shot("kids-meal");
        }
        if (key === "splash_pad" && id === "ball") {
          await p.click('.walk-hotspot[data-id="ball"]', { timeout: 3500 });
          await p.click('[data-act="action"]', { timeout: 3500 });
          await p.waitForTimeout(450);
          await p.waitForFunction(() => {
            const streams = w.ctx.scene.getObjectByName("SplashStreams");
            // 6 × 32 个弧线段，18 道水帘，最后四个实例是地喷。触发后四股水柱同时升高。
            return streams.count === 214 && [210,211,212,213].every((i) => streams.instanceMatrix.array[i*16+5] > 1);
          }, null, { timeout: 2500 });
          await shot("splash-action");
          await p.click('[data-act="close-card"]');
          await p.waitForTimeout(200);
        }
      }
    }
    if (["ocean_wonder", "splash_pad", "underwater_restaurant"].includes(key)) {
      const safe = await p.evaluate(() =>
        w.guide.curve
          .getPoints(500)
          .every(({ x, z }) => w.cfg.avoids.every(([cx, cz, rx, rz]) => Math.hypot((x - cx) / rx, (z - cz) / rz) >= 1)),
      );
      assert.ok(safe, key + " tour crosses an obstacle");
      if (key === "splash_pad" && round.endsWith("-stage")) {
        await p.click('[data-act="tour"]');
        assert.equal(await p.evaluate(() => w.guide.isTouring), false);
        await p.waitForSelector(".walk-dpad:visible", { timeout: 2500 });
        await p.click('[data-act="tour"]');
        assert.equal(await p.evaluate(() => w.guide.isTouring), true);
      }
    }
    if (round.includes("-auto")) {
      const covered = await p.evaluate(() => {
        const g = w.guide;
        g.setPaused(false);
        g.hideBubble();
        g.holdT = 0;
        g.u = g.stops[0].u;
        g.stopIndex = 0;
        const visited = new Set();
        for (let i = 0; i < 6400; i++) {
          const id = g.update(0.05, i * 0.05);
          if (id) visited.add(id);
        }
        return [...visited];
      });
      console.log("auto tour", covered);
      for (const id of ids) assert.ok(covered.includes(id), id);
    }
    if (round.endsWith("-motion")) {
      if (key === "petting_zoo" && !round.includes("before")) {
        const stats = await p.evaluate(() => {
          const actors = w.world.farmAnimals.filter((a) => a.node.getObjectByName("NECK__" + a.node.name.slice(8)));
          const out = {};
          for (let i = 0; i <= 160; i++) {
            w.world.update(0.0625, i / 16, new Map());
            for (const { node } of actors) {
              node.updateWorldMatrix(true, true);
              const rec = (out[node.name] ??= { hoof: 1, muzzle: 2, peak: 0 });
              const v = node.position.clone();
              for (const part of [
                node,
                node.getObjectByName("JAW__" + node.name.slice(8)),
                node.getObjectByName("HEAD__" + node.name.slice(8)),
              ]) {
                let bottom = Infinity;
                const pos = part.geometry.attributes.position;
                for (let n = 0; n < pos.count; n += 3) {
                  v.fromBufferAttribute(pos, n).applyMatrix4(part.matrixWorld);
                  bottom = Math.min(bottom, v.y);
                }
                if (part === node) rec.hoof = Math.min(rec.hoof, bottom);
                else {
                  rec.muzzle = Math.min(rec.muzzle, bottom);
                  rec.peak = Math.max(rec.peak, bottom);
                }
              }
            }
          }
          return out;
        });
        console.log(stats);
        assert.equal(Object.keys(stats).length, 8);
        for (const [name, rec] of Object.entries(stats)) {
          assert.ok(Math.abs(rec.hoof) < 0.006, name + " hoof");
          assert.ok(rec.muzzle >= 0 && rec.muzzle < 0.12 && rec.peak > 0.7, name + " grazing");
        }
      }
      const ids = await p.evaluate(() => {
        const routes = w.world.wildlife?.models ?? [];
        const report = {};
        for (let i = 0; i < 161; i++) {
          w.world.update(0.05, i * 0.05, new Map());
          w.ctx.scene.updateMatrixWorld(true);
          for (const m of routes) {
            const n = m.parent.name;
            const rec = (report[n] ??= { min: Infinity, max: -Infinity, weights: new Set() });
            const v = m.position.clone();
            let low = Infinity;
            for (let j = 0; j < m.geometry.attributes.position.count; j += 7) {
              m.getVertexPosition(j, v);
              v.applyMatrix4(m.matrixWorld);
              low = Math.min(low, v.y);
            }
            rec.min = Math.min(rec.min, low);
            rec.max = Math.max(rec.max, low);
            rec.weights.add(m.morphTargetInfluences.map((x) => x.toFixed(2)).join(","));
          }
        }
        return Object.entries(report).map(([k, v]) => [k, +v.min.toFixed(3), +v.max.toFixed(3), v.weights.size]);
      });
      console.log(ids);
      for (const [name, min, max, poses] of ids) {
        assert.ok(poses > 8, name);
        if (/__(penguin_4|seal_0)$/.test(name)) assert.ok(max - min > 0.15, name);
        else if (!name.includes("swim") && !name.includes("shark")) assert.ok(max - min < 0.075, name);
      }
      await p.evaluate(() => {
        window.originalUpdate = w.update.bind(w);
        w.update = () => originalUpdate(0, window.sampleTime || 0);
      });
    }
    for (const id of ids) {
      if (round.endsWith("-motion")) {
        for (const t of key === "bird_paradise" ? [1.2, 6, 12] : [1.2, 3.65, 5.3]) {
          await p.evaluate(
            ([id, t]) => {
              window.sampleTime = t;
              w.openCard(id);
            },
            [id, t],
          );
          await p.waitForTimeout(330);
          await shot(id + "-" + t);
        }
        continue;
      }
      await p.evaluate((id) => w.openCard(id), id);
      await p.waitForTimeout(600);
      if (key === "ocean_wonder") {
        assert.equal(await p.evaluate(() => w.cardId), id);
        const reef = await p.evaluate(() => {
          const node = (name) => w.ctx.scene.getObjectByName(name);
          return [node("ShallowReef").visible, node("ReefDepth").visible, node("ENV__ocean_reef").visible];
        });
        const immersed = ["shark", "manta", "jelly"].includes(id);
        assert.deepEqual(reef, [!immersed, id === "coral", false]);
        if (id === "coral") console.log("reef", await p.evaluate(() => __park.getInterior().renderer.info.render));
        assert.equal(await p.evaluate(() => w.ctx.scene.getObjectByName("OceanDepth").visible), immersed);
        assert.equal(await p.evaluate(() => w.ctx.scene.getObjectByName("ENV__globe").visible), !immersed && id !== "coral");
      }
      if (key === "ocean_wonder" && id !== "jelly") {
        assert.equal(await p.locator(".walk-card:visible").count(), 1, id);
      } else assert.equal(await p.locator(".observe button").count(), 2, id);
      if (key === "underwater_restaurant" && id === "fish") {
        assert.ok(await p.evaluate(() => {
          const glb = w.ctx.glb;
          return glb.getObjectByName("SCHOOL__0").visible &&
            !glb.getObjectByName("ENV__restaurant_bar").visible &&
            !glb.getObjectByName("ENV__restaurant_tables").visible;
        }));
      }
      await shot(id);
      if (await p.locator(".observe button").count()) {
        await p.locator(".observe button").first().click();
        await shot(id + "-answer");
        await p.getByText("再看一次", { exact: true }).click();
        assert.equal(await p.locator(".observe button").count(), 2);
      }
    }
    if (key === "underwater_restaurant" && ids.includes("fish") && !round.endsWith("-motion")) {
      await p.click('[data-act="close-card"]');
      assert.ok(await p.evaluate(() => w.ctx.glb.getObjectByName("ENV__restaurant_bar").visible));
      await p.click('[data-act="tour"]');
      assert.equal(await p.evaluate(() => w.guide.isTouring), false);
      await p.click('[data-act="tour"]');
    }
    if (key === "ocean_wonder" && ids.length && !round.endsWith("-motion")) {
      const fromGlobe = ids.at(-1) === "earth";
      if (!fromGlobe) await p.click("[data-act=close-card]");
      await p.click("[data-act=tour]");
      if (fromGlobe) {
        await p.waitForTimeout(300);
        const coverage = await p.evaluate(() => {
          const {camera, scene} = w.ctx;
          const globe = scene.getObjectByName("ENV__globe");
          const center = globe.getWorldPosition(camera.position.clone());
          const radius = globe.getWorldScale(center.clone()).x * 4.3;
          const angle = Math.asin(radius / camera.position.distanceTo(center));
          return Math.tan(angle) / (Math.tan(camera.fov * Math.PI / 360) * Math.min(1, camera.aspect));
        });
        assert.ok(coverage > (mobile ? 0.85 : 0.6) && coverage < 1, "globe coverage " + coverage);
      }
      assert.ok(
        await p.evaluate(
          () =>
            !w.guide.isTouring &&
            !w.cardId &&
            !w.ctx.scene.getObjectByName("OceanDepth").visible &&
            !w.ctx.scene.getObjectByName("ReefDepth").visible &&
            w.ctx.scene.getObjectByName("ShallowReef").visible &&
            ["ENV__globe", "ENV__ocean_hall", "ACTOR__manta_0", "ACTOR__jelly_0", "ACTOR__shark_0"].every(
              (name) => w.ctx.scene.getObjectByName(name).visible,
            ),
        ),
      );
      const hotspot = p.locator(".walk-hotspot:not(.hide)").first();
      await hotspot.waitFor({ state: "visible", timeout: 3000 });
      await p.waitForTimeout(350);
      await shot("walk");
      const selected = await hotspot.getAttribute("data-id");
      await hotspot.click({ timeout: 3000 });
      assert.equal(await p.evaluate(() => w.cardId), selected);
    }
    await p.evaluate(() => __park.getInterior().exit());
  }
  console.log(errors);
  assert.equal(errors.length, 0);
} finally {
  await b.close();
  await server.close();
}
