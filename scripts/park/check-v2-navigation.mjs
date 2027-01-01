import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "vite";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "latest");
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { host: "127.0.0.1", port: 5334, hmr: false }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const report = [];
try {
  for (const width of [390, 1440]) {
    const mobile = width === 390;
    const p = await browser.newPage({ viewport: { width, height: mobile ? 844 : 900 }, hasTouch: mobile });
    p.setDefaultTimeout(10000);
    const press = (s) => (mobile ? p.tap(s) : p.click(s));
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(server.resolvedUrls.local[0] + (mobile ? "prototype/park-3d.html" : "") + "?lang=zh");
    for (const lang of ["zh", "en"]) {
      if (lang === "en") await press(".language-toggle");
      await p.waitForFunction(
        (lang) =>
          document.documentElement.lang.startsWith(lang) && window.__park && loading.classList.contains("done"),
        lang,
      );
      const row = { width, lang };
      const inspect = async (name) => {
        await p.waitForTimeout(500);
        const result = await p.evaluate(() => {
          const seen = [...document.querySelectorAll(".topbar,.zoom-ctl,.exp-dock,#legend,#detail.open")];
          const collisions = [],
            ids = [];
          for (const el of document.querySelectorAll(".poi-label:not(.hide)")) {
            const r = el.getBoundingClientRect();
            if (!r.width) continue;
            ids.push(el.dataset.id);
            if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
              collisions.push(el.dataset.id);
            for (const other of seen) {
              const a = other.getBoundingClientRect();
              if (a.left < r.right && a.right > r.left && a.top < r.bottom && a.bottom > r.top)
                collisions.push([el.dataset.id, other.dataset.id || other.className]);
            }
            seen.push(el);
          }
          return { ids, collisions };
        });
        console.log(width, lang, name, result);
        assert.deepEqual(result.collisions, []);
        row[name] = result.ids;
        await p.screenshot({ path: dir + "/" + width + "-" + lang + "-" + name + ".jpg", quality: 85 });
      };
      await inspect("overview");
      assert(row.overview.length >= 8 && row.overview.length <= 12);
      await press("#legendToggle");
      const categories = await p.evaluate(() => Object.keys(__park.config.categories));
      row.filters = {};
      for (const key of categories) {
        await p.selectOption("#placeCategory", key);
        await p.waitForFunction((key) => {
          const labels = [...document.querySelectorAll(".poi-label:not(.hide)")];
          return labels.length && labels.every(el => !el.classList.contains("zone") &&
            __park.config.facilities.some(f => f.id === el.dataset.id && f.category === key));
        }, key);
        const visible = await p.locator(".legend-item:visible").evaluateAll(nodes => nodes.map(n => n.dataset.id));
        assert.deepEqual(visible, await p.evaluate(key => __park.config.facilities.filter(f => f.category === key).map(f => f.id), key));
        row.filters[key] = visible.length;
      }
      await p.selectOption("#placeCategory", "service");
      await p.fill("#search", await p.evaluate(() => __park.config.facilities.find(f => f.id === "gate").name));
      await press(".search-item:not([data-id])");
      assert.equal(await p.locator(".search-item").first().getAttribute("data-id"), "gate");
      await p.fill("#search", "");
      await p.selectOption("#placeCategory", "service");
      await p.screenshot({ path: dir + "/" + width + "-" + lang + "-filter.jpg", quality: 85 });
      await press("#legendToggle");
      await inspect("services");
      assert(row.services.includes("family_service"));
      await press(".clear-category");
      await p.waitForFunction(() => document.querySelectorAll(".zone:not(.hide)").length >= 6);
      row.districts = await p.locator(".zone:not(.hide) .district-icon").count();
      assert.equal(row.districts, 8);
      if (!mobile) {
        const label = p.locator(".zone[data-id=gate]");
        await label.hover();
        await label.locator(".place-preview").waitFor({state:"visible"});
        await p.screenshot({path: dir + "/" + lang + "-preview.jpg",quality:85});
      }
      await press("#legendToggle");
      const missing = await p.evaluate(() => {
        const missing = [];
        const input = document.querySelector("#search");
        for (const f of __park.config.facilities) {
          input.value = f.name;
          input.dispatchEvent(new Event("input"));
          if (document.querySelector(".search-item")?.dataset.id !== f.id) missing.push(f.id);
        }
        return missing;
      });
      assert.deepEqual(missing, []);
      await p.fill("#search", "");
      await press("#legendToggle");
      await press("#zoomIn");
      await p.waitForFunction(() => !__park.world.tween);
      await inspect("zoom");
      await press("#zoomReset");
      await p.waitForFunction(() => !__park.world.tween);
      await press("#legendToggle");
      await p.fill("#search", lang === "zh" ? "亲子服务中心" : "family center");
      await press(".search-item[data-id=family_service]");
      await p.waitForFunction(() => !__park.world.tween);
      await inspect("family");
      assert(row.family.includes("family_service"));
      await press("#enterInterior");
      await p.waitForFunction(() => __park.getInterior()?.renderer?.info.render.calls > 0);
      await press("[data-interior-exit]");
      await press(".detail-close");
      await press("#zoomReset");
      await p.waitForFunction(() => !__park.world.tween);
      await p.dblclick(".poi-label[data-id=gate]");
      await p.waitForFunction(() => __park.getInterior()?.renderer?.info.render.calls > 0);
      await press("[data-interior-exit]");
      await press(".detail-close");
      assert.deepEqual(errors, []);
      report.push(row);
      writeFileSync(dir + "/navigation.json", JSON.stringify(report, null, 2) + "\n");
    }
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}
