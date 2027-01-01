// Run after pnpm build
import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

import { readFileSync, statSync } from "node:fs";
import { residentData } from "../../prototype/park-3d/interiors/walk/resident-data.ts";
import { lessons } from "../../prototype/park-3d/interiors/walk/lessons-zh.ts";
import questions from "../../prototype/park-3d/locale/questions.json" with { type: "json" };
import stops from "../../prototype/park-3d/locale/stops.json" with { type: "json" };

assert.deepEqual(Object.keys(questions).sort(), Object.keys(lessons).sort());
const interiors = JSON.parse(readFileSync("dist/facilities.json", "utf8")).interiors;
const rooms = Object.values(interiors);
const residents = residentData((zh) => zh);
const residentStops = residents.map(({ theme, id }) => {
  const hall = Object.keys(interiors).find((key) => interiors[key].walk?.theme === theme);
  return hall + "/" + id;
});
const residentLessons = residents.map(({ theme, id }) => theme + "/" + id);
for (const key of Object.keys(lessons)) {
  const [theme, id] = key.split("/");
  assert(rooms.some(room => room.show?.type === theme ||
    (room.walk?.theme === theme && room.hotspots?.some(stop => stop.id === id))), key);
}
for (const lang of ["", "en/"]) {
  const base = "dist/guide-voice/" + lang;
  const manifest = (path) => {
    const data = JSON.parse(readFileSync(path + "index.json", "utf8"));
    assert.equal(data.model, "Qwen3-TTS-1.7B-Base");

    return data.clips;
  };
  const clips = manifest(base);
  const lessonBase = "dist/lesson-voice/" + lang;
  const prompts = manifest(lessonBase);
  for (const key of [...Object.keys(stops), ...residentStops]) {
    const clip = clips[key];
    assert.equal(clip?.speaker, "girl", key);
    assert(clip?.dur > 0 && statSync(base + clip.file).size > 4096, key);
  }
  for (const key of [...Object.keys(questions), ...residentLessons]) {
    const file =
      !lang && key === "beluga/beluga" ? "polar-beluga" : key.replace("/", "-");
    for (const part of ["ask", "explain"]) {
      const clip = prompts[file + "-" + part];
      assert.equal(clip?.speaker, part === "ask" ? "boy" : "girl", key);
      assert(clip?.dur > 0 && statSync(lessonBase + clip.file).size > 4096, key);
    }
  }
}

const server = await preview({ preview: { host: "127.0.0.1", port: 5248 } });
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.addInitScript(() => {
    window.played = [];
    document.addEventListener(
      "playing",
      (e) => window.played.push(e.target.currentSrc),
      true,
    );
    const Original = Audio;
    window.Audio = class extends Original {
      constructor(...args) {
        super(...args);
        this.addEventListener("playing", () =>
          window.played.push(this.currentSrc),
        );
      }
    };
  });
  await page.goto(server.resolvedUrls.local[0] + "?quality=low");
  for (const en of [true, false]) {
    await page.waitForFunction(() => window.__park);
    await Promise.all([
      page.waitForEvent("load"),
      page.click(".language-toggle"),
    ]);
    await page.waitForFunction(() => window.__park);
    const prefix = en ? "en/" : "";
    assert.equal(await page.getAttribute("html", "lang"), en ? "en" : "zh-CN");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("park.language")),
      en ? "en" : "zh",
    );
    if (en)
      assert.doesNotMatch(
        (await page.locator("body").innerText()).replace("中文", ""),
        /[一-龥]/,
      );
    await page.click("#atlas");
    if (en)
      assert.doesNotMatch(await page.locator("dialog").innerText(), /[一-龥]/);
    await page.keyboard.press("Escape");
    await page.evaluate(() =>
      __park.openInterior(
        __park.config.facilities.find((f) => f.id === "aquarium"),
        "whale_shark",
      ),
    );
    const check = async (suffix) => {
      console.log("Checking", suffix);
      await page.waitForFunction(
        (s) => window.played.some((url) => url.endsWith(s)),
        suffix,
        { timeout: 10000 },
      );
    };
    await check("lesson-voice/" + prefix + "aquarium-whale_shark-ask.mp3");
    if (en)
      assert.doesNotMatch(
        await page.locator("#interiorLayer").innerText(),
        /[一-龥]/,
      );
    await page
      .getByText(en ? "Side to side" : "左右摆尾", { exact: true })
      .click();
    await check("lesson-voice/" + prefix + "aquarium-whale_shark-explain.mp3");
    await page.click("[data-interior-exit]");
    await page.waitForFunction(() => !__park.getInterior());
    await page.evaluate(() => __park.openInterior(
      __park.config.facilities.find(f => f.interior === "ocean_wonder"), "nettle"));
    await check("lesson-voice/" + prefix + "ocean-nettle-ask.mp3");
    await page.getByText(en ? "It pulses" : "一收一张", { exact: true }).click();
    await check("lesson-voice/" + prefix + "ocean-nettle-explain.mp3");
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("park.fieldbook.v2"))["ocean/nettle"]), 3);
    await page.click("[data-interior-exit]");
    await page.waitForFunction(() => !__park.getInterior());
    await page.evaluate(() =>
      __park.openInterior(
        __park.config.facilities.find((f) => f.id === "aquarium"),
        "manta",
      ),
    );
    const manta = "guide-voice/" + prefix + "whale_shark/manta.mp3";
    await check(manta);
    await page.click("[data-act=listen]");
    await page.waitForFunction(
      (s) => window.played.filter((url) => url.endsWith(s)).length >= 2,
      manta,
    );
    await page.click("[data-act=close-card]");
    // Advance the tour to just before a stop so the normal arrival code runs.
    await page.evaluate(() => {
      const guide = __park.getInterior().controller.guide;
      guide.stopIndex = guide.stops.findIndex((stop) => stop.id === "turtle");
      guide.u = guide.stops[guide.stopIndex].u - 0.005;
    });
    await check("guide-voice/" + prefix + "whale_shark/turtle.mp3");
    await page.click("[data-interior-exit]");
    await page.waitForFunction(() => !__park.getInterior());
    await page.evaluate(async () => {
      await __park.openInterior(__park.config.facilities.find(f => f.interior === "polar_world"));
      const guide = __park.getInterior().controller.guide;
      guide.stopIndex = guide.stops.findIndex(stop => stop.id === "arctic-fox");
      guide.u = guide.stops[guide.stopIndex].u - 0.005;
    });
    await check("guide-voice/" + prefix + "polar_world/arctic-fox.mp3");
    await page.evaluate(() => { __park.getInterior().controller.guide.holdT = .01; });
    await check("lesson-voice/" + prefix + "polar-arctic-fox-ask.mp3");
    await page.locator(".observe button").last().click();
    await check("lesson-voice/" + prefix + "polar-arctic-fox-explain.mp3");
    await page.click("[data-interior-exit]");
    await page.waitForFunction(() => !__park.getInterior());
    await page.evaluate(() =>
      __park.openInterior(
        __park.config.facilities.find((f) => f.id === "beluga_theater"),
      ),
    );
    const beluga = en ? "en/beluga-beluga" : "polar-beluga";
    await check("lesson-voice/" + beluga + "-ask.mp3");
    await page
      .getByText(en ? "Up and down" : "上下摆", { exact: true })
      .click();
    await check("lesson-voice/" + beluga + "-explain.mp3");
    await page.click("[data-interior-exit]");
    const played = await page.evaluate(() => window.played);
    assert(played.every((url) => url.includes("-voice/en/") === en));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.close();
}
