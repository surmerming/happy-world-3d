import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1440, height: 810 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      server.resolvedUrls.local[0] +
        "?quality=low&lang=" +
        (mobile ? "en" : "zh"),
    );
    await page.waitForFunction(() => window.__park?.world.train);
    await page.evaluate(() =>
      __park.selectFacility("treehouse", { focus: true }),
    );
    await page.waitForFunction(() => !__park.world.tween);
    const shot = async (name) => {
      if (process.env.TREE_SHOTS)
        await page.screenshot({
          path: process.env.TREE_SHOTS + "/" + name + ".jpg",
          quality: 94,
        });
    };
    await shot(mobile ? "mobile" : "tree");
    await page.click("#treeExplore");
    await page.evaluate(() => {
      __park.world.active = false;
    });
    const step = async (frames, name) => {
      const state = await page.evaluate((frames) => {
        const w = __park.world;
        for (let i = 0; i < frames; i++) w.scenicRide.update(0.025);
        w.renderer.render(w.scene, w.camera);
        return [
          document.querySelector(".tree-walk span").textContent,
          ...w.camera.position.toArray(),
        ];
      }, frames);
      if (name) console.log(name, state[0]);
      if (name) await shot((mobile ? "m" : "d") + name);
      return state;
    };
    await step(1, "book");
    const move = async (on) => {
      if (!mobile) return on ? page.keyboard.down("w") : page.keyboard.up("w");
      const box = await page.locator(".tree-stick").boundingBox();
      if (on) {
        await page.mouse.move(box.x + box.width / 2, box.y + 5);
        await page.mouse.down();
      } else await page.mouse.up();
    };
    await move(true);
    const expected = mobile
      ? [
          "Leaf Bridge",
          "Star Lodge",
          "Gold Bridge",
          "Sun Garden",
          "Slide entrance",
        ]
      : ["青叶吊桥", "红顶星图馆", "金叶吊桥", "金顶花房", "滑梯入口"];
    for (const [n, name] of [
      [95, "bridge"],
      [85, "star"],
      [90, "rope"],
      [100, "sun"],
      [60, "start"],
    ]) {
      const [location] = await step(n, name);
      assert.equal(location, expected.shift());
      if (name === "star" && !mobile) {
        await page.mouse.move(450, 340);
        await page.mouse.down();
        await page.mouse.move(766, 395);
        await page.mouse.up();
        await step(1, "globe");
        await page.click(".tree-face");
      }
    }
    await move(false);
    await page.click(".tree-slide");
    await step(100, "slide");
    const landing = await step(240, "end");
    assert.equal(landing[0], mobile ? "Pond landing" : "池畔终点");
    await page.click(".tree-slide");
    assert.equal((await step(40))[0], mobile ? "Spiral slide" : "螺旋滑梯");
    await page.click(".tree-slide");
    assert.equal((await step(1))[0], mobile ? "Slide entrance" : "滑梯入口");
    await page.click(".tree-slide");
    await step(340);
    await page.click(".tree-face");
    assert.equal((await step(1))[0], mobile ? "Sun Garden" : "金顶花房");
    // Return across both bridges. Walking sideways must stop at the rail.
    await page.keyboard.down("s");
    assert.equal((await step(106))[0], mobile ? "Gold Bridge" : "金叶吊桥");
    await page.keyboard.up("s");
    await page.keyboard.down("d");
    const side = await step(40);
    assert.ok(side[3] > 7 && side[3] < 7.32);
    await page.keyboard.up("d");
    await page.keyboard.down("a");
    await step(9);
    await page.keyboard.up("a");
    await page.keyboard.down("s");
    assert.equal((await step(254))[0], mobile ? "Leaf Library" : "青叶书屋");
    await page.keyboard.up("s");
    await page.click(".wheel-exit");
    assert.equal(await page.evaluate(() => __park.world.isRiding()), false);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
