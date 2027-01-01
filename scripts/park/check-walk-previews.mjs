import { residentData } from "../../prototype/park-3d/interiors/walk/resident-data.ts";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright-core";
const output = process.env.WALK_SHOTS ?? "/private/tmp";
const server = await createServer({
  server: { host: "127.0.0.1", hmr: false },
});
await server.listen();
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: process.env.WALK_PHONE ? {width:390,height:844} : { width: 960, height: 600 }, reducedMotion:process.env.WALK_PHONE?"reduce":"no-preference" });
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  page.on("pageerror", console.error);
  await page.goto(
    server.resolvedUrls.local[0] +
      (process.argv.includes("--classic")
        ? "?quality=low&v=1"
        : "?quality=" + (process.env.PARK_QUALITY ?? "high")),
  );
  await page.waitForFunction(() => window.__park);
  for (const [id, landmarks] of Object.entries({
    savanna: ["SavannaGate", "SavannaBoardwalk", "SavannaHills", "SavannaBoundary", "WATER__watering_hole"],
    petting_zoo: ["ENV__farm_barn", "ENV__farm_silo", "ENV__farm_ground", "ENV__farm_fences", "WATER__pond"],
    fossil_dig: ["ground", "canopy", "dino", "skull", "tail", "tools", "find", "deco"].map(name => "ENV__fossil_" + name),
    wetlands: ["ENV__aviary_dome", "ENV__bird_ground", "WATER__pond"],
    forest: ["ENV__forest_treehouse", "ENV__forest_slide", "ENV__forest_arch"],
    cheer_playland: [
      "ENV__playland_tower",
      "ENV__playland_pit",
      "ENV__playland_arch",
    ],
  })) {
    if (process.argv.includes("--fossil") && id !== "fossil_dig") continue;
    await page.evaluate((id) => __park.selectFacility(id), id);
    await page.waitForFunction(() => !__park.world.tween);
    if (id === "wetlands")
      await page.waitForFunction(() =>
        __park.world.scene.getObjectByName("bird-black-swan-0"),
      );
    const theme = id === "petting_zoo" ? "farm" : id;
    const animals = residentData(zh => zh).filter(r => r.theme === theme).map(r => "resident-" + r.id);
    if (theme === "farm" || theme === "savanna")
      await page.waitForFunction(({id, animals}) => {
        const map = __park.world.scene.getObjectByName("POI__" + id);
        return animals.every(name => map.getObjectByName(name)?.children.length);
      }, {id, animals});
    const suffix = process.argv.includes("--classic") ? "-classic" : "";
    await page.screenshot({ path: output + "/" + id + suffix + "-map.png" });
    if(id==="fossil_dig" && process.argv.includes("--camp")){
      const clearance=await page.evaluate(()=>{
        const w=__park.world, nests=w.scene.getObjectByName("Excavation nests");
        const roads=JSON.parse(w.scene.getObjectByName("ENV__roads").userData.paths).flat().filter(([x,y])=>x>95&&x<160&&y< -60);
        const rails=w.train.curve.getSpacedPoints(3200).filter(p=>p.z>55);
        let road=Infinity,rail=Infinity,entry=Infinity;
        const a=nests.geometry.attributes.position,p=nests.position.clone();
        for(let i=0;i<a.count;i++){
          p.fromBufferAttribute(a,i).applyMatrix4(nests.matrixWorld);
          entry=Math.min(entry,Math.abs(p.x-126));
          for(const [x,y] of roads) road=Math.min(road,(p.x-x)**2+(p.z+y)**2);
          for(const q of rails) rail=Math.min(rail,(p.x-q.x)**2+(p.z-q.z)**2);
        }
        return {road:Math.sqrt(road),rail:Math.sqrt(rail),entry};
      });
      console.log("nests",clearance);
      assert.ok(clearance.entry>4&&clearance.road>2.5&&clearance.rail>4);
    }
    await page.click("#enterInterior");
    await page.waitForFunction(() =>
      __park
        .getInterior()
        ?.controller?.ctx?.root.classList.contains("rendered"),
    );
    if (theme === "farm" || theme === "savanna")
      await page.waitForFunction(names => names.every(name =>
        __park.getInterior().scene.getObjectByName(name)?.children.length
      ), animals);
    assert.ok(
      await page.evaluate(
        ({ id, landmarks }) => {
          const map = __park.world.scene.getObjectByName("POI__" + id);
          const walk = __park.getInterior().controller.ctx.glb;
          if (id === "wetlands" || id === "forest") {
            const trees = __park.getInterior().trees;
            const plans = walk.children.filter((o) => o.userData.treePlan);
            const count = plans.reduce(
              (n, o) => n + JSON.parse(o.userData.treePlan).length,
              0,
            );
            if (count !== (id === "forest" ? 11 : 8)) return false;
            if (
              !plans.every(
                (o) =>
                  !o.visible && map.getObjectByName(o.name)?.visible === false,
              )
            )
              return false;
            // Share the atlas pixels and shader, never renderer disposal listeners.
            const leaf = __park.world.treeLibrary.leaf;
            const leaves = trees.meshes.filter(m => m.material.map?.source === leaf.map.source);
            if (!leaves.some(m => m.count)) throw Error("Missing active leaf atlas");
            for (const {material} of leaves) {
              if (material === leaf || material.map === leaf.map ||
                  material.onBeforeCompile !== leaf.onBeforeCompile ||
                  material.customProgramCacheKey() !== leaf.customProgramCacheKey())
                throw Error("Leaf renderer isolation or shading mismatch");
            }
          }
          if (id === "wetlands") {
            // Test the actual planted geometry against the ellipsoid in ribs_dome.
            const matrix = walk.matrix.clone();
            const point = walk.position.clone();
            for (const mesh of __park.getInterior().trees.meshes) {
              const pos = mesh.geometry.attributes.position;
              for (let i = 0; i < mesh.count; i++) {
                mesh.getMatrixAt(i, matrix);
                if (point.setFromMatrixPosition(matrix).length() > 23.2)
                  continue;
                for (let j = 0; j < pos.count; j++) {
                  point.fromBufferAttribute(pos, j).applyMatrix4(matrix);
                  if (
                    Math.hypot(point.x / 23.2, point.y / 13.6, point.z / 23.2) >
                    1
                  )
                    throw new Error("Tree outside aviary: " + point.toArray());
                }
              }
            }
          }
          function vertices(root, name) {
            const parts = [];
            root.getObjectByName(name).traverse((o) => {
              if (o.isMesh) parts.push(o.geometry.attributes.position.array);
            });
            return parts;
          }
          return (
            map.userData.poiId === id &&
            landmarks.every((name) => {
              const a = vertices(map, name),
                b = vertices(walk, name);
              return (
                a.length > 0 &&
                a.length === b.length &&
                a.every(
                  (arr, i) =>
                    arr.length === b[i].length &&
                    arr.every((v, j) => v === b[i][j]),
                )
              );
            })
          );
        },
        { id, landmarks },
      ),
      id,
    );
    await page.screenshot({ path: output + "/" + id + suffix + "-walk.png" });
    await page.evaluate(() => __park.getInterior().exit());
    console.log(id, "OK");
  }
} finally {
  await browser?.close();
  await server.close();
}
