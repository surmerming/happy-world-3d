import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5199, hmr: false },
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 710 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e));
  await p.goto(
    server.resolvedUrls.local[0] + "prototype/park-3d/assets/facilities.json",
  );
  await p.evaluate(async () => {
    const { Belugas } =
      await import("/prototype/park-3d/interiors/walk/belugas.ts");
    const { GLTFLoader } =
      await import("/node_modules/three/examples/jsm/loaders/GLTFLoader.js");
    const T = await import("/node_modules/three/build/three.module.js");
    const { DRACOLoader } =
      await import("/node_modules/three/examples/jsm/loaders/DRACOLoader.js");
    const glb = (
      await new GLTFLoader()
        .setDRACOLoader(
          new DRACOLoader().setDecoderPath("/prototype/park-3d/assets/draco/"),
        )
        .loadAsync("/prototype/park-3d/assets/interiors/polar_world.glb")
    ).scene;
    const r = new T.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
    });
    r.setSize(1100, 710);
    document.body.replaceChildren(r.domElement);
    document.body.style.margin = "0";
    r.toneMapping = T.ACESFilmicToneMapping;
    const s = new T.Scene(),
      c = new T.PerspectiveCamera(55, 1100 / 710, 0.05, 150);
    s.add(glb);
    const { setupInteriorEnvironment } =
      await import("/prototype/park-3d/interiors/environment.ts");
    setupInteriorEnvironment(s, r, glb, {
      kind: "walk",
      walk: { theme: "polar" },
    });
    const { WalkWorld } =
      await import("/prototype/park-3d/interiors/walk/actors.ts");
    const world = new WalkWorld();
    world.setupWater(glb);
    const { PolarView } =
      await import("/prototype/park-3d/interiors/walk/polar.ts");
    const camera = new PolarView(glb);
    camera.focus("beluga");
    c.rotation.order = "YXZ";
    const original = glb.clone();
    original.traverse((n) => {
      if (n.isMesh) n.geometry = n.geometry.clone();
    });
    const w = new Belugas(glb);
    window.check = () => w.bodies.length === 2;
    window.collision = () => {
      const v = new T.Vector3();
      let ice = 100,
        bank = 0;
      for (let i = 0; i < 400; i++) {
        w.update(i / 10);
        glb.updateMatrixWorld(true);
        for (const m of w.bodies) {
          for (let j = 0; j < m.geometry.attributes.position.count; j += 39) {
            m.getVertexPosition(j, v);
            v.applyMatrix4(m.matrixWorld);
            bank = Math.max(
              bank,
              Math.hypot((v.x - 8) / 5.66, (v.z + 1) / 4.26),
            );
            if (v.y > 0.1 && v.y < 0.27)
              ice = Math.min(
                ice,
                Math.hypot((v.x - 11.8) / 1.9, (v.z + 3.4) / 1.4),
                Math.hypot((v.x - 5.4) / 1.3, (v.z - 1.6) / 0.95),
              );
          }
        }
      }
      return { ice, bank };
    };
    window.frame = (t) => {
      w.update(t);
      camera.apply(c, 0, 0);
      r.render(s, c);
    };
    window.trial = async (closed) => {
      const copy = original.clone();
      const w2 = new Belugas(copy);
      if (closed) w2.dispose();
      await new Promise((done) => setTimeout(done, 800));
      return [
        w2.bodies.length,
        copy.getObjectByName("ACTOR__beluga_0").geometry.drawRange.count > 0,
      ];
    };
  });
  await p.waitForFunction(() => window.check(), null, { timeout: 8000 });
  const metrics = await p.evaluate(() => window.collision());
  console.log(metrics);
  assert.ok(metrics.ice > 1 && metrics.bank < 1);
  for (const t of [2, 4, 7]) {
    await p.evaluate((t) => window.frame(t), t);
    await p.screenshot({ path: "docs/park-3d/whale-" + t + ".jpg" });
  }
  assert.deepEqual(await p.evaluate(() => window.trial(true)), [0, true]);
  await p.route("**/beluga-whale-web.glb", (r) => r.abort());
  assert.deepEqual(await p.evaluate(() => window.trial(false)), [0, true]);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server.close();
}
