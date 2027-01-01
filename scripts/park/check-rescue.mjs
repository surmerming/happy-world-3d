import { writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({
  server: { host: "127.0.0.1", port: 5353, hmr: false },
  logLevel: "error",
});
await server.listen();
const b = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await b.newPage({ viewport: { width: 1200, height: 760 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.log(m.text().slice(0, 200));
    }
  });
  await p.goto(server.resolvedUrls.local[0] + "?quality=low");
  await p.waitForFunction(() => window.__park?.world.train, null, {
    timeout: 90000,
  });
  const images = await p.evaluate(() => {
    const { scene, train, renderer, camera } = __park.world;
    const view = camera.clone();
    const shots = {};
    function capture(name, obj, eye, target) {
      const point = (xyz) =>
        obj.localToWorld(view.position.clone().fromArray(xyz));
      view.position.copy(point(eye));
      view.lookAt(point(target));
      view.fov = 45;
      view.updateProjectionMatrix();
      renderer.render(scene, view);
      shots[name] = renderer.domElement
        .toDataURL("image/jpeg", 0.93)
        .split(",")[1];
    }
    const car = scene.getObjectByName("RIDE__car");
    const gates = scene.getObjectsByProperty("name", "Sky patrol gate");
    if (
      gates.length !== 3 ||
      !car.getObjectByName("Rescue pup") ||
      !train.engine.getObjectByName("Rescue pup") ||
      train.carriages.some((c) => !c.getObjectByName("Patrol carriage trim"))
    )
      throw Error("Missing rescue models");
    capture("engine", train.engine, [5, 4, 8], [0, 2, 1]);
    capture("coaster", car, [4, 3, 6], [0, 1.4, 0]);
    gates.forEach((g, i) => capture("gate" + i, g, [0, 2, -13], [0, 2, 0]));
    return shots;
  });
  for (const [name, data] of Object.entries(images))
    writeFileSync(
      "/private/tmp/rescue-" + name + ".jpg",
      Buffer.from(data, "base64"),
    );
  await p.evaluate(() => __park.selectFacility("jungle_coaster"));
  await p.click("#extraRide");
  assert.equal(await p.getAttribute("body", "data-exp"), "coaster");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
  await server.close();
}
