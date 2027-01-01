// 树木资产图鉴截图。用法：node scripts/park/check-tree-gallery.mjs [输出目录] [query] [机位,机位...]
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "docs/park-3d/31";
const query = process.argv[3] ?? "set=oak,blossom,pine,acacia,shrub&variants=1&lod=0";
const cams = (process.argv[4] ?? "front,quarter").split(",");
mkdirSync(out, { recursive: true });

const server = await createServer({ server: { host: "127.0.0.1", port: 5224, hmr: false } });
await server.listen();
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 1400, height: 760 } });
const errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.location().url + " " + m.text());
});

try {
  await p.goto(server.resolvedUrls.local[0] + `prototype/tree-gallery.html?${query}`);
  await p.waitForFunction(() => window.__gallery?.ready, null, { timeout: 60000 });
  const info = await p.evaluate(() => window.__gallery.info);
  for (const i of info) console.log(`${i.name} v${i.v}  ${i.tris} 三角形  ${i.w} × ${i.h}`);
  console.log("合计", await p.evaluate(() => window.__gallery.total));
  const tag = new URLSearchParams(query).get("set")?.replace(/,/g, "-") ?? "set";
  for (const cam of cams) {
    await p.evaluate((c) => window.__galleryCam(c), cam);
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${out}/${tag}-${cam}.jpg`, quality: 90 });
  }
  console.log("errors", errors);
} finally {
  await b.close();
  await server.close();
}
