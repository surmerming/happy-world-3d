import { bubbleMachine } from "./bubble-machine";
import { farm } from "./farm";
import { rabbits } from "./rabbits";
import { meadow } from "./meadow";
import { canyon } from "./canyon";
import { neighbours } from "./neighbours";
import { lanterns, seasonal } from "./finishes";
import * as T from "three";
import {
  Model,
  cos,
  sin,
  v,
  PI,
  gold,
  ivory,
  mint,
  rose,
  teal,
  ink,
  seeded,
} from "./kit";
import type { sky } from "./sky";

export function life(
  scene: T.Scene,
  root: T.Group,
  air: ReturnType<typeof sky>,
  ducks?: T.Vector4[],
) {
  const garden = meadow(root);
  const valley = canyon(root),
    animals = neighbours(root, ducks);
  const random = seeded(191),
    parade = new Model(),
    flame = new Model(),
    birds = new Model(),
    bubbles = bubbleMachine(scene),
    lights = new Model();
  const train = root.getObjectByName("RIDE__car")!;
  // The dragon breathes over the outside of the bend as the leading car passes.
  for (let i = 0; i < 36; i++) {
    const h = random() * 9;
    flame.oval(
      i % 2 ? 0xff742c : gold,
      h,
      random() * 2 - 0.1 * h,
      random() * 1.7 - 0.9,
      1.7,
      1 - h * 0.085,
      0.67,
    );
  }
  const fire = flame.finish(scene, "Dragon breath", true);
  const dragon = valley.jaw(0, 0);
  fire.position.copy(valley.jaw(5, 2, -1.5));
  const outward = valley.jaw(10, 5, -10).sub(fire.position).normalize();
  fire.quaternion.setFromUnitVectors(v(1, 0, 0), outward);
  for (let i = 0; i < 15; i++) {
    const x = random() * 25,
      y = random() * 8,
      z = random() * 18;
    birds.line(
      ivory,
      0.11,
      [x - 1, y + 0.6, z],
      [x - 0.5, y + 0.68, z],
      [x, y, z],
      [x + 0.6, y + 0.74, z],
      [x + 1, y + 0.6, z],
    );
  }
  const flock = birds.finish(scene, "Harbour gulls");
  parade.drum(mint, 0, 1, 0, 2.7, 2.5, 1.4);
  for (let i = 0; i < 20; i++) {
    const t = i * 0.314;
    parade.oval(
      i % 2 ? rose : gold,
      2.57 * cos(t),
      1.76,
      2.57 * sin(t),
      0.53,
      0.44,
      0.53,
      1,
    );
  }
  parade.oval(0xffad49, 0, 3, 0, 1.65, 1.6, 1.45, 2);
  for (const s of [-1, 1]) {
    parade.drum(0xff9329, s * 0.95, 4.4, 0, 0, 0.74, 1.54, 4);
    parade.oval(ink, s * 0.61, 3.08, 1.25, 0.15, 0.22, 0.12, 1);
    parade.oval(ivory, s * 0.29, 2.78, 1.32, 0.34, 0.26, 0.25, 1);
    parade.line(gold, 0.04, [s, 3, 0], [s * 1.6, 5, 0], [s * 2, 7, 0]);
    parade.oval(s > 0 ? mint : rose, s * 2, 7, 0, 0.76, 0.9, 0.76, 1);
  }
  const float = parade.finish(scene, "Lantern parade");
  const lightsPath: number[][] = JSON.parse(
    root.getObjectByName("POI__jungle_coaster")!.userData.route,
  );
  const bulbs = lanterns(scene, lightsPath),
    season = seasonal(root);
  lightsPath.forEach(([x, y, z], i) =>
    lights.oval(i % 4 ? gold : rose, x, y - 0.23, z, 0.27),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 72; i++) {
      lights.oval(
        i % 2 ? gold : ivory,
        s * 13,
        5.4 + 0.64 * sin(i * 0.48),
        29 + i,
        0.15,
      );
      if (i % 13 === 0)
        lights.drum(0xfdb465, s * 13, 2.7, 29 + i, 0.05, 0.06, 5.4, 5);
    }
  const glow = lights.finish(scene, "Night route", true);
  const chase = { value: train.position };
  const motion = { value: 0 };
  glow.material.onBeforeCompile = (shader) => {
    shader.uniforms.carCentre = chase;
    shader.uniforms.motion = motion;
    shader.vertexShader =
      "uniform vec3 carCentre;uniform float motion; varying float pulse;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npulse=motion*(1.-smoothstep(2.,19.,distance(position,carCentre)));transformed+=normal*.21*pulse;",
      );
    shader.fragmentShader =
      "varying float pulse;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb*.72,vec3(.4,1.,1.),pulse);",
      );
  };
  const pair = rabbits(scene);
  const mill = farm(root);
  const shoal = new Model();
  for (let i = 0; i < 17; i++) {
    const x = random() * 7,
      z = random() * 3;
    shoal.oval(i % 2 ? gold : ivory, x, 0, z, 0.38, 0.15, 0.18, 1);
    shoal.drum(rose, x - 0.38, 0, z, 0.14, 0.04, 0.27, 4);
  }
  const fish = shoal.finish(scene, "Koi");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  return (time: number) => {
    const t = reduced.matches ? 0 : time;
    motion.value = reduced.matches ? 0 : 1;
    valley.update(t);
    animals(t);
    if (reduced.matches) ducks?.forEach((d) => d.set(0, 0, 0, 0));
    garden(t);
    glow.visible = scene.userData.lightMode === "night";
    bulbs.visible = glow.visible || scene.userData.lightMode === "sunset";
    season.value = air.season;
    const phase = t % 96;
    float.visible = phase > 30 && phase < 70;
    float.position.set(0, 0.18, 98 - (phase - 30) * 1.8);
    float.rotation.y = PI + 0.16 * sin(t);
    scene.userData.parade = float.visible;
    scene.userData.rain = air.weather === 1;
    const breath = reduced.matches
      ? 0
      : 1 - T.MathUtils.smoothstep(train.position.distanceTo(dragon), 4, 18);
    fire.visible = breath > 0;
    fire.scale.set((1 + 0.1 * sin(t * 13)) * breath, breath, breath);
    flock.position.set(
      -240 + ((t * 5) % 500),
      61 + sin(t * 0.56) * 6,
      -89 + 19 * cos(t * 0.24),
    );
    bubbles(t);
    fish.position.set(17 * cos(t * 0.26), -0.28, -12 + 12 * sin(t * 0.26));
    fish.rotation.y = -t * 0.26 - PI / 2;
    pair(t, reduced.matches);
    mill(t, scene.userData.lightMode === "night");
  };
}
