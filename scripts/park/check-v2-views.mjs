import { chromium } from "playwright-core";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const dir = "docs/park-3d/v2/" + (process.argv[2] || "09");
mkdirSync(dir, { recursive: true });
const s = await createServer({ server: { host: "127.0.0.1", port: 5340, hmr: false }, logLevel: "error" });
await s.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(s.resolvedUrls.local[0] + "?quality=high&lang=zh");
  await p.waitForFunction(() => window.__park?.world.train);
  await p.addStyleTag({ content: "#park-app > :not(#stage),.label-layer {visibility:hidden!important}" });
  console.log(
    await p.evaluate(() =>
      Object.fromEntries(
        [...__park.world.anchors].map(([id, v]) => [id, v.toArray().map((x) => +x.toFixed(1))]),
      ),
    ),
  );
  const views = {
    kids: [120, 115, 154, 126, 0, 52],
    avenue: [0, 32, 117, 0, 4, 60],
    axis: [0, 13, 101, 0, 20, -39],
    west: [-137, 88, 158, -132, 0, 75],
    coast: [-213, 63, 12, -142, 3, -33],
    east: [177, 82, 94, 134, 0, 4],
    ridge: [120, 78, 32, 70, 27, -93],
    grove: [-70, 21, 129, -100, 5, 92],
    market: [0, 7, 90, 11, 3, 65],
  };
  const keys = process.argv.slice(3);
  for (const key of keys.length
    ? keys
    : [
        "overview",
        "night",
        "cable_west",
        "polar_world",
        ...Object.keys(views),
        "avenue-night",
        "grove-night",
      ]) {
    const [id] = key.split("-");
    await p.evaluate(
      ({ id, pose, night }) => {
        const w = __park.world;
        w.setSunset(false, night);
        if (pose) {
          w.camera.position.set(...pose.slice(0, 3));
          w.camera.fov = 40;
          w.camera.updateProjectionMatrix();
          w.controls.target.set(...pose.slice(3));
          w.controls.update();
        } else {
          if (["overview", "night"].includes(id)) w.resetView();
          else w.focusFacility(id);
          w.tween.t = 1;
        }
      },
      { id, pose: views[id], night: key.endsWith("night") },
    );
    await p.waitForTimeout(520);
    await p.screenshot({ path: dir + "/" + key + ".jpg", quality: 88 });
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await s.close();
}
