// 树木 LOD 与画质分档实测。用法：node scripts/park/profile-trees.mjs [输出目录] "quality=high" "quality=high&trees=asset" ...
import { createServer } from "vite";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";

const dir = "docs/park-3d/" + (process.argv[2] || "30");
const configs = process.argv.slice(3);
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { host: "127.0.0.1", port: 5266, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const results = [];

try {
  for (const query of configs) {
    const p = await browser.newPage({ viewport: { width: 1100, height: 710 } });
    const cdp = await p.context().newCDPSession(p);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html?" + query);
    await p.waitForFunction(() => window.__park);
    const readyMs = Math.round(await p.evaluate(() => performance.now()));
    const bytes = await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((x) => /\.(glb|webp)$/.test(x.name.split("?")[0]))
        .reduce((a, b) => a + b.transferSize, 0),
    );
    const frames = () =>
      p.evaluate(async () => {
        const t = [];
        for (let i = 0; i < 17; i++) t.push(await new Promise(requestAnimationFrame));
        const sorted = t
          .slice(1)
          .map((v, i) => v - t[i])
          .sort((a, b) => a - b);
        const r = window.__park.world.renderer;
        return { medianMs: Math.round(sorted[7]), triangles: r.info.render.triangles, calls: r.info.render.calls };
      });
    const overview = await frames();
    const slug = query.replace(/[^a-z0-9]+/gi, "-");
    await p.screenshot({ path: `${dir}/${slug}-overview.jpg`, quality: 85 });
    await p.evaluate(() => {
      const w = window.__park.world;
      const t = w.probe;
      w.controls.minDistance = 6;
      w.camera.position.set(t.x + 20, t.y + 9, t.z + 26);
      w.controls.target.set(t.x, t.y + 5.5, t.z);
      w.controls.update();
    });
    await p.waitForTimeout(900);
    const near = await frames();
    const lod = await p.evaluate(() => (window.__park.world.treeLod ? window.__park.world.treeLod.counts() : null));
    const stats = await p.evaluate(() =>
      window.__park.world.treeLod
        ? { rows: window.__park.world.treeLod.stats(), levels: window.__park.world.treeLod.levelTriangles(), bytes: window.__park.world.treeLod.bytes }
        : null,
    );
    // 风动前置检查：Draco 量化后 TEXCOORD_1（flex, phase）是否仍然可用
    const uv2 = await p.evaluate(() => {
      const lod = window.__park.world.treeLod;
      if (!lod) return null;
      const r = { flex: [Infinity, -Infinity], phase: [Infinity, -Infinity], vertices: 0 };
      for (const mesh of lod.meshes) {
        const a = mesh.geometry.attributes.uv1;
        if (!a) continue;
        r.vertices += a.count;
        for (let i = 0; i < a.count; i++) {
          r.flex[0] = Math.min(r.flex[0], a.getX(i));
          r.flex[1] = Math.max(r.flex[1], a.getX(i));
          r.phase[0] = Math.min(r.phase[0], a.getY(i));
          r.phase[1] = Math.max(r.phase[1], a.getY(i));
        }
      }
      return r;
    });
    await cdp.send("HeapProfiler.collectGarbage");
    const heapMB = Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e4) / 100;
    await p.screenshot({ path: `${dir}/${slug}.jpg`, quality: 85 });
    results.push({ query, readyMs, bytes, overview, near, lod, stats, uv2, heapMB, errors });
    await p.close();
  }
} finally {
  await browser.close();
  await server.close();
}

console.table(
  results.map((r) => ({
    query: r.query,
    readyMs: r.readyMs,
    assetKB: Math.round(r.bytes / 1024),
    overviewTris: r.overview.triangles,
    overviewCalls: r.overview.calls,
    overviewMs: r.overview.medianMs,
    nearTris: r.near.triangles,
    nearCalls: r.near.calls,
    nearMs: r.near.medianMs,
    lod: r.lod ? r.lod.join("/") : "-",
    trees: r.stats ? r.stats.rows.map((x) => `${x.species} ${x.total}=${x.near}/${x.mid}/${x.far}`).join("  ") : "-",
    uv2: r.uv2 ? `flex ${r.uv2.flex.map((v) => v.toFixed(2)).join("~")} / phase ${r.uv2.phase.map((v) => v.toFixed(2)).join("~")}` : "-",
    heapMB: r.heapMB,
    errors: r.errors.length,
  })),
);
writeFileSync(dir + "/trees.json", JSON.stringify(results, null, 2));
