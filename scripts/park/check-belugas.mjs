import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const server = await createServer({ server: { host: "127.0.0.1", hmr: false } });
await server.listen();
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error));
  await page.goto(server.resolvedUrls.local[0] + "?quality=low");
  await page.waitForFunction(() => window.__park);
  await page.evaluate(async () => {
    localStorage.setItem("park.fieldbook.v2", JSON.stringify({ "polar/beluga": 2 }));
    await __park.openInterior(__park.config.facilities.find(f => f.id === "polar_world"));
  });
  const polar = await page.evaluate(() => {
    const nodes = [];
    __park.getInterior().scene.traverse(node => nodes.push(node.name));
    return nodes;
  });
  assert.ok(polar.includes("ENV__polar_seal_pool"));
  assert.ok(!polar.some(name => /beluga/i.test(name)));
  await page.reload();
  await page.waitForFunction(() => window.__park);
  await page.click("#atlas");
  const card = page.locator('[data-lesson="beluga/beluga"]');
  assert.match(await card.innerText(), /已观察\s+白鲸馆/);
  await card.click();
  await page.click("#enterInterior");
  await page.waitForSelector(".show-intro");
  assert.equal(await page.evaluate(() => __park.getInterior().controller.actors.length), 4);
  await page.getByRole("button", { name: "上下摆" }).click();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("park.fieldbook.v2"))["beluga/beluga"]), 3);
  await page.click('[data-act="seat"]');
  await page.waitForFunction(() => __park.getInterior().controller.t > 0);
  assert.deepEqual(errors, []);
  console.log("极地世界海豹池、白鲸馆四头白鲸、图鉴迁移与表演通过");
} finally {
  await browser?.close();
  await server.close();
}
