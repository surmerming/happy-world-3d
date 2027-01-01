import * as T from "three";
import { ShowController } from "../prototype/park-3d/interiors/show";
import { RideController } from "../prototype/park-3d/interiors/ride";
import { WalkWorld } from "../prototype/park-3d/interiors/walk/actors";
import { setupInteriorEnvironment } from "../prototype/park-3d/interiors/environment";

const active = new Map([["show", Infinity]]);
export async function venue(id, cfg, renderer, loader, baseUrl) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(50, 16 / 9, 0.1, 900);
  const { scene: root } = await loader.loadAsync(baseUrl + cfg.glb);
  scene.add(root);
  setupInteriorEnvironment(scene, renderer, root, cfg);
  root.updateMatrixWorld(true);
  const ctx = {
    cfg,
    scene,
    camera,
    renderer,
    glb: root,
    baseUrl,
    root: document.createElement("div"),
    content: document.createElement("div"),
    exit() {},
  };
  let tick,
    ready = () => true;
  if (cfg.show) {
    const show = new ShowController();
    show.mount(ctx);
    tick = (time) => {
      show.t = time;
      show.waterTime = time - 1 / 30;
      show.update(1 / 30, time);
    };
  } else if (cfg.ride) {
    const ride = new RideController();
    ride.mount(ctx);
    ride.phase = "riding";
    ride.viewMode = "orbit";

    tick = (time, eye, aim) => {
      ride.passengers.update(time, true);
      ride.sky.update(1 / 30, time);
      if (ride.rotor) {
        ride.updateSpin(0, time);
        ride.rotor.rotation.y = time * cfg.ride.spinSpeed;
        for (const cup of ride.cups) cup.rotation.y = time * cfg.ride.cupSpin;
      }
      if (ride.tower) {
        ride.tower.reset();
        ride.tower.update(time, true);
        aim.y += ride.tower.height * 0.93;
      }
      if (ride.curve) {
        const raft = !!ride.water;
        ride.riverTime.value = time;
        ride.splash?.update(1 / 30);
        ride.carSpeed = ride.speedTarget = raft ? 10 : 14;
        ride.carU = ((time * ride.carSpeed) / ride.length) % 1;
        ride.updateTrack(1 / 30, time);
        const pos = ride.cars[0].position;
        eye.add(pos);
        aim.add(pos);
      }
    };
  } else {
    const world = new WalkWorld();
    world.setupWater(root);
    world.setup(cfg.walk.theme, scene, root);
    if (cfg.walk.theme === "aviary") {
      world.setupRealBirds(scene, root);
      ready = () =>
        world.realBirds.group.getObjectByName("bird-sun-conure-1") &&
        world.realBirds.group.getObjectByName("bird-hornbill-0");
    }
    tick = (time, eye, aim) => {
      world.themeWorld?.seek?.(time);
      world.update(1 / 30, time, active);
      if (world.realBirds && time >= 4.5) {
        const bird = world.realBirds.group.getObjectByName("bird-sun-conure-1");
        eye.add(bird.position);
        aim.add(bird.position);
      }
    };
  }
  scene.fog = null;
  return { scene, root, tick, ready };
}
