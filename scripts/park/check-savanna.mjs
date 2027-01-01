import { preview } from "vite";
import assert from "node:assert/strict";
import { residentData } from "../../prototype/park-3d/interiors/walk/resident-data.ts";
import { chromium } from "playwright-core";
const s = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: process.argv[2] ? { width: 390, height: 844 } : { width: 1040, height: 700 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  const animals = residentData((zh, en) => (process.argv[2] ? en : zh)).filter((r) => r.theme === "savanna");

  await p.goto(s.resolvedUrls.local[0] + "?lang=" + (process.argv[2] ? "en" : "zh"));
  await p.waitForFunction(() => window.__park);
  await p.waitForTimeout(1700);
  const shot = (name) => p.screenshot({ path: "/tmp/sav-" + name + ".jpg", quality: 85 });
  await shot("map");
  await p.click("#trainBtn");
  const count = await p.evaluate(() => {
    const { train, camera } = __park.world;
    for (let i = 0; i < 15000; i++) {
      train.update(0.05, camera);
      if (train.getState().paused) {
        if (train.getState().station.id === "petting_zoo") return train.stationCount;
        if (!rideAlternate.hidden) throw Error("Unexpected second exit");
        rideContinue.click();
      }
    }
    throw Error("Station not reached");
  });
  assert.equal(count, 8);
  assert.ok(await p.isVisible("#rideGetOff"));
  assert.ok(await p.isVisible("#rideAlternate"));
  await shot("station");
  await p.click("#rideAlternate", { timeout: 4000 });
  await p.waitForTimeout(1800);
  await shot("gate");
  await p.click("#enterInterior", { timeout: 4000 });
  await p.waitForFunction(() => __park.getInterior()?.controller?.residents);
  const names = await p.evaluate(() => __park.config.interiors.savanna.hotspots.map((h) => h.id));
  assert.equal(names.length, 9);
  await p.waitForFunction(
    (ids) => ids.every((id) => __park.getInterior().scene.getObjectByName("resident-" + id)?.children.length),
    names,
    { timeout: 12000 },
  );
  await p.waitForTimeout(600);
  await shot("entry");
  await p.waitForFunction(() => __park.getInterior().controller.cardId === "african-lion", null, { timeout: 45000 });
  await p.waitForFunction(() => __park.getInterior().controller.narration.speaking);
  for (const id of names) {
    await p.evaluate((id) => __park.getInterior().controller.openCard(id), id);
    await p.waitForTimeout(350);
    await shot(id);
    const animal = animals.find((r) => r.id === id);
    assert.equal(await p.locator(".walk-card .observe button").count(), 2);
    assert.equal(await p.locator(".walk-card h3").innerText(), animal.lesson[0]);
    await p.locator(".walk-card .observe button").nth(animal.lesson[3]).click({ timeout: 3000 });
    await p.waitForFunction(
      (id) => __park.getInterior().controller.narration.player.currentSrc.endsWith("savanna-" + id + "-explain.mp3"),
      id,
    );
    console.log(id, animal.lesson[0]);
  }
  await p.evaluate(() => __park.getInterior().exit());
  await p.waitForFunction(() => !__park.getInterior());
  await p.click(".detail-close", { timeout: 5000 });
  await p.click("#atlas", { timeout: 5000 });
  assert.equal(await p.locator('[data-lesson^="savanna/"].mastered').count(), 9);
  assert.equal(await p.locator(".badges .earned").count(), 1);
  await shot("atlas");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  s.httpServer.close();
}
