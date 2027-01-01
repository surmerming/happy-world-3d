import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
const round = process.argv[2] ?? "retest";
const dir = "docs/park-3d/v2/" + (process.env.PARK_STAGE ?? "84/" + round);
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
      "coast",
      "sand",
      "ship",
      "beach",
      "pool",
      "mouth",
      "sea",
      "night",
      "still",
      "later",
    ]) {
      await p.emulateMedia({
        reducedMotion: ["still", "later"].includes(view)
          ? "reduce"
          : "no-preference",
      });
      if (view === "ship") {
        const clearance = await p.evaluate(() => {
          const get = (name) => __park.world.scene.getObjectByName(name);
          const ship = get("Bay schooner"),
            g = ship.geometry;
          g.computeBoundingBox();
          const box = g.boundingBox.clone().applyMatrix4(ship.matrixWorld);
          return [
            "Estuary 2",
            "Bay landing",
            "West beach",
            "West breakwater",
          ].map((name) => {
            const mesh = get(name);
            mesh.geometry.computeBoundingBox();
            const other = mesh.geometry.boundingBox
              .clone()
              .applyMatrix4(mesh.matrixWorld);
            return [
              name,
              Math.max(other.min.x - box.max.x, other.min.z - box.max.z),
            ];
          });
        });
        assert.ok(clearance.every(([, gap]) => gap > 2));
        console.log(quality, clearance);
      }
      if (view === "sand") {
        const feet = await p.evaluate(async () => {
          const ray = new __park.world.raycaster.constructor();
          const sand = __park.world.scene.getObjectByName("West beach");
          const heights = [];
          for (const [x, z] of sand.userData.parasols)
            for (const side of [-1, 1])
              for (const offset of [-0.63, 0.63]) {
                ray.ray.origin.set(x - 0.56 + offset, 0, z + side * 0.81);
                ray.ray.direction.set(0, -1, 0);
                heights.push(ray.intersectObject(sand)[0]?.point.y);
              }
          return heights;
        });
        assert.equal(feet.length, 24);
        assert.ok(feet.every((y) => Math.abs(y + 6.82) < 0.001));
        console.log(quality, feet.length, Math.min(...feet), Math.max(...feet));
      }
      const result = await p.evaluate(async (view) => {
        const w = __park.world;
        w.clock.getDelta = () => 0;
        w.time = view === "later" ? 16 : 8;
        w.setSunset(false, view === "night", false);
        w.sky.immersive = ["sea", "mouth"].includes(view);
        const [x, z, dx, h, dz] =
          view === "ship"
            ? [-229, -16, -24, 6, 9]
            : view === "sand"
              ? [-208, -43, -17, 6, 14]
              : view === "beach"
                ? [-210, -34, -22, 13, 7]
                : view === "mouth"
                  ? [-207, 45, -31, 32, 10]
                  : view === "pool"
                    ? [-196, -34, -12, 16, 10]
                    : view === "coast"
                      ? [-183, -32, -65, 122, 50]
                      : [-204, -45, -46, 39, 24];
        w.controls.target.set(
          x,
          view === "mouth"
            ? -8
            : ["beach", "sand", "ship"].includes(view)
              ? -6
              : 0,
          z,
        );
        w.camera.position.set(x + dx, h, z + dz);
        w.controls.update();
        for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
        const bay = w.scene.getObjectByName("Azure bay");
        const pool = w.scene.getObjectByName("Beacon pool"),
          spray = w.scene.getObjectByName("Beacon spray");
        return {
          ship: w.scene.getObjectByName("Bay schooner").matrixWorld.toArray(),
          pool: pool?.material.uniforms.time.value,
          spray: spray?.visible,
          count: spray?.count,
          eye: w.camera.position.toArray(),
          time: bay?.material.uniforms.time.value,
          night: bay?.material.uniforms.night.value,
          vertices: bay?.geometry.attributes.position.count,
        };
      }, view);
      report.push({ quality, view, ...result });

      if (view === "later") assert.deepEqual(result.ship, report.at(-2).ship);
      if (view === "still")
        assert.notDeepEqual(result.ship, report.at(-2).ship);
      assert.equal(result.vertices, quality === "low" ? 480 : 955);

      assert.equal(result.pool, result.time);
      assert.equal(result.spray, !["still", "later"].includes(view));
      assert.equal(result.count, { high: 48, medium: 24, low: 12 }[quality]);
      assert.equal(result.time, ["still", "later"].includes(view) ? 0 : 8);
      assert.equal(result.night, +(view === "night"));
      if (view !== "later")
        await p.screenshot({
          path: dir + "/" + quality + "-" + view + ".jpg",
          quality: 91,
        });
      assert.deepEqual(errors, []);
    }
    await p.close();
  }
  writeFileSync(dir + "/checks.json", JSON.stringify(report, null, 2) + "\n");
  console.log(round, report.length);
} finally {
  await browser.close();
  await server.close();
}
