import * as T from "three";
import { ParkScene } from "../prototype/park-3d/world/scene";
import { placeTrainCars } from "../prototype/park-3d/world/train/cars";
import config from "../prototype/park-3d/assets/facilities.json";
const base = "/prototype/park-3d/assets/";
config.assets.exterior = "garden.glb";
let seed = 925;
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const p = new ParkScene(document.querySelector("#stage"), config, base, {
  onTrainState() {},
});
const { renderer: r, scene: s, camera: c } = p;
cancelAnimationFrame(p.raf);
await p.load();
const tr = p.train,
  V = T.Vector3;
const w = +(new URLSearchParams(location.search).get("w") || 1280);
r.setPixelRatio(1);
r.setSize(w, (w * 9) / 16);
c.aspect = 16 / 9;
c.updateProjectionMatrix();
r.shadowMap.autoUpdate = true;
r.shadowMap.needsUpdate = true;
import { WalkWorld } from "../prototype/park-3d/interiors/walk/actors";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
const draco = new DRACOLoader().setDecoderPath(base + "draco/");
const loader = new GLTFLoader().setDRACOLoader(draco);
const worlds = { park: { scene: s } };
const sun = s.children.find((x) => x.castShadow && x.isDirectionalLight);
sun.position.set(155, 157, 88);
sun.color.set(0xffdfaa);
sun.intensity = 2.8;
function sky(scene, hi, lo) {
  const b = document.createElement("canvas");
  b.width = 8;
  b.height = 512;
  const ctx = b.getContext("2d"),
    g = ctx.createLinearGradient(0, 0, 0, 340);
  g.addColorStop(0, hi);
  g.addColorStop(1, lo);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 8, 512);
  scene.background = new T.CanvasTexture(b);
  scene.background.colorSpace = T.SRGBColorSpace;
  scene.fog = null;
}
sky(s, "#9dd8f3", "#ffecd4");
for (const [key, name] of Object.entries({
  forest: "forest",
  ice: "polar_world",
  sea: "ocean_wonder",
})) {
  const scene = new T.Scene(),
    { scene: root } = await loader.loadAsync(
      base + "interiors/" + name + ".glb",
    );
  const world = new WalkWorld();
  scene.add(root);
  world.setup(
    { forest: "forest", ice: "polar", sea: "ocean" }[key],
    scene,
    root,
  );
  worlds[key] = { scene, world, root };
  const sea = key === "sea",
    wood = key === "forest";
  sky(
    scene,
    sea ? "#2597af" : "#80cbee",
    sea ? "#035887" : wood ? "#ffdeb0" : "#ddf5ff",
  );
  scene.add(
    new T.HemisphereLight(
      sea ? 0xacfaff : 0xfffaff,
      sea ? 0x286acc : 0x9793aa,
      sea ? 1.8 : 1.34,
    ),
  );
  const light = new T.DirectionalLight(
    sea ? 0x96edff : 0xffe3b1,
    wood ? 3 : 2.1,
  );
  light.position.set(12, 19, wood ? -9 : 10);
  light.castShadow = !sea;
  Object.assign(light.shadow.camera, {
    left: -24,
    right: 24,
    top: 24,
    bottom: -24,
    near: 0.1,
    far: 80,
  });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias = 0.024;
  light.shadow.mapSize.set(2048, 2048);
  scene.add(light);
  root.traverse((o) => {
    if (o.isMesh && !o.material.transparent)
      o.receiveShadow = o.castShadow = true;
  });
}

const route = new T.CatmullRomCurve3(
  JSON.parse(s.getObjectByName("POI__jungle_coaster").userData.route).map(
    (x) => new V(...x),
  ),
  true,
);
route.arcLengthDivisions = 2000;
const path = (pts) =>
  new T.CatmullRomCurve3(
    pts.map((a) => new V(...a)),
    false,
    "catmullrom",
    0.45,
  );
const shots = [];
function shot(start, key, fov, eye, aim, rig) {
  shots.push({ start, key, fov, eye: path(eye), aim: path(aim), rig });
}
import { timeline, duration } from "./shots";
import { venue } from "./venues";
timeline(shot);
for (const key of new Set(shots.map((sh) => sh.key)))
  if (!worlds[key]) {
    worlds[key] = await venue(key, config.interiors[key], r, loader, base);
  }
draco.dispose();
import {
  buildLodTrees,
  planTrees,
} from "../prototype/park-3d/world/props/tree-lod";
const trees = [];
for (let i = 0; i < 85; i++) {
  const a = i * 2.4,
    d = 14 + Math.random() * 10;
  if (Math.sin(a) < 0 || Math.abs(Math.cos(a) * d) > 7)
    trees.push([
      i % 4 === 0 ? 1 : 0,
      Math.cos(a) * d,
      0,
      Math.sin(a) * d - 5,
      1 + Math.random() * 1.4,
      a,
    ]);
}
for (let side of [-1, 1])
  for (let i = 0; i < 12; i++)
    trees.push([
      3,
      side * (3.5 + Math.random()),
      0,
      16 - i * 0.75,
      0.65 + Math.random() * 0.45,
      i,
    ]);
if (p.treeLibrary)
  buildLodTrees(worlds.forest.scene, planTrees(trees), p.treeLibrary).update(
    new T.PerspectiveCamera(),
  );
for (
  let i = 0;
  i < 300 &&
  (!worlds.bird_paradise.ready() ||
    worlds.ice.world.wildlife.models.length < 13 ||
    !worlds.sea.world.wildlife.models.length);
  i++
)
  await new Promise((ok) => setTimeout(ok, 30));
if (
  !worlds.bird_paradise.ready() ||
  worlds.ice.world.wildlife.models.length !== 13 ||
  !worlds.sea.world.wildlife.models.length
)
  throw Error("Wildlife not ready");
import { lens } from "./lens";
import { mountAvenue } from "./avenue";
const updateDoors = mountAvenue(s);
const expose = lens(r, w);
let prev,
  lastT = -1;
const empty = new Map();
const action = new Map([["sparkle", Infinity]]);
window.draw = (t, capture = true, simulate = false) => {
  const sh = shots.findLast((x) => x.start <= t),
    end = shots[shots.indexOf(sh) + 1]?.start ?? duration;
  const a = (t - sh.start) / (end - sh.start),
    u = a * 0.63 + 0.37 * a * a * (3 - 2 * a);
  const { scene, world, root } = worlds[sh.key];
  const eye = sh.eye.getPoint(u),
    aim = sh.aim.getPoint(u);
  const trainU =
    t < 13
      ? 0.78 + t * 0.008
      : t < 81
        ? 0.958 + (t - 13) * 0.005
        : 0.005 + (t - 81) * 0.004;
  placeTrainCars(tr.curve, tr.length, trainU, tr.engine, tr.carriages);
  if (sh.rig === "rail") {
    eye.add(tr.engine.position);
    aim.add(tr.engine.position);
  }
  if (sh.rig === "pov") {
    const q = 0.173 + 0.236 * u;
    route.getPointAt(q, eye);
    eye.y += 1.9;
    route.getPointAt(q + 0.014, aim);
    aim.y += 1.5;
  }
  worlds[sh.key].tick?.(sh.rig + t - sh.start, eye, aim);
  if (world) {
    world.themeWorld?.seek?.(t);
    if (sh.key === "forest" && prev !== sh)
      world.triggerAction("forest", "sparkle", new V(-1, 2, 3));
    world.update(1 / 30, t, sh.key === "forest" ? action : empty);
    if (sh.key === "sea")
      root.traverse((o) => {
        if (o.name.startsWith("ACTOR__manta")) o.visible = sh.rig !== "shark";
      });
    if (sh.rig === "shark") {
      const pos = root
        .getObjectByName("ACTOR__whale_shark")
        .getWorldPosition(new V());
      aim.copy(pos);
      eye.x += pos.x;
      aim.x += 0.7;
    }
  }
  c.near = scene === s ? 0.25 : 0.04;
  c.far = 1400;
  c.position.copy(eye);
  c.lookAt(aim);
  c.fov = sh.fov;
  c.updateProjectionMatrix();
  if (sh !== prev) {
    r.shadowMap.needsUpdate = true;
    if (scene === s) p.treeLod?.update(c);
  }
  if (scene === s) {
    updateDoors(c);
    p.updateRides(t, 1 / 30);
    s.getObjectByName("RIDE__roundabout").rotation.y = t * 0.37;
    s.traverse((o) => {
      if (o.name === "RIDE__car") o.visible = sh.rig !== "pov";
    });
    if (p.streamTime) p.streamTime.value = t;
    p.water?.update(t, 1 / 30);
  }
  if (simulate) {
    prev = sh;
    lastT = -1;
    return;
  }
  expose(
    scene,
    c,
    t,
    eye.distanceTo(aim),
    prev !== sh || Math.abs(lastT - t) > 0.04,
    ["bird_paradise", "river_rafting", "coaster"].includes(sh.key) ||
      sh.rig === "shops",
  );
  prev = sh;
  lastT = t;
  if (capture) return r.domElement.toDataURL("image/jpeg", 0.96).split(",")[1];
};

if (!new URLSearchParams(location.search).has("export")) {
  const audio = new Audio("./mix90.wav");
  audio.preload = "auto";
  let frame = -1,
    started = false;
  window.draw(0, false);
  const play = () => {
    const next = Math.min(
      duration * 30 - 1,
      Math.floor(audio.currentTime * 30),
    );
    while (frame < next) {
      frame++;
      if (frame > 0) window.draw(frame / 30, false, frame < next);
    }
    if (frame < duration * 30 - 1) requestAnimationFrame(play);
  };
  const start = async () => {
    if (started) return;
    try {
      await audio.play();
      started = true;
      play();
    } catch {
      window.draw(0.95, false, true);
      window.draw(0.95, false);
    }
  };
  document.addEventListener("pointerdown", start);
  document.addEventListener("keydown", start);
  start();
}
