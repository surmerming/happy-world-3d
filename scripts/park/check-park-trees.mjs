// 园区内逐树种近景检查。用法：node scripts/park/check-park-trees.mjs [输出目录] [query] [树种,树种...]
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "docs/park-3d/33";
const query = process.argv[3] ?? "quality=high";
const species = (process.argv[4] ?? "oak,pine,blossom,acacia,shrub").split(",");
mkdirSync(out, { recursive: true });

const server = await createServer({ server: { host: "127.0.0.1", port: 5225, hmr: false } });
await server.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1100, height: 710 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.location().url + " " + m.text());
});

try {
  await p.goto(server.resolvedUrls.local[0] + `prototype/park-3d.html?${query}`);
  await p.waitForFunction(() => window.__park?.world?.treeLod, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  for (const name of species) {
    const ok = await p.evaluate((species) => {
      const w = window.__park.world;
      const t = w.treeLod.sample(species);
      if (!t) return false;
      w.controls.minDistance = 4;
      const k = species === "shrub" ? 0.45 : 1;
      w.camera.position.set(t.x + 15 * k, t.y + 6 * k, t.z + 19 * k);
      w.controls.target.set(t.x, t.y + 4.5 * k, t.z);
      w.controls.update();
      return true;
    }, name);
    if (!ok) {
      console.log(name, "无实例");
      continue;
    }
    await p.waitForTimeout(900);
    const counts = await p.evaluate(() => window.__park.world.treeLod.counts());
    await p.screenshot({ path: `${out}/${name}.jpg`, quality: 90 });
    console.log(name, "lod", counts.join("/"));
  }
  console.log("errors", errors);
} finally {
  await b.close();
  await server.close();
}
