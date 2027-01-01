import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const falls = process.argv.includes("--falls");
const rainforest = process.argv.includes("--rainforest");
const cherry = process.argv.includes("--cherry");
const bay = process.argv.includes("--bay");
const landing = process.argv.includes("--landing");
const gelato = process.argv.includes("--gelato");
const snowline = process.argv.includes("--snowline");
const glacier = process.argv.includes("--glacier");
const village = process.argv.includes("--village");
const canopy = process.argv.includes("--canopy");
const candy = process.argv.includes("--candy");
const rides = process.argv.includes("--rides");
const farm = rides || candy || process.argv.includes("--farm");
const dir = farm ? "docs/park-3d/v2/163/" + (process.env.FARM_PROFILE ?? "retest") : (village || canopy) ? "docs/park-3d/v2/135/" + (process.env.VILLAGE_PROFILE ?? "retest") : glacier ? "docs/park-3d/v2/125/" + (process.argv.includes("--final") ? "129" : "retest") : snowline ? "docs/park-3d/v2/120/" + (process.argv.includes("--final") ? "124" : "retest") : gelato ? "docs/park-3d/v2/108/" + (process.argv.includes("--final") ? "117" : "retest") : landing ? "docs/park-3d/v2/97/" + (process.argv.includes("--final") ? "106" : "retest") : bay
  ? "docs/park-3d/v2/84/" + (process.argv.includes("--final") ? "96" : "retest")
  : cherry
  ? "docs/park-3d/v2/76/" + (process.argv.includes("--final") ? "80" : "retest")
  : rainforest
  ? "docs/park-3d/v2/68/" + (process.argv.includes("--final") ? "72" : "retest")
  : falls
  ? "docs/park-3d/v2/57/" + (process.argv.includes("--final") ? "67" : "retest")
  : "docs/park-3d/v2/49/56";
mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { host: "127.0.0.1", port: 5342 } });
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const results = [];
try {
  for (const [width, height, quality] of [
    [1440, 900, "high"],
    [390, 844, "low"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width === 390,
      reducedMotion: (glacier || village || canopy || farm) && width === 390 ? "reduce" : "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(server.resolvedUrls.local[0] + "?lang=zh&quality=" + quality);
    await p.waitForFunction(
      () => window.__park && loading.classList.contains("done"),
    );
    const pressControl = selector => width === 390 ? p.tap(selector) : p.click(selector);
    if (gelato) {
      await p.emulateMedia({ reducedMotion: width === 390 ? "reduce" : "no-preference" });
      await pressControl("#quickWalk");
      await p.selectOption("#walkPlace", {index:8});
      await pressControl(".gelato-menu button:nth-child(2)");
    }
    const samples = await p.evaluate(async ({falls,rainforest,cherry,bay,landing,gelato,snowline,glacier,village,canopy,farm,candy,rides}) => {
      const w = __park.world,
        l = w.water.lake;
      if (rides) {
        if(!w.scene.getObjectByName("Crown gallery") || !w.scene.getObjectByName("Tea biscuits")) throw Error("Missing rides");
        w.controls.target.set(63,10,21);
        w.camera.position.set(59,17,-20);
      } else if (candy) {
        if(!w.scene.getObjectByName("Playland cushions") || !w.scene.getObjectByName("Candy bubbles").isInstancedMesh) throw Error("Missing playland");
        w.controls.target.set(109,2,34);
        w.camera.position.set(117,7,51);
      } else if (farm) {
        if(!w.scene.getObjectByName("Farm mill")) throw Error("Missing farm");
        w.controls.target.set(100,2,-19);
        w.camera.position.set(110,7,-4);
      } else if (canopy) {
        if (!w.scene.getObjectByName("Canopy squirrel")) throw Error("Missing squirrel");
        w.controls.target.set(166,15,3);
        w.camera.position.set(157,19,27);
      } else if (village) {
        if (!w.scene.getObjectByName("ENV__polarPenguins")) throw Error("Missing penguins");
        w.controls.target.set(-70,1,-106);
        w.camera.position.set(-80,5,-110);
      } else if (glacier) {
        if (!w.scene.getObjectByName("ENV__glacierCrystals")) throw Error("Missing ice");
        w.controls.target.set(-68,19,-58);
        w.camera.position.set(-81,19,-33);
      } else if (snowline) {
        w.controls.target.set(-85,3,-104);
        w.camera.position.set(-104,11,-110);
      } else if (gelato) {
        if (!w.scene.getObjectByName("Explorer cone").visible) throw Error("Missing cone");
      } else if (landing) {
        w.controls.target.set(-197,-4,44);
        w.camera.position.set(-210,7,57);
      } else if (bay) {
        w.controls.target.set(-204,0,-45);
        w.camera.position.set(-250,39,-21);
      } else if (cherry) {
        w.controls.target.set(-121, 0, 114);
        w.camera.position.set(-121, 24, 118);
      } else if (rainforest) {
        w.controls.target.set(-83, 0, 34);
        w.camera.position.set(-83, 25, 42);
      } else if (falls) {
        w.controls.target.set(-51, 0, -42);
        w.camera.position.set(-51, 135, -12);
      } else {
        w.controls.target.set(l.cx, 0, l.cz);
        w.camera.position.set(l.cx + 6, 49, l.cz + 69);
      }
      if (!gelato) w.controls.update();
      const output = [];
      for (const mode of ["sunset", "night", "rain"]) {
        w.setSunset(mode === "sunset", mode === "night");
        w.sky.weather = mode === "rain" ? 1 : 0;
        for (let i = 0; i < 20; i++) await new Promise(requestAnimationFrame);
        const times = [];
        let last = await new Promise(requestAnimationFrame);
        for (let i = 0; i < 90; i++) {
          const now = await new Promise(requestAnimationFrame);
          times.push(now - last);
          last = now;
        }
        times.sort((a, b) => a - b);
        output.push({
          mode,
          p50: +times[44].toFixed(1),
          p95: +times[85].toFixed(1),
          frames: times.length,
        });
      }
      return output;
    }, {falls,rainforest,cherry,bay,landing,gelato,snowline,glacier,village,canopy,farm,candy,rides});
    if (gelato) {
      await p.screenshot({path:dir+"/"+quality+"-rain.jpg",quality:91});
      await pressControl("#nearby");
      await p.waitForSelector("#interact");
      await pressControl("#endExp");
      await p.waitForSelector("#walkPlace");
      assert.equal(await p.locator("#walkPlace").evaluate(m=>m.selectedIndex),8);
      await p.waitForSelector(".gelato-menu");
      await pressControl(".gelato-menu button:first-child");
      await pressControl("#endExp");
      assert.equal(await p.evaluate(()=>__park.world.scene.getObjectByName("Explorer cone").visible),false);
    }
    let ferry;
    if (landing) {
      const press = id => width === 390 ? p.tap("#" + id) : p.click("#" + id);
      const position = () => p.evaluate(() => {
        const ship=__park.world.scene.getObjectByName("Swan ferry");
        return [ship.position.x,ship.position.z,ship.visible];
      });
      await p.evaluate(() => {__park.world.sky.weather = 0; __park.world.setSunset(false,false);});
      await p.emulateMedia({ reducedMotion: width===390 ? "reduce" : "no-preference" });
      await press("explore");
      await press("boat");
      await p.waitForTimeout(500);
      await press("moor");
      const paused=await position();
      await p.waitForTimeout(350);
      assert.deepEqual(await position(),paused);
      await press("moor");
      await p.waitForTimeout(400);
      assert.notDeepEqual(await position(),paused);
      const ends=[];
      for(const route of ["blossom","stream"]) {
        await press(route);
        await p.evaluate(()=>{for(let i=0;i<600;i++)__park.world.expedition.update(.05)});
        await p.waitForFunction(()=>__park.world.scene.getObjectByName("Swan ferry").position.x < -198);
        ends.push(await position());
        await p.screenshot({path:dir+"/"+quality+"-"+route+".jpg",quality:91});
      }
      await press("endExp");
      assert.equal((await position())[2],false);
      ferry={paused,ends,exited:true};
    }
    assert.deepEqual(errors, []);
    results.push({
      width,
      height,
      quality,
      samples,
      ferry,
      chrome: browser.version(),
    });
    console.log(results.at(-1));
    await p.close();
  }
  writeFileSync(
    dir + (rides ? "/rides-performance.json" : candy ? "/candy-performance.json" : farm ? "/farm-performance.json" : canopy ? "/canopy-performance.json" : village ? "/village-performance.json" : glacier ? "/glacier-performance.json" : snowline ? "/snowline-performance.json" : gelato ? "/gelato-performance.json" : landing ? "/landing-performance.json" : bay ? "/bay-performance.json" : cherry ? "/cherry-performance.json" : rainforest ? "/rainforest-performance.json" : falls ? "/falls-performance.json" : "/lake-performance.json"),
    JSON.stringify(results, null, 2) + "\n",
  );
} finally {
  await browser.close();
  server.httpServer.close();
}
