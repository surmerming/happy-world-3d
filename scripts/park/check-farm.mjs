import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const rides = process.argv.includes("--rides");
const cinema = process.argv.includes("--cinema");
const candy = process.argv.includes("--candy");
const dir =
  process.env.FARM_SHOTS ??
  "docs/park-3d/v2/163/" +
    (rides ? "rides/" : cinema ? "cinema/" : candy ? "candy/" : "") +
    round;
mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  for (const quality of round === "before"
    ? ["high"]
    : ["high", "medium", "low"]) {
    const reduced = (quality === "low") !== process.argv.includes("--invert");
    const p = await browser.newPage({
      viewport: { width: 960, height: 600 },
      reducedMotion: reduced ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(
      server.resolvedUrls.local[0] + "?quality=" + quality + "&lang=zh",
    );
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
    });
    if (cinema) {
      await p.evaluate(() =>
        __park.selectFacility("cinema_5d", { focus: true }),
      );
      await p.waitForFunction(() => !__park.world.tween);
    }
    for (const [name, x, y, z, a, b, c] of rides
      ? [
          ["balloon", 49, 19, 154, 76, 13, 125],
          ["landing", 66, 13, 131, 76, 0, 125],
          ["carousel", 48, 15, -16, 52, 12.5, 24],
          ["cups", 76, 8, 34, 78, 3, 16],
          ["tea", 76, 4, 37, 78, 4, 23],
          ["night", 48, 15, -16, 52, 12.5, 24],
        ]
      : cinema
        ? [
            ["facade"],
            ["roof", 45, 24, 93, 59, 16, 65],
            ["night", 45, 24, 93, 59, 16, 65],
          ]
        : candy
          ? [
              ["coach"],
              ["whale", 104, 4, 70, 99, 4.6, 60],
              ["whale-night", 104, 4, 70, 99, 4.6, 60],
              ["plot", 105, 68, 40, 105, 0, 40],
              ["entry", 108, 2, 41, 108, 2, 24],
              ["street", 83, 5, 39, 107, 3, 39],
              ["blocks", 97, 2.6, 33, 101, 2, 26],
              ["court", 90, 23, 43, 107, 0, 22],
              ["corner", 88, 2, 38, 96, 0.5, 33],
              ["bubbles", 109, 2, 38, 112, 2.5, 45],
              ["robot", 115, 2, 39, 112, 2, 45],
              ["night", 109, 2, 38, 112, 2.5, 45],
            ]
          : [
              ["plot", 103, 53, -19, 103, 0, -19],
              ["gate", 94, 6, 7, 103, 2, -18],
              ["pig", 96, 1.5, -6, 93.5, 0.85, -10],
              ["pair", 106, 1.42, -5, 103, 0.75, -8.6],
              ["beds", 107, 2.6, -10, 111, 0.6, -13],
              ["mill", 104, 4, -17, 99, 4, -31],
              ["night", 104, 4, -17, 99, 4, -31],
            ]) {
      const result = await p.evaluate(
        async ([name, x, y, z, a, b, c]) => {
          const w = __park.world;
          w.setActive(false);
          w.setSunset(false, ["night", "whale-night"].includes(name), false);
          w.sky.season = { spring: 0, autumn: 2, winter: 3 }[name] ?? 1;
          w.updateRides(8, 0);
          w.sky.update(8, -1);
          w.water.update(8, 0);
          const cam = w.camera;
          let bounds;
          if (name === "facade") {
            /* preserve focus */
          } else if (name === "coach") {
            const t = w.train;
            t.trainT = t.stations.find((s) => s.station.id === "family_zone").t;
            t.update(0, cam);
            const car = t.carriages.at(-1);
            const decor = car.getObjectByName("Chocolate coach");
            decor.geometry.computeBoundingBox();
            const { min, max } = decor.geometry.boundingBox;
            if (
              min.x < -1.09 ||
              max.x > 1.09 ||
              min.y < 1.23 ||
              max.y > 3.52 ||
              min.z < -1.85 ||
              max.z > 1.85 ||
              !t.carriages[0].getObjectByName("Snow coach")
            )
              throw Error("coach bounds");
            bounds = [min.toArray(), max.toArray()];
            const local = (x, y, z) =>
              car.localToWorld(cam.position.clone().set(x, y, z));
            cam.position.copy(local(4.6, 4.8, -1.6));
            cam.lookAt(local(0, 2, 0));
          } else {
            cam.position.set(x, y, z);
            cam.lookAt(a, b, c);
          }
          if (name !== "facade") cam.fov = 52;
          cam.updateProjectionMatrix();
          w.treeLod?.update(cam);
          w.renderer.render(w.scene, cam);
          return {
            bounds,
            eye: cam.position.toArray(),
            triangles: w.renderer.info.render.triangles,
          };
        },
        [name, x, y, z, a, b, c],
      );
      report.push({ quality, reduced, name, ...result });
      await p.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 90,
      });
    }
    if (rides) {
      const result = await p.evaluate(async () => {
        const w = __park.world,
          rotor = w.scene.getObjectByName("RIDE__roundabout");
        const horses = rotor.children.filter((o) =>
          o.name.startsWith("PONY__"),
        );
        const cups = w.scene.getObjectsByProperty("name", "CUP__0");
        for (let i = 1; i < 6; i++)
          cups.push(w.scene.getObjectByName("CUP__" + i));
        const sample = (t) => {
          w.updateRides(t, 0);
          return [
            rotor.rotation.y,
            ...horses.map((h) => h.position.y),
            ...cups.map((c) => c.rotation.y),
          ];
        };
        const start = sample(8),
          end = sample(9);
        const gallery = rotor.getObjectByName("Crown gallery");
        const mounts = gallery.children.filter((o) =>
          o.name.startsWith("Gallery mount"),
        );
        if (mounts.length !== 10) throw Error("upper horses");
        const { Box3 } =
          await import("/node_modules/three/build/three.module.js");
        const trim = w.scene.getObjectByName("Tea biscuits");
        const biscuits = new Box3().setFromObject(trim, true);
        let gap = Infinity;
        let bottom = Infinity,
          top = -Infinity;
        for (let i = 0; i < 64; i++) {
          sample(9 + i / 20);
          rotor.updateWorldMatrix(true, true);
          for (const cup of cups) {
            cup.updateWorldMatrix(true, true);
            gap = Math.min(
              gap,
              biscuits.min.y - new Box3().setFromObject(cup, true).max.y,
            );
          }
          for (const mount of mounts) {
            const box = new Box3().setFromObject(mount, true);
            bottom = Math.min(bottom, box.min.y);
            top = Math.max(top, box.max.y);
          }
        }
        if (gap < 0.1) throw Error("tea " + gap);
        if (bottom < 14.27 || top > 18.81)
          throw Error(JSON.stringify({ bottom, top }));
        return {
          bottom,
          gap,
          top,
          horses: horses.length,
          cups: cups.length,
          changed: end.filter((v, i) => Math.abs(v - start[i]) > 0.0001).length,
        };
      });
      assert.deepEqual(
        { horses: result.horses, cups: result.cups, changed: result.changed },
        {
          horses: 10,
          cups: 6,
          changed: reduced ? 0 : 17,
        },
      );
      report.push({ quality, reduced, result });
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    if (cinema) {
      const spans = await p.evaluate(() => {
        const ship = __park.world.scene.getObjectByName("Cinema starship");
        return [ship, ship.getObjectByName("Starship lights")].map((m) => {
          m.geometry.computeBoundingBox();
          const { min, max } = m.geometry.boundingBox;
          if (
            Math.max(-min.x, max.x) > 16.5 ||
            min.z < -12 ||
            max.z > 10 ||
            min.y < -0.1
          )
            throw Error("Outside roof");
          return { min: min.toArray(), max: max.toArray() };
        });
      });
      const fire = await p.evaluate(() => {
        const w = __park.world,
          particles = w.scene.getObjectByName("Dream lake fireworks");
        const opacity = particles.geometry.attributes.color;
        const visible = particles.visible;
        const samples = [8, 8.2, 8.8].map((t) => {
          w.sky.update(t, -1);
          return opacity.getW(0);
        });
        w.setSunset(false, false, false);
        w.sky.update(8, -1);
        if (particles.visible) throw Error("day");
        return { visible, samples };
      });
      assert.equal(fire.visible, !reduced);
      if (!reduced) assert.ok(fire.samples[0] === 0 && fire.samples[1] > 0.8);
      report.push({ quality, spans, fire });
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    if (candy) {
      const gate = await p.evaluate(async () => {
        const { Raycaster, Vector3 } =
          await import("/node_modules/three/build/three.module.js");
        const w = __park.world,
          mesh = w.scene.getObjectByName("ENV__districts");
        const mats = w.scene.getObjectByName("Playland cushions");
        const heights = [];
        for (const x of [100.6, 115.4, 108])
          for (const z of [16, 28]) {
            const hits = new Raycaster(
              new Vector3(x, 3, z),
              new Vector3(0, -1, 0),
            ).intersectObject(mats);
            if (
              !hits.length ||
              Math.abs(hits[0].point.y - (x === 108 ? 0.37 : 0.49)) > 0.005
            )
              throw Error("mat surface");
            heights.push(hits[0].point.y);
          }
        const peak = new Raycaster(
          new Vector3(99.05, 8, 26),
          new Vector3(0, -1, 0),
        ).intersectObject(mats)[0]?.point.y;
        if (!(peak > 4.7 && peak < 4.8)) throw Error("turret " + peak);
        let rays = 0;
        for (let x = 106.5; x <= 109.5; x += 0.125)
          for (let y = 0.5; y <= 2.5; y += 0.25) {
            const ray = new Raycaster(
              new Vector3(x, y, 40),
              new Vector3(0, 0, -1),
              0,
              10,
            );
            if (ray.intersectObject(mesh, false).length)
              throw Error("gate " + x + " " + y);
            rays++;
          }
        const bot = w.scene.getObjectByName("Bubble robot"),
          foam = w.scene.getObjectByName("Candy bubbles");
        const paths = JSON.parse(
          w.scene.getObjectByName("ENV__roads").userData.paths,
        )
          .flat()
          .filter(([x, y]) => x > 90 && x < 130 && y < -25 && y > -60);
        let road = Infinity,
          shift = 0;
        const a = bot.geometry.attributes.position,
          point = new Vector3();
        for (let i = 0; i < a.count; i++) {
          point.fromBufferAttribute(a, i).applyMatrix4(bot.matrixWorld);
          for (const [x, y] of paths)
            road = Math.min(road, Math.hypot(point.x - x, point.z + y));
        }
        const water = ["Whale bubbles", "SplashPadDrops"].map((name) => {
          const mesh = w.scene.getObjectByName(name);
          return { mesh, first: mesh.instanceMatrix.array.slice() };
        });
        w.water.update(9, 0);
        const spray = water.map(({ mesh, first }) => {
          const moved = mesh.instanceMatrix.array.some(
            (v, i) => v !== first[i],
          );
          if (moved === matchMedia("(prefers-reduced-motion: reduce)").matches)
            throw Error(mesh.name);
          return { name: mesh.name, count: mesh.count, moved };
        });
        const prev = foam.instanceMatrix.array.slice();
        for (let j = 1; j <= 180; j++) {
          w.updateRides(8 + j / 30, 0);
          const now = foam.instanceMatrix.array;
          for (let k = 0; k < now.length; k += 16) {
            if (!Number.isFinite(now[k + 13])) throw Error("bubble");
            if (now[k] > 0.01 && prev[k] > 0.01)
              shift = Math.max(shift, Math.abs(now[k + 13] - prev[k + 13]));
          }
          prev.set(now);
        }
        if (
          road < 3 ||
          shift > 0.1 ||
          (shift === 0) !==
            matchMedia("(prefers-reduced-motion: reduce)").matches
        )
          throw Error(JSON.stringify({ road, shift }));
        return { rays, road, shift, count: foam.count, heights, peak, spray };
      });
      report.push({ quality, reduced, gate });
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    const states = await p.evaluate(() => {
      const w = __park.world,
        get = (n) => w.scene.getObjectByName(n),
        pig = get("Meadow pig"),
        visitor = get("Explorer");
      const home = pig.position.clone().set(93.5, 0.23, -9.9);
      const modes = new Set(),
        samples = [],
        pairModes = new Set();
      const lead = get("Meadow rabbit"),
        follow = get("Meadow companion");
      let minGap = Infinity;
      if (follow && follow.userData.behaviour !== "sleep") throw Error("night");
      const start = lead.position.clone();
      const mill = get("Mill sails"),
        lights = get("Mill windows"),
        initial = mill.rotation.z;
      if (!lights.visible) throw Error("dark windows");
      const farm = get("POI__petting_zoo");
      const animals = [];
      farm.traverse((o) => {
        if (/^ANIMAL__(duck|alpaca|pony|rabbit|goat|sheep)_\d+$/.test(o.name))
          animals.push(o);
      });
      const kinds = [...new Set(animals.map((o) => o.name.split("_")[2]))];
      if (kinds.length !== 6) throw Error("missing animals " + kinds);
      const duck = animals.find((o) => o.name.startsWith("ANIMAL__duck"));
      const origin = duck.position.clone();
      const paths = JSON.parse(get("ENV__roads").userData.paths)
        .flat()
        .filter(([x, y]) => x > 65 && x < 140 && Math.abs(y) < 55);
      const rail = w.train.curve.getSpacedPoints(3200).filter((p) => p.x > 0);
      let road = Infinity,
        track = Infinity,
        lane = Infinity,
        fence = Infinity;
      const point = start.clone();
      function measure(pos) {
        for (const [x, y] of paths)
          road = Math.min(road, (pos.x - x) ** 2 + (pos.z + y) ** 2);
        for (const q of rail)
          track = Math.min(track, (pos.x - q.x) ** 2 + (pos.z - q.z) ** 2);
        const local = farm.worldToLocal(point.copy(pos));
        if (local.z > 10) lane = Math.min(lane, Math.abs(local.x) * 0.7);
      }
      for (const name of ["Pumpkin beds", "Farm mill", "Mill sails"]) {
        const mesh = get(name),
          a = mesh.geometry.attributes.position;
        for (let i = 0; i < a.count; i++)
          measure(
            point.fromBufferAttribute(a, i).applyMatrix4(mesh.matrixWorld),
          );
      }
      function checkAnimals() {
        for (const animal of [lead, follow, pig]) {
          measure(animal.position);
          if (animal !== pig)
            fence = Math.min(
              fence,
              Math.hypot(
                Math.max(0, Math.abs(point.x + 8) - 2.5),
                Math.max(0, Math.abs(point.z - 10) - 1.5),
              ) * 0.7,
            );
        }
      }
      w.setSunset(false, false, false);
      visitor.visible = false;
      for (let i = 0; i <= 680; i++) {
        if (i === 640) {
          visitor.visible = true;
          visitor.position.copy(home);
          visitor.position.z += 4;
        }
        w.updateRides(10 + i / 20, 0);
        if (follow) {
          checkAnimals();
          pairModes.add(follow.userData.behaviour);
          minGap = Math.min(
            minGap,
            Math.hypot(
              lead.position.x - follow.position.x,
              lead.position.z - follow.position.z,
            ),
          );
          if (
            matchMedia("(prefers-reduced-motion: reduce)").matches &&
            start.distanceTo(lead.position) > 0
          )
            throw Error("motion");
        }
        modes.add(pig.userData.behaviour);
        if (
          Math.hypot(pig.position.x - home.x, pig.position.z - home.z) > 1.251
        )
          throw Error("pig range");
        if (i % 40 === 0) samples.push(pig.position.toArray());
      }
      if (follow) {
        visitor.position.set(109, 0, -8);
        for (let i = 0; i < 40; i++) {
          w.updateRides(45 + i / 20, 0);
          checkAnimals();
        }
        pairModes.add(follow.userData.behaviour);
        if (minGap < 1.1) throw Error("rabbit gap " + minGap);
      }
      const clearance = {
        road: Math.sqrt(road),
        rail: Math.sqrt(track),
        lane,
        fence,
      };
      if (
        lights.visible ||
        (initial === mill.rotation.z) !==
          matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        throw Error("mill");
      if (clearance.road < 3 || clearance.rail < 5 || lane < 2.4 || fence < 0.7)
        throw Error(JSON.stringify(clearance));
      return {
        clearance,
        kinds,
        duckDistance: origin.distanceTo(duck.position),
        initial,
        final: mill.rotation.z,
        modes: [...modes],
        samples,
        pairModes: [...pairModes],
        minGap,
      };
    });
    assert.equal(states.duckDistance === 0, reduced);
    report.push({ quality, reduced, ...states });
    assert.deepEqual(
      states.pairModes.sort(),
      reduced ? ["idle"] : ["chase", "graze", "greet"],
    );
    if (reduced)
      assert.equal(new Set(states.samples.map(JSON.stringify)).size, 1);
    else
      assert.deepEqual(states.modes.sort(), [
        "graze",
        "greet",
        "run",
        "sleep",
        "walk",
      ]);
    assert.deepEqual(errors, []);
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  await server.close();
}
