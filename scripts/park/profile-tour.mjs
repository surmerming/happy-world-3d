import { createServer } from "vite";
import { chromium } from "playwright-core";
import { writeFileSync, mkdirSync } from "node:fs";
const dir = "docs/park-3d/" + (process.argv[3] || "20");
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { host: "127.0.0.1", port: 5265, hmr: false } });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
const p = await browser.newPage({ viewport: { width: 1100, height: 710 } });
const cdp = await p.context().newCDPSession(p);
const mode = process.argv[2] || "auto",
  errors = [];
p.on("pageerror", (e) => errors.push(String(e)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const memory = async () => {
  await cdp.send("HeapProfiler.collectGarbage");
  return Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e4) / 100;
};
const frames = () =>
  p.evaluate(async () => {
    const t = [];
    for (let i = 0; i < 17; i++) t.push(await new Promise(requestAnimationFrame));
    const sorted = t
      .slice(1)
      .map((v, i) => v - t[i])
      .sort((a, b) => a - b);
    const r = (__park.getInterior() || __park.world).renderer;
    return {
      medianMs: Math.round(sorted[7]),
      maxMs: Math.round(sorted[15]),
      dpr: r.getPixelRatio(),
      triangles: r.info.render.triangles,
    };
  });
const bytes = () =>
  p.evaluate(() =>
    performance
      .getEntriesByType("resource")
      .filter((x) => x.name.split("?")[0].endsWith(".glb"))
      .reduce((a, b) => a + b.transferSize, 0),
  );
try {
  await p.goto(server.resolvedUrls.local[0] + "prototype/park-3d.html?quality=" + mode);
  await p.waitForFunction(() => window.__park);
  const report = {
    mode,
    readyMs: Math.round(await p.evaluate(() => performance.now())),
    mapBytes: await bytes(),
    map: await frames(),
    heapMB: [await memory()],
    errors,
  };
  for (let i = 0; i < 4; i++) {
    await p.evaluate(async () => {
      await __park.openInterior(__park.config.facilities.find((f) => f.id === "polar_world"));
      __park.getInterior().controller.openCard("penguin");
    });
    await p.waitForFunction(() => __park.getInterior().controller.world.wildlife.models.length === 13);
    if (i === 0) {
      report.polar = await frames();
      report.withPolarBytes = await bytes();
      await p.screenshot({ path: dir + "/" + mode + ".jpg" });
    }
    await p.evaluate(() => __park.getInterior().exit());
    await p.waitForTimeout(450);
    report.heapMB.push(await memory());
  }
  report.totalBytes = await bytes();
  console.log(report);
  writeFileSync(dir + "/" + mode + ".json", JSON.stringify(report, null, 2));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
