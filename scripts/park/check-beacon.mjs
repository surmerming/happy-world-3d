import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/108/" + round;
mkdirSync(dir, { recursive: true });
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
  logLevel: "error",
});
await server.listen();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const report = [];
try {
  for (const quality of ["high", "medium", "low"]) {
    const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=" + quality);
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content: "body *:not(:has(#gl)):not(#gl){visibility:hidden!important}",
    });
    const result = await p.evaluate(() => {
      const w = __park.world,
        L = w.lighthouse;
      w.setActive(false);
      const beam = L.site.children.find(
        (o) => o.isGroup && o.position.y === 32.7,
      );
      const light = beam.children[0].material;
      const curve = w.train.curve,
        n = curve.getLength();
      const samples = curve.getSpacedPoints(3200);
      let closest = 0;
      const dist = (q) => Math.hypot(q.x + 178, q.z + 48);
      samples.forEach((q, i) => {
        if (dist(q) < dist(samples[closest])) closest = i;
      });
      const data = [];
      for (const fps of [30, 60]) {
        let last = beam.rotation.y,
          prev = light.opacity,
          peak = 0,
          flash = 0,
          passing = 0,
          aimError = Infinity,
          strength = 0;
        for (let i = 0; i < fps * 18; i++) {
          const t = i / fps;
          const q = curve.getPointAt(
            (closest / 3200 + ((t - 9) * 8) / n + 1) % 1,
          );
          L.update(t, 1 / fps, q, true, false);
          if (dist(q) < 29) passing++;
          if (i === 9 * fps) {
            const gap = beam.rotation.y - Math.atan2(q.x + 192, q.z + 48);
            aimError = Math.abs(Math.atan2(Math.sin(gap), Math.cos(gap)));
            strength = light.opacity;
          }
          if (t > 2) {
            peak = Math.max(peak, Math.abs(beam.rotation.y - last) * fps);
            flash = Math.max(flash, Math.abs(light.opacity - prev));
          }
          last = beam.rotation.y;
          prev = light.opacity;
        }
        for (let i = 1; i <= 4 * fps; i++)
          L.update(18 + i / fps, 1 / fps, undefined, true, false);
        const start = beam.rotation.y;
        for (let i = 1; i <= 8 * fps; i++)
          L.update(22 + i / fps, 1 / fps, undefined, true, false);
        data.push({
          fps,
          peak,
          flash,
          passing,
          aimError,
          strength,
          turn: beam.rotation.y - start,
        });
      }
      const read = () => [beam.rotation.y, light.opacity];
      L.update(18, 0.05, samples[closest], true, true);
      const still = read();
      for (let i = 0; i < 60; i++)
        L.update(18 + i, 0.05, undefined, true, true);
      window.beaconShot = (night) => {
        w.setSunset(false, night, false);
        for (let i = 0; i < 90; i++)
          L.update(7, 1 / 30, undefined, night, false);
        w.sky.update(7, -1);
        const c = w.camera;
        c.position.set(-215, 43, -6);
        c.lookAt(-195, 27, -48);
        c.fov = 51;
        c.updateProjectionMatrix();
        w.renderer.render(w.scene, c);
        return read();
      };
      return { data, still, end: read() };
    });
    assert.deepEqual(result.still, result.end);
    for (const mode of ["day", "night"]) {
      result[mode] = await p.evaluate(
        (mode) => window.beaconShot(mode === "night"),
        mode,
      );
      await p.screenshot({
        path: dir + "/" + quality + "-" + mode + ".jpg",
        quality: 91,
      });
    }
    assert.deepEqual(errors, []);
    report.push({ quality, ...result });
    await p.close();
  }
  writeFileSync(dir + "/beacon.json", JSON.stringify(report, null, 2));
  console.log(report[0]);
  for (const r of report)
    for (const s of r.data) {
      assert.ok(s.passing > 0 && s.peak <= 2.41 && s.flash < 0.017);
      assert.ok(s.aimError < 0.14 && s.strength > 0.45);
      assert.ok(Math.abs(s.turn - Math.PI * 2) < 0.001);
    }
} finally {
  await browser.close();
  await server.close();
}
