import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { chromium } = require("playwright-core");
const { createServer } = await import(require.resolve("vite"));
const server = await createServer({ server: { host: "127.0.0.1", port: 5289, hmr: false } });
await server.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1100, height: 710 }, hasTouch: true, isMobile: true });
p.on("pageerror", (e) => console.log(e.message));
try {
  await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html");
  await p.waitForFunction(() => window.__park);
  await p.waitForTimeout(950);
  const open = () => p.evaluate(() => __park.openInterior(__park.config.facilities.find((f) => f.id === "polar_world")));
  await open();
  await p.waitForTimeout(600);
  const sound = p.locator(".walk-sound");
  const before = await sound.innerText();
  await sound.tap({ timeout: 2000 });
  assert.notEqual(await sound.innerText(), before);
  await p.tap("[data-interior-exit]");
  await p.evaluate(() => {
    const old = window.addEventListener,
      remove = window.removeEventListener;
    window.activeKeys = new Set();
    window.addEventListener = function (k, f, ...a) {
      if (k === "keydown") activeKeys.add(f);
      return old.call(this, k, f, ...a);
    };
    window.removeEventListener = function (k, f, ...a) {
      if (k === "keydown") activeKeys.delete(f);
      return remove.call(this, k, f, ...a);
    };
  });
  await p.route("**/guide-voice/index.json", async (r) => {
    await new Promise((done) => setTimeout(done, 1800));
    await r.fulfill({ json: { clips: {} } });
  });
  const req = p.waitForRequest("**/guide-voice/index.json");
  const opening = open();
  await req;
  await p.tap("[data-interior-exit]", { timeout: 1200 });
  await opening;
  await p.waitForTimeout(500);
  assert.deepEqual(await p.evaluate(() => [__park.getInterior() === null, activeKeys.size]), [true, 0]);
} finally {
  await b.close();
  await server.close();
}
