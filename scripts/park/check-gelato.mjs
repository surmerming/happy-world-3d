import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/108/" + round;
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
    const touch = quality === "low";
    const p = await browser.newPage({
      viewport: { width: 960, height: 600 },
      hasTouch: touch,
      reducedMotion: touch ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(
      server.resolvedUrls.local[0] +
        "?lang=" +
        (touch ? "en" : "zh") +
        "&quality=" +
        quality,
    );
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content:
        "#loading,.label-layer,.zoom-ctl,#legend{display:none!important}",
    });
    const shot = (name) =>
      p.screenshot({
        path: dir + "/" + quality + "-" + name + ".jpg",
        quality: 91,
      });
    const hidden = await p.addStyleTag({
      content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
    });
    const survey = await p.evaluate(() => {
      const w = __park.world;
      w.setActive(false);
      w.scene.updateMatrixWorld();
      const roads = JSON.parse(
        w.scene.getObjectByName("ENV__roads").userData.paths,
      )
        .flat()
        .filter(([x, y]) => x > -161 && x < -120 && y > 0 && y < 30);
      const meshes = [];
      if (w.scene.getObjectByName("ENV__bayGelato"))
        return {
          roads,
          original: !!w.scene.getObjectByName("Gelato"),
          vertices:
            w.scene.getObjectByName("ENV__bayGelato").geometry.attributes
              .position.count,
        };
      w.scene.traverseVisible((o) => {
        if (o.isMesh && !o.isInstancedMesh) meshes.push(o);
      });
      const r = new w.raycaster.constructor();
      r.ray.direction.set(0, -1, 0);
      const grid = [];
      for (let z = -18; z <= -2; z++) {
        let row = [];
        for (let x = -149; x <= -129; x++) {
          r.ray.origin.set(x, 20, z);
          const hits = r.intersectObjects(meshes, false);
          row.push(
            hits
              .filter((h) => h.point.y > -0.3)
              .map((h) => [h.object.name, +h.point.y.toFixed(2)])
              .slice(0, 3),
          );
        }
        grid.push(row);
      }
      return { roads, grid };
    });
    if (round !== "before") assert.ok(survey.original && survey.vertices > 0);
    report.push({ quality, survey });
    for (const [name, x, y, z, a, b, c] of [
      ["terrace", -133, 8, 5, -139, 3, -12],
      ["lane", -149, 4, -9, -139, 3, -14],
      ["counter", -138, 3.6, -2, -139, 4, -14],
      ["site", -139, 48, -10, -139, 0, -11],
      ["shop", -144, 6, -1, -139, 3, -15],
      ["front", -139, 3, -3, -139, 3, -15],
      ["coast", -183, 45, 9, -151, 0, -17],
    ]) {
      await p.evaluate(
        ([x, y, z, a, b, c]) => {
          const w = __park.world,
            cam = w.camera;
          cam.position.set(x, y, z);
          cam.lookAt(a, b, c);
          cam.fov = 52;
          cam.updateProjectionMatrix();
          w.renderer.render(w.scene, cam);
        },
        [x, y, z, a, b, c],
      );
      await shot(name);
    }
    const lights = [];
    for (const mode of ["sunset", "night", "day"]) {
      const visible = await p.evaluate((mode) => {
        const w = __park.world,
          cam = w.camera;
        w.setSunset(mode === "sunset", mode === "night", false);
        w.updateRides(8, 0.05);
        w.sky.update(8,-1);
        cam.position.set(-133, 8, 5);
        cam.lookAt(-139, 3, -12);
        w.renderer.render(w.scene, cam);
        return w.scene.getObjectByName("Gelato lights").visible;
      }, mode);
      assert.equal(visible, mode !== "day");
      lights.push({ mode, visible });
      await shot(mode);
    }
    report.at(-1).lights = lights;
    await hidden.evaluate((el) => el.remove());
    await p.evaluate(() => __park.world.setActive(true));
    if (touch) await p.setViewportSize({ width: 390, height: 844 });
    const press = (sel) => (touch ? p.tap(sel) : p.click(sel));
    await press("#quickWalk");
    await p.selectOption("#walkPlace", { index: 8 });
    await p.waitForTimeout(250);
    await shot("walk");
    const menu = p.locator(".gelato-menu");
    const cone = () =>
      p.evaluate(() => {
        const m = __park.world.scene.getObjectByName("Explorer cone");
        return m.visible ? m.children[0].material.color.getHex() : null;
      });
    const flavours = [];
    for (const i of [0, 1, 2, 2, 0]) {
      const b = menu.locator("button").nth(i);
      if (touch) await b.tap();
      else await b.click();
      flavours.push(await cone());
    }
    assert.deepEqual(flavours, [0xff708b, 0xffb42d, 0x51d8bd, null, 0xff708b]);
    report.at(-1).flavours = flavours;
    await shot("taste");
    const grip = await p.evaluate(() => {
      const w = __park.world,
        m = w.scene.getObjectByName("Explorer cone");
      let gap = 0;
      for (let i = 0; i < 32; i++) {
        w.expedition.update(0.05);
        const hand = m.parent.localToWorld(m.position.clone().set(0, -0.43, 0));
        gap = Math.max(
          gap,
          hand.distanceTo(m.localToWorld(m.position.clone().set(0, -0.09, 0))),
        );
      }
      return gap;
    });
    assert.ok(grip < 1e-5);
    report.at(-1).grip = grip;
    if (touch) {
      const layout = () =>
        p.evaluate(() => {
          const m = document
              .querySelector(".gelato-menu")
              .getBoundingClientRect(),
            n = document.querySelector(".exp-hud nav").getBoundingClientRect();
          return {
            width: innerWidth,
            height: innerHeight,
            left: m.left,
            right: m.right,
            top: m.top,
            bottom: m.bottom,
            overlap:
              m.right > n.left &&
              m.left < n.right &&
              m.bottom > n.top &&
              m.top < n.bottom,
          };
        });
      const views = [await layout()];
      await p.setViewportSize({ width: 844, height: 390 });
      await p.waitForTimeout(250);
      await shot("landscape");
      views.push(await layout());
      for (const v of views)
        assert.ok(
          v.left >= 0 &&
            v.right <= v.width &&
            v.top >= 0 &&
            v.bottom <= v.height &&
            !v.overlap,
        );
      assert.ok(views[1].left > views[1].width * 0.6);
      report.at(-1).views = views;
    }
    const steps = await p.evaluate(() => {
      const w = __park.world;
      const pos = () => w.scene.getObjectByName("Explorer").position.toArray();
      const run = (key, n, dt = 0.05) => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key }));
        for (let i = 0; i < n; i++) w.expedition.update(dt);
        window.dispatchEvent(new KeyboardEvent("keyup", { key }));
        return pos();
      };
      const turn = () => run("a", 20, Math.PI / 76);
      const start = pos(),
        front = run("w", 15);
      run("s", 3);
      turn();
      const west = run("w", 20);
      run("d", 20, Math.PI / 76);
      const road = run("w", 30);
      return { start, front, west, road };
    });
    assert.ok(
      Math.abs(steps.front[2] + 9.6) < 0.01 &&
        Math.abs(steps.west[0] + 147) < 0.01 &&
        Math.abs(steps.road[2] + 20.4) < 0.01,
      JSON.stringify(steps),
    );
    report.at(-1).steps = steps;
    assert.ok(await menu.isHidden());
    assert.equal(await cone(), 0xff708b);
    await press("#endExp");
    assert.equal(await cone(), null);
    assert.deepEqual(errors, []);
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report));
} finally {
  await browser.close();
  await server.close();
}
