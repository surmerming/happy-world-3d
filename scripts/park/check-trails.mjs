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
  const out = "docs/park-3d/v2/36/";
  const shot = (id) => p.screenshot({ path: out + id + ".jpg", quality: 88 });
  const open = async (id) => {
    await p.click("#explore");
    await p.click("#" + id);
  };
  const exit = async () => {
    await p.click("#endExp");
    await p.waitForFunction(() => !__park.world.tween);
  };
  const result = await p.evaluate(async () => {
    const { reservoirs } =
      await import("/prototype/park-3d/world/realm/river.ts");
    const solver = reservoirs(),
      s = solver.state;
    for (let i = 0; i < 600; i++) solver.step(0.05, false);
    const dry = s.flow[2];
    for (let i = 0; i < 2400; i++) solver.step(0.05, true);
    const wet = s.flow[2];
    return {
      dry,
      wet,
      balance: Math.abs(s.input + 210 - s.output - s.snow - s.lake - s.marsh),
    };
  });
  assert(result.wet > result.dry && result.balance < 1e-6);
  await open("boat");
  await p.waitForTimeout(600);
  await shot("boat");
  await p.click("#moor");
  const position = () =>
    p.evaluate(() =>
      __park.world.scene.getObjectByName("Swan ferry").position.toArray(),
    );
  const a = await position();
  await p.waitForTimeout(240);
  const b1 = await position();
  assert.equal(a[0], b1[0]);
  assert.equal(a[2], b1[2]);
  await p.click("#moor");
  await p.keyboard.down("d");
  await p.evaluate(() => {
    for (let i = 0; i < 10; i++) __park.world.expedition.update(0.05);
  });
  await p.keyboard.up("d");
  assert((await position())[2] < a[2] + 1);
  await p.evaluate(() => {
    for (let i = 0; i < 600; i++) __park.world.expedition.update(0.05);
  });
  result.blossomsEnd = await position();
  assert(result.blossomsEnd[0] < -198);
  await p.click("#stream");
  for (let i = 0; i < 5; i++) {
    await p.evaluate(() => {
      for (let k = 0; k < 42; k++) __park.world.expedition.update(0.05);
    });
    await shot("creek-" + i);
  }
  await p.evaluate(() => {
    for (let i = 0; i < 600; i++) __park.world.expedition.update(0.05);
  });
  await shot("bay");
  result.creekEnd = await position();
  assert.equal(result.creekEnd[0], result.blossomsEnd[0]);
  await exit();
  await open("walk");
  const walkPos = () =>
    p.evaluate(() =>
      __park.world.scene.getObjectByName("Explorer").position.toArray(),
    );
  result.lawn = await p.evaluate(async () => {
    const { terrainWalk } =
      await import("/prototype/park-3d/world/realm/terrain-walk.ts");
    const w = __park.world,
      field = terrainWalk(w.scene.getObjectByName("ENV__terrain").parent);
    let open = 0;
    for (let x = -200; x < 200; x++)
      for (let z = -145; z < 145; z++) if (field(x, z) !== null) open++;
    return { open, lake: field(0, -12), edge: field(225, 140) };
  });
  assert(
    result.lawn.open > 1000 &&
      result.lawn.lake === null &&
      result.lawn.edge === null,
  );
  // Turn away from a path and actually walk onto terrain using the game's inputs.
  result.offRoad = await p.evaluate(() => {
    const w = __park.world,
      places = document.querySelector("#walkPlace");
    const step = (key, n) => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
      for (let j = 0; j < n; j++) w.expedition.update(0.05);
      window.dispatchEvent(new KeyboardEvent("keyup", { key }));
    };
    for (let i = 1; i < places.options.length; i++)
      for (let turns = 0; turns < 66; turns += 4) {
        places.selectedIndex = i;
        places.dispatchEvent(new Event("change"));
        step("d", turns);
        for (let j = 0; j < 32; j++) {
          step("w", 1);
          const a = w.scene.getObjectByName("Explorer").position;
          if (
            Math.abs(a.y - 0.19) > 0.001 &&
            a.y < 0.4 &&
            Math.hypot(a.x + 55.8, a.z + 50) > 8
          )
            return a.toArray();
        }
      }
    return null;
  });
  assert(result.offRoad);
  await p.selectOption("#walkPlace", { index: 7 });
  await p.waitForTimeout(200);
  const before = await walkPos();
  await p.click("#nearby");
  await p.click("#nextStop");
  await p.waitForFunction(
    () =>
      __park.world.scene.getObjectByName("Way lights") &&
      __park.world.camera.position.y > -79,
  );
  await shot("tunnel");
  await p.click("#interact");
  await p.click("#endExp");
  await p.waitForFunction(() => document.body.dataset.exp === "walk");
  assert.deepEqual(await walkPos(), before);
  await exit();
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#explore");
  await p.selectOption("#fest", { index: 2 });
  await shot("options");
  await p.click("#festival");
  for (let j = 0; j < 12; j++) {
    if (j === 0) {
      await p.waitForTimeout(1300);
      await shot("story");
    }
    await p.waitForFunction(
      () => document.querySelector(".festival-token").style.left !== "",
    );
    const press = async (k) => {
      const rect = await p.locator(".festival-token").nth(k).boundingBox();
      await p.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
    };
    const icons = await p.locator(".festival-token").allTextContents();
    const game = j % 4;
    if (j > 0 && j < 4) await shot("story-" + game);
    if (game === 3) await p.click("#remembered");
    const pairs = Array.from(new Set(icons)).map((v) =>
      icons.flatMap((text, i) => (text === v ? [i] : [])),
    );
    const targets =
      game === 1
        ? icons
            .map((s, i) => ({ s, i }))
            .filter((x) => /[123]$/.test(x.s))
            .sort((a, b) => +a.s.slice(-1) - +b.s.slice(-1))
            .map((x) => x.i)
        : pairs.find((a) => a.length === 3);
    if (game === 2) {
      await press(pairs[0][0]);
      await press(pairs[1][0]);
    } else
      await press(
        game === 1 ? targets[2] : pairs.find((a) => a.length === 1)[0],
      );
    assert(
      (await p.innerText(".festival-story")).includes("再找找"),
      String(j),
    );
    for (const k of game === 2 ? pairs.flat() : targets) await press(k);
    assert.equal(await p.locator(".festival-token:visible").count(), 0);
    if (j !== 11) await p.click("#monthNext");
  }
  await p.click("#monthReplay");
  assert.equal(await p.locator(".festival-token:visible").count(), 6);
  result.months = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("park.festival.v1")),
  );
  assert.equal(new Set(result.months).size, 12);
  await exit();
  await p.setViewportSize({ width: 1200, height: 760 });
  await p.evaluate(async () => {
    const w = __park.world,
      T = await import("/node_modules/three/build/three.module.js");
    w.setActive(false);
    const path = JSON.parse(
      w.scene.getObjectByName("POI__jungle_coaster").userData.route,
    );
    const line = new T.CatmullRomCurve3(
      path.map((a) => new T.Vector3(...a)),
      true,
    );
    window.frame = (id) => {
      const c = w.camera;
      c.fov = 59;
      if (typeof id === "number") {
        const t = id / 600,
          dir = line.getTangentAt(t),
          up = new T.Vector3(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
        c.position.copy(line.getPointAt(t)).addScaledVector(up, 2);
        c.lookAt(line.getPointAt(t + 0.042).addScaledVector(up, 1.1));
      } else {
        const [x, y, z, u, h, v] = {
          pig: [95, 2.5, -9, 94, 1, -15],
          deer: [65, 3, -65, 63, 1, -72],
          duck: [-14, 4, 5, -15, 0, -7],
        }[id];
        c.position.set(x, y, z);
        c.lookAt(u, h, v);
      }
      c.updateProjectionMatrix();
      w.renderer.render(w.scene, c);
    };
  });
  await p.addStyleTag({
    content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
  });
  for (const id of [109, 187, 228, 353, "pig", "deer", "duck"]) {
    await p.evaluate((id) => frame(id), id);
    await shot("view-" + id);
  }
  const mobile = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: "reduce",
  });
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.goto(server.resolvedUrls.local[0] + "?lang=en&quality=low");
  await mobile.tap("#explore");
  await mobile.selectOption("#fest", { index: 2 });
  await mobile.tap("#festival");
  for (const i of await mobile
    .locator(".festival-token")
    .evaluateAll((els) =>
      els.flatMap((b, i) => (b.textContent === "❄" ? [i] : [])),
    ))
    await mobile.locator(".festival-token").nth(i).tap();
  assert.match(await mobile.innerText(".festival-story"), /train/);
  await mobile.reload();
  await mobile.tap("#explore");
  await mobile.tap("#festival");
  assert.match(await mobile.innerText(".exp-hud output"), /1 ?\/ ?12/);
  await mobile.tap("#endExp");
  await mobile.tap("#explore");
  await mobile.tap("#boat");
  await mobile.tap("#moor");
  await mobile.screenshot({ path: out + "boat-en.jpg" });
  await mobile.tap("#stream");
  await mobile.tap("#endExp");
  await mobile.close();
  assert.deepEqual(errors, []);
  console.log(result);
  writeFileSync(out + "trails.json", JSON.stringify(result, null, 2));
} finally {
  await b.close();
  await server.close();
}
