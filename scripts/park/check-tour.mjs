import {scanPool} from "./check-pool-motion.mjs";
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
      assert.equal(selected.length, ids.length || 24);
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
      const totalLessons = await p.locator("[data-lesson]").count();
      assert.equal(totalLessons, await p.locator(".field-book progress").evaluate(el => el.max));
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
      assert.equal(await p.locator("[data-lesson]").count(), totalLessons - 3);
      await p.keyboard.press("Escape");
      for (const [lesson, answer] of [["restaurant/fish", 1], ["ocean/nettle", 0]]) {
        await p.click("#atlas");
        await p.locator('[data-lesson="' + lesson + '"]').click();
        await p.click("#enterInterior");
        await p.waitForFunction(id => __park.getInterior()?.controller?.cardId === id, lesson.split("/")[1]);
        await opts.nth(answer).click();
        assert.equal((await score())[lesson], 3);
        if (lesson === "ocean/nettle") {
          await p.waitForSelector(".award");
          assert.match(await p.locator(".award").innerText(), /水下探秘/);
          await shot("ocean-award");
        }
        await p.click("[data-interior-exit]");
        await p.waitForFunction(() => !__park.getInterior());
      }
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
      await p.waitForFunction(() => w.world.wildlife.models.length === 13);
    if (key === "bird_paradise") await p.waitForFunction(() => w.world.realBirds.count === 17);
    if (["whale_shark", "ocean_wonder"].includes(key)) await p.waitForFunction(() => w.world.wildlife.models.length === 5);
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
      const drift = await p.evaluate(() => {
        const actor = w.actors.at(-1).node;
        const start = actor.position.clone();
        w.update(0.05, 1);
        return [w.t, start.distanceTo(actor.position)];
      });
      assert.equal(drift[0], 0);
      assert.ok(drift[1] > 0.01, "No pre-show swimming");
      if (round.includes("bounds")) {
        await shot(key + "-waiting");
        await p.evaluate(() => {
          const actor = w.actors.at(-1).node;
          const start = actor.position.clone();
          w.phase = "seating";
          w.viewMode = "seat";
          w.update(.05, 1);
          if (w.t !== 0 || actor.position.distanceTo(start) < .01) throw Error("Seating freeze");
          w.phase = "idle";
          w.viewMode = "overview";
        });
      }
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
        w.applyActors(w.cfg.duration - 0.001);
        const last = w.actors.map(({node}) => node.position.clone());
        w.wrapped = true;
        w.applyActors(0);
        w.wrapped = false;
        w.actors.forEach(({node}, i) => {
          if (node.position.distanceTo(last[i]) > 0.025) throw Error("Loop seam " + node.name);
        });
        const passes = w.jumps;
        return passes.map((j) => {
          const pos = (t) => {
            w.applyActors(t);
            return w.actors[j.actor].node.position.clone();
          };
          const end = j.at + j.dur;
          const mid = j.at + j.dur / 2;
          const center = pos(mid);
          const ay = (pos(mid + 0.05).y - 2 * center.y + pos(mid - 0.05).y) / 0.05 ** 2;
          if (Math.abs(ay + 9.81) > 1e-5) throw Error("Jump gravity " + ay);
          return Math.max(
            j.viaHoop ? center.distanceTo(center.clone().fromArray(j.viaHoop)) : 0,
            pos(j.at - 0.001).distanceTo(pos(j.at)),
            pos(end - 0.001).distanceTo(pos(end)),
          );
        });
      });
      assert.ok(errors.length && errors.every((e) => e < 0.015), JSON.stringify(errors));
      if (round.includes("bounds")) {
        const minima = await p.evaluate(scanPool);
        console.log("BOUNDS", key, JSON.stringify(minima));
        for (const [name, [gap, t, actor]] of Object.entries(minima))
          assert.ok(Number.isFinite(gap) && gap > (name === "bottom" ? -5.25 : 0),
            key + " " + name + " actor " + actor + " at " + t + " gap " + gap);
      }
      if (key === "dolphin_theater") {
        await p.evaluate(() => { w.t = 19.8; });
        await p.waitForTimeout(450);
        const contact = await p.evaluate(() => {
          const lead = w.actors[0].node;
          return lead.userData.rostrum.clone().applyQuaternion(lead.quaternion).add(lead.position).distanceTo(w.ball.position);
        });
        assert.ok(Math.abs(contact - 0.54) < 1e-5, "Ball contact " + contact);
        await p.evaluate(() => { w.t = 20.35; });
        await p.waitForTimeout(450);
        await shot("dolphin-ball");
      }
      if (key === "sea_lion_theater") {
        await p.evaluate(() => { w.t = 8; });
        await p.waitForTimeout(450);
        await shot("balance");
        const contact = await p.evaluate(() => {
          const lead = w.actors[0].node;
          const nose = lead.userData.nose.clone();
          nose.x += lead.morphTargetInfluences[0] * 0.079;
          return nose.applyQuaternion(lead.quaternion).add(lead.position).distanceTo(w.ball.position);
        });
        assert.ok(Math.abs(contact - 0.54) < 1e-5, "Balance contact " + contact);
      }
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
          .every(({ x, z }) => {
            const allowed = w.guide.pushOut(x, z, 1);
            return Math.hypot(x - allowed.x, z - allowed.z) < 1e-5;
          }),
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
      if (key === "bird_paradise") {
        const counts = await p.evaluate(() => {
          const birds = w.world.realBirds;
          const swans = birds.perched.filter(b => b.wake);
          const sitters = birds.perched.filter(b => !b.wake);
          const flyers = birds.flying.filter(b => Number.isFinite(b.rest));
          birds.update(0, 0);
          const start = swans.map(b => b.ob.position.clone());
          for (let i = 1; i <= 600; i++) {
            birds.update(0, i / 10);
            for (const b of sitters) {
              if (b.ob.position.distanceTo(b.base) > 0.001) throw Error("Stationary bird slid");
            }
            swans.forEach(({ob}, j) => {
              const {x,z} = ob.position;
              if (Math.hypot(x / 5, (z + 1.5) / 3.5) > 1) throw Error("Swan left pond");
              if (i === 60 && ob.position.distanceTo(start[j]) < 1) throw Error("Swan stalled");
              for (let k = 0; k < j; k++) {
                if (ob.position.distanceTo(swans[k].ob.position) < 2.6) throw Error("Swan overlap");
              }
            });
          }
          for (const b of flyers) {
            const landed = 0.64 * 2 * Math.PI / b.speed;
            birds.update(0, landed + 0.05);
            const atRest = b.ob.position.clone();
            birds.update(0, landed + 2.5);
            if (b.ob.position.distanceTo(atRest) > 0.001) throw Error("Bird slid on branch");
          }
          return [swans.length, sitters.length, flyers.length];
        });
        assert.deepEqual(counts, [5, 3, 3]);
      }
      if (key === "forest") {
        const phases = await p.evaluate(() => {
          const {node,base} = w.world.themeWorld.butterflies[0];
          return [3.65,7.8,8.9].map(t => {
            w.world.update(0, t, new Map());
            return node.position.distanceTo(base);
          });
        });
        assert.ok(phases[0] > 0.5 && phases[1] < 0.001 && phases[2] < 0.001, "Flower landing " + phases);
      }
      if (key === "polar_world") {
        const error = await p.evaluate(() => {
          const animals = w.world.wildlife;
          const cub = animals.models.find(m => m.parent.name === "ANIMAL__bear_1").parent;
          animals.update(0);
          const home = cub.position.clone();
          animals.update(2);
          if (cub.position.distanceTo(home) > 0.001) throw Error("Bear cub sliding at rest");
          animals.update(8);
          if (cub.position.distanceTo(home) < 0.8) throw Error("Cub did not walk");
          const seal = animals.models.find(m => m.parent.name === "ANIMAL__seal_0");
          animals.update(0);
          const ice = seal.parent.position.clone();
          animals.update(11);
          if (seal.parent.position.y >= 0 || Math.abs(seal.morphTargetInfluences[3]) < 0.1)
            throw Error("Seal did not swim");
          animals.update(16);
          if (seal.morphTargetInfluences[4] <= 0) throw Error("Seal did not pull onto ice");
          animals.update(22.999);
          if (seal.parent.position.distanceTo(ice) > 0.001) throw Error("Seal missed return");
          const bird = animals.models.find(m => m.parent.name === "ANIMAL__penguin_4").parent;
          let worst = 0;
          for (let t = 5.2; t < 11.8; t += 0.05) {
            animals.update(t);
            const forward = bird.position.clone().set(0, 1, 0).applyQuaternion(bird.quaternion);
            const start = bird.position.clone();
            animals.update(t + 0.001);
            worst = Math.max(worst, forward.angleTo(bird.position.clone().sub(start)));
          }
          return worst;
        });
        assert.ok(error < 0.002, "penguin heading error " + error);
      }
      if (["ocean_wonder", "whale_shark"].includes(key)) {
        const error = await p.evaluate(() => {
          const world = w.world;
          if (!world.orbit.length) throw Error("Missing swimmers");
          const rates = world.orbit.map(() => [Infinity, 0]);
          let worst = 0;
          for (let t = 0; t < 40; t += 0.5) {
            world.update(0, t, new Map());
            const start = world.orbit.map(({node}) => node.position.clone());
            world.update(0, t + 0.001, new Map());
            world.orbit.forEach(({node}, i) => {
              const a = world.orbit[i];
              if (a.fins) {
                const rate = Math.hypot((node.position.x-start[i].x)/a.rx, (node.position.z-start[i].z)/a.rz) / (.001*a.speed);
                rates[i][0] = Math.min(rates[i][0],rate);
                rates[i][1] = Math.max(rates[i][1],rate);
              }
              const forward = node.position.clone().set(0, 0, -1).applyQuaternion(node.quaternion);
              worst = Math.max(worst, forward.angleTo(node.position.clone().sub(start[i])));
            });
          }
          world.orbit.forEach((a,i) => {
            const [min,max] = rates[i];
            if (a.fins && !(min>.42 && min<.8 && max>1.2 && max<1.45)) throw Error(a.node.name+" stroke rates "+rates[i]);
          });
          return worst;
        });
        assert.ok(error < 0.002, "swimmer heading error " + error);
      }
      if (key === "petting_zoo" && !round.includes("before")) {
        const stats = await p.evaluate(() => {
          const ducks = w.world.farmAnimals.filter(a => a.kind === "duck");
          if (ducks.length !== 3) throw Error("Missing ducklings");
          const prev = ducks.map(a => a.node.position.clone());
          const dips = ducks.map(()=>0);
          for (let frame = 0; frame <= 60 * 30; frame++) {
            w.world.update(0, frame / 30, new Map());
            ducks.forEach(({node},i) => {
              const ring = node.parent.getObjectByName("BILL_RIPPLE__" + i);
              const speed = node.position.distanceTo(prev[i]) * 30;
              if (ring.visible && frame) {
                dips[i]++;
                if (speed > 0.45 || Math.abs(ring.position.distanceTo(node.position) - .44) > .12)
                  throw Error("Dabbling drift " + i + " " + speed);
              }
              for(let j=0;j<i;j++) if(node.position.distanceTo(ducks[j].node.position)<.85)
                throw Error("Ducklings overlap");
              prev[i].copy(node.position);
            });
          }
          if (dips.some(n=>n<60)) throw Error("No autonomous dabbling " + dips);
          const bunny = w.world.farmAnimals.find(a => a.kind === "rabbit");
          const sample = (t, fed) => {
            w.world.update(0, 8 - bunny.phase + t, fed ? new Map([["rabbit", 8 - bunny.phase + 2.68]]) : new Map());
            return bunny.node.position.clone();
          };
          const a = sample(0.05, false), b = sample(0.10, true), c = sample(0.15, true);
          if (Math.abs((c.y - 2 * b.y + a.y) / 0.05 ** 2 + 9.81) > 1e-5) throw Error("Jump acceleration");
          if (sample(0.55, false).distanceTo(sample(0.75, false)) > 1e-6) throw Error("Sliding at rest");
          if (sample(5, false).distanceTo(sample(7.99, false)) > 1e-6) throw Error("Rabbit missed rest");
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
        else if (/^ACTOR__(turtle|manta)/.test(name)) assert.ok(max - min > 0.12, name);
        else if (!name.includes("swim") && !name.includes("shark")) assert.ok(max - min < 0.075, name);
      }
      await p.evaluate(() => {
        window.originalUpdate = w.update.bind(w);
        w.update = () => originalUpdate(0, window.sampleTime || 0);
      });
    }
    for (const id of ids) {
      if (round.endsWith("-motion")) {
        const times = key === "bird_paradise" ? [1.2, 6, 12] :
          id === "duck" ? [1.2, 4.55, 5.3] : id === "seal" ? [1.2, 11, 16, 21.5] : [1.2, 3.65, key === "forest" ? 7.8 : 5.3];
        for (const t of times) {
          await p.evaluate(
            ([id, t]) => {
              // A previous slow-motion click leaves a separate playback clock.
              w.playbackTime = null;
              window.sampleTime = t;
              w.openCard(id);
            },
            [id, t],
          );
          await p.waitForTimeout(330);
          if ((key==="petting_zoo" && id==="duck") || (key==="whale_shark" && ["manta","turtle"].includes(id)))
            assert.ok(await p.locator(".walk-card-tip.watch-motion").isVisible());
          assert.equal(await p.evaluate(() => w.currentTime), t, "observation clock " + id);
          await shot(id + "-" + t);
          if (t === 5.3 && ["turtle", "manta", "sheep", "duck"].includes(id)) {
            await p.click("[data-act=study]", { timeout: 3000 });
            assert.equal(await p.evaluate(() => w.slowLeft), 10);
            await p.click("[data-act=study]");
            assert.equal(await p.evaluate(() => w.slowLeft), 0);
          }
        }
        continue;
      }
      await p.evaluate((id) => w.openCard(id), id);
      await p.waitForTimeout(600);
      if (key === "ocean_wonder") {
        assert.equal(await p.evaluate(() => w.cardId), id);
        const reef = await p.evaluate(() => {
          const node = (name) => w.ctx.scene.getObjectByName(name);
          return [node("ShallowReef").visible, node("ReefDepth").visible, node("ENV__jelly_gallery").visible];
        });
        const immersed = ["shark", "manta", "giant"].includes(id);
        assert.deepEqual(reef, [!immersed, id === "coral", !immersed && id !== "coral"]);
        if (id === "coral") console.log("reef", await p.evaluate(() => __park.getInterior().renderer.info.render));
        assert.equal(await p.evaluate(() => w.ctx.scene.getObjectByName("OceanDepth").visible), immersed);
        assert.equal(await p.evaluate(() => w.ctx.scene.getObjectByName("ENV__ocean_hall").visible), !immersed && id !== "coral");
      }
      if (key === "ocean_wonder" && id !== "nettle") {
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
      await p.click("[data-act=close-card]");
      await p.click("[data-act=tour]");
      assert.ok(
        await p.evaluate(
          () =>
            !w.guide.isTouring &&
            !w.cardId &&
            !w.ctx.scene.getObjectByName("OceanDepth").visible &&
            !w.ctx.scene.getObjectByName("ReefDepth").visible &&
            w.ctx.scene.getObjectByName("ShallowReef").visible &&
            ["ENV__tank", "ENV__ocean_hall", "ACTOR__manta_0", "ENV__jelly_gallery", "ACTOR__shark_0"].every(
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
