import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const server = await createServer({ server: { host: "127.0.0.1", port: 0, hmr: false } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
  for (const lang of ["zh", "en"]) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.addInitScript(() => {
      window.clips = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.src.includes("/train-voice/")) window.clips.push(this);
        return play.call(this);
      };
    });
    await page.goto(server.resolvedUrls.local[0] + (lang === "zh" ? "" : "prototype/park-3d.html") + "?quality=low&lang=" + lang);
    await page.waitForFunction(() => window.__park?.world.train);
    await page.click("#trainBtn");
    await page.waitForFunction(() => window.clips[0]?.currentTime > 0);
    const result = await page.evaluate(() => {
      const { train, camera } = __park.world;
      const state = () => train.getState();
      if (train.wheels.length !== 4 * (1 + train.carriages.length)) throw Error("Missing wheels");
      for (const wheel of train.wheels) {
        const scale = wheel.getWorldScale(wheel.position.clone());
        if (Math.abs(scale.y - scale.z) > 1e-6) throw Error("Oval wheel");
      }
      const tick = () => {
        const start = train.trainT;
        const angle = train.wheels[0].rotation.x;
        const before = train.speed;
        train.update(0.05, camera);
        const distance = ((train.trainT - start + 1) % 1) * train.length;
        if (Math.abs((train.wheels[0].rotation.x - angle) * train.wheels[0].userData.rollingRadius - distance) > 1e-6)
          throw Error("Wheel slip");
        if (Math.abs(train.speed - before) > 0.125001) throw Error("Sudden speed change");
      };
      const waitForStop = () => {
        for (let i = 0; i < 5000 && !state().paused; i++) tick();
        if (!state().paused) throw Error("No stop");
      };
      const src = clips[0].src;
      viewToggle.click();
      if (clips.length !== 1) throw Error("Repeated announcement");
      trainSound.click();
      if (!clips[0].paused) throw Error("Mute failed");
      trainSound.click();
      waitForStop();
      trainNonstop.click();
      if (!ridePrompt.hidden || state().paused) throw Error("Failed to depart");
      const stops = [];
      let next = state().nextStation;
      for (let i = 0; i < 20000 && stops.length < train.stationCount * 2; i++) {
        tick();
        if (state().paused) throw Error("Stopped during nonstop ride");
        if (state().nextStation !== next) {
          stops.push(next.id);
          next = state().nextStation;
          if (!clips.at(-1).src.endsWith("/" + next.id + ".mp3")) throw Error("Wrong announcement");
        }
      }
      const remaining = () => ((train.stations[train.stationIndex].t - train.trainT + 1) % 1) * train.length;
      for (let i = 0; i < 5000 && remaining() > 3; i++) tick();
      if (remaining() > 3) throw Error("Did not approach platform");
      trainNonstop.click();
      if (next === state().nextStation) throw Error("Too late to brake");
      next = state().nextStation;
      waitForStop();
      if (state().station !== next || ridePrompt.hidden) throw Error("Missed stop");
      rideContinue.click();
      trainBtn.click();
      if (!clips.at(-1).paused) throw Error("Announcement still playing");
      return { src, stops, count: train.stationCount };
    });
    assert.equal(result.count, 8);
    assert.equal(result.stops.length, 16);
    assert.equal(new Set(result.stops).size, 8);
    assert.equal(result.src.includes("/train-voice/en/"), lang === "en");
    console.log(lang, result.src, result.stops.length);
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
