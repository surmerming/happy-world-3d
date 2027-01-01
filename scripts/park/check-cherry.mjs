import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/76/" + round;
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
  for (const quality of round === "before"
    ? ["high"]
    : ["high", "medium", "low"]) {
    const p = await browser.newPage({ viewport: { width: 960, height: 600 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=" + quality);
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    await p.addStyleTag({
      content:
        "#loading,.label-layer,.topbar,.exp-dock,.zoom-ctl,#legend{display:none!important}",
    });
    for (const view of [
      "lake",
      "fish",
      "bank",
      "bridge",
      "night",
      "still",
      "later",
    ]) {
      await p.emulateMedia({
        reducedMotion: ["still", "later"].includes(view)
          ? "reduce"
          : "no-preference",
      });
      const result = await p.evaluate(async (view) => {
        const w = __park.world;
        w.clock.getDelta = () => 0;
        w.time = view === "later" ? 16 : 8;
        w.setSunset(false, view === "night", false);
        const [x, z, dx, h, dz] =
          view === "lake"
            ? [-118, 112, 2, 52, 18]
            : view === "fish"
              ? [-121, 114, 0, 24, 4]
              : view === "bridge"
                ? [-122, 112, 3, 10, 23]
                : [-123, 105, 2, 23, 9];
        w.controls.target.set(x, 0, z);
        w.camera.position.set(x + dx, h, z + dz);
        w.controls.update();
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const lake = w.scene.getObjectByName("Cherry lake");
        return {
          koi: lake?.material.uniforms.koi.value.map((f) => f.toArray()),
          eye: w.camera.position.toArray(),
          time: lake?.material.uniforms.time.value,
          night: lake?.material.uniforms.night?.value,
        };
      }, view);
      report.push({ quality, view, ...result });
      if (round !== "before") {
        assert.equal(
          result.koi.length,
          { high: 7, medium: 5, low: 3 }[quality],
        );
        if (view === "later") assert.deepEqual(result.koi, report.at(-2).koi);
        if (view === "still")
          assert.notDeepEqual(result.koi, report.at(-2).koi);
        for (const [x, z, u, v] of result.koi) {
          assert.ok(Math.abs(Math.hypot(u, v) - 1) < 1e-6);
          assert.ok(Math.abs(x + 121) <= 6.81 && Math.abs(z - 113.9) <= 2.46);
        }
        assert.equal(result.time, ["still", "later"].includes(view) ? 0 : 8);
        assert.equal(result.night, +(view === "night"));
      }
      if (view !== "later")
        await p.screenshot({
          path: dir + "/" + quality + "-" + view + ".jpg",
          quality: 91,
        });
      assert.deepEqual(errors, []);
    }
    const spacing = await p.evaluate(async () => {
      const { swimKoi } =
        await import("/prototype/park-3d/world/garden/cherry-lake.ts");
      const fish = __park.world.scene
        .getObjectByName("Cherry lake")
        .material.uniforms.koi.value.map((f) => f.clone());
      let min = Infinity;
      for (let i = 0; i < 720; i++) {
        swimKoi(fish, (i * Math.PI * 2) / (720 * 0.16));
        fish.forEach((f, j) => {
          for (let k = 0; k < j; k++)
            min = Math.min(min, Math.hypot(f.x - fish[k].x, f.y - fish[k].y));
        });
      }
      return min;
    });
    assert.ok(spacing > 1.6);
    report.at(-1).minSpacing = spacing;
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2) + "\n");
  console.log(round, report.length);
} finally {
  await browser.close();
  await server.close();
}
