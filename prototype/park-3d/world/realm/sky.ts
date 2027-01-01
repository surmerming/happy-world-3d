import { azureBay } from "./bay";
import { spectacle } from "./spectacle";
import { calendar } from "./calendar";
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
  seeded,
} from "./kit";
import { whale } from "./districts";
import { quality } from "../../core/quality";
import { setupClouds } from "../scene/environment";

export function sky(scene: T.Scene, root: T.Group) {
  const decorate = calendar(scene);
  const bay = azureBay(root);
  const far = new T.Group();
  scene.add(far);
  const clouds = setupClouds(scene),
    random = seeded(459);
  const islands = new Model(),
    night = new Model(),
    ribbons = new Model();
  const sea = new T.Mesh(
    new T.CircleGeometry(1800, 96),
    new T.MeshStandardMaterial({ color: 0x479dc3, roughness: 0.34 }),
  );
  sea.position.y = -12;
  sea.rotation.x = -PI / 2;
  far.add(sea);
  for (let i = 0; i < 52; i++) {
    const a = i * 2.4,
      d = 460 + random() * 230,
      h = 50 + random() * 116,
      x = cos(a) * d,
      z = sin(a) * d;
    islands.drum(
      i % 2 ? 0x79a8ae : 0x8bb9bf,
      x,
      h * 0.5 - 14,
      z,
      14,
      120,
      h,
      7,
    );
    islands.drum(0xe6f8ff, x, h - 13, z, 1, 42, h * 0.42, 7);
    if (i % 4 === 0) {
      islands.oval(0x85b66b, x * 0.57, -14, z * 0.57, 46, 15, 36, 1);
      for (let j = -4; j < 5; j++)
        islands.drum(
          0x387c68,
          x * 0.57 + j * 5,
          6,
          z * 0.57,
          0,
          6,
          12 + random() * 20,
          6,
        );
    }
  }
  for (const [x, z] of [
    [253, 42],
    [-205, 130],
    [118, 215],
    [-266, -78],
  ]) {
    islands.oval(0x8c492f, x, -12, z, 10, 3, 4, 1);
    islands.drum(gold, x, -2, z, 0.19, 0.33, 21);
    islands.add(
      new T.ConeGeometry(6, 15, 3).scale(1, 0.97, 0.13),
      ivory,
      x,
      -1,
      z,
    );
  }
  islands.finish(far, "Outer islands");
  for (let i = 0; i < 420; i++) {
    const a = random() * PI * 2,
      h = 40 + random() * 295;
    night.oval(ivory, 460 * cos(a), h, 460 * sin(a), random() * 0.92 + 0.24);
  }
  night.oval(0xffefbb, -206, 159, -297, 23, 23, 23, 2);
  const stars = night.finish(scene, "Stars", true);
  for (let j = 0; j < 24; j++) {
    const p = Array.from({ length: 14 }, (_, i) => [
      -185 + i * 11,
      91 + j * 0.69 + sin(i * 0.67 + j * 0.023) * 11,
      -188 + 16 * cos(i * 0.57),
    ]);
    ribbons.line(
      new T.Color(mint).lerp(new T.Color(0x7868ff), j / 24).getHex(),
      0.52,
      ...p,
    );
  }
  const aurora = ribbons.finish(scene, "Aurora", true);
  Object.assign(aurora.material, {
    transparent: true,
    opacity: 0.33,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const w = new Model();
  whale(w, 0x52bff5);
  const skyWhale = w.finish(scene, "Sky whale");
  skyWhale.material.dispose();
  skyWhale.material = new T.MeshStandardMaterial({
    vertexColors: true,
    emissive: 0x136cca,
    emissiveIntensity: 0.97,
    transparent: true,
    opacity: 0.89,
    roughness: 0.24,
  });
  // Phase the tail behind the body and let the flippers roll independently.
  const swim = { value: 0 };
  skyWhale.material.onBeforeCompile = (shader) => {
    shader.uniforms.swim = swim;
    shader.vertexShader =
      "uniform float swim;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      transformed.y+=smoothstep(6.,19.,-position.x)*2.45*sin(swim*2.35+position.x*.21);
      transformed.y+=smoothstep(4.,8.,abs(position.z))*.9*cos(swim*1.8);
    `,
      );
  };
  const flight = new T.CatmullRomCurve3(
    [
      [2, 53, -84],
      [-65, 96, -47],
      [-144, 92, 89],
      [-29, 120, 125],
      [134, 86, 81],
      [156, 104, -56],
      [62, 121, -125],
      [2, 53, -84],
    ].map((p) => new T.Vector3().fromArray(p)),
  );
  const show = spectacle(scene, flight);
  // The broad terrace bow and the smaller arc over the glacial spray
  // share one transparent batch. Fade the ends into mist.
  const arcs = new T.BufferGeometry();
  const positions: number[] = [],
    coords: number[] = [];
  for (const [x, y, z, r] of [
    [-10, 16, -69, 15],
    [-57, 1.3, -62, 6.4],
  ]) {
    for (const [u, v] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [1, 1],
      [-1, 1],
      [-1, 0],
    ]) {
      positions.push(x + r * u, y + r * v, z);
      coords.push(u, v);
    }
  }
  arcs.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  arcs.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
  const rainbow = new T.Mesh(
    arcs,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      uniforms: { light: { value: 0 } },
      vertexShader: `varying vec2 q;
    void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 q; uniform float light;
    void main(){
      float band=(length(q)-.72)/.27;
      float envelope=smoothstep(0.,.33,q.y)*smoothstep(0.,.26,band)*(1.-smoothstep(.75,1.,band));
      vec3 hue=.64+.36*cos(6.28318*(vec3(0.,-.333,-.667)+.79*(1.-band)));
      gl_FragColor=vec4(hue,light*envelope);
    }`,
    }),
  );
  rainbow.name = "Mist rainbow";
  rainbow.raycast = () => {};
  rainbow.renderOrder = 2;
  scene.add(rainbow);
  const pearl = root.getObjectByName("ENV__tidePearl")!,
    base = pearl.position.y;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const confetti = new Model();
  for (let i = 0; i < 25; i++) {
    const x = (i % 2 ? 1 : -1) * 10,
      z = 30 + i * 3.4;
    confetti.oval(i % 3 ? rose : gold, x, 5, z, 0.61, 1, 0.61, 1);
    confetti.line(gold, 0.07, [x, 4, z], [x, 5.4, z], [x, 6.4, z]);
  }
  const festival = confetti.finish(scene, "Lantern festival", true);
  const count = quality === "low" ? 620 : 1800;
  function points(size: number, capacity = count) {
    const geo = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
    geo.setAttribute("position", pos);
    const object = new T.Points(
      geo,
      new T.PointsMaterial({ size, depthWrite: false, transparent: true }),
    );
    object.frustumCulled = false;
    scene.add(object);
    return { object, pos };
  }
  const flakes = points(0.048, quality === "low" ? 72 : quality === "medium" ? 144 : 216);
  flakes.object.name = "Polar flurries";
  flakes.object.material.opacity = 0.76;
  flakes.object.frustumCulled = true;
  flakes.object.geometry.boundingSphere = new T.Sphere(new T.Vector3(-73, 5, -106), 16);
  const weather = points(1.3),
    fire = points(3.1);
  const sparks = new T.BufferAttribute(new Float32Array(count * 4), 4);
  const palette = [gold, rose, mint, 0xbfaaff, 0xffefc7].map(
    (c) => new T.Color(c),
  );
  for (let i = 0; i < count; i++) {
    const tint = palette[i % 5];
    sparks.setXYZW(i, tint.r, tint.g, tint.b, 0);
  }
  sparks.setUsage(T.DynamicDrawUsage);
  fire.object.geometry.setAttribute("color", sparks);
  // Keep the glow inside the point sprite and preserve its colour in mist.
  fire.object.material.fog = false;
  fire.object.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float radius = length(gl_PointCoord - vec2(.5)) * 2.;
      diffuseColor.a *= .72 * (1. - smoothstep(.08, .49, radius))
                      + .28 * (1. - smoothstep(.18, 1., radius));`,
    );
  };
  Object.assign(fire.object.material, {
    vertexColors: true,
    blending: T.AdditiveBlending,
    toneMapped: false,
  });
  fire.object.name = "Dream lake fireworks";
  weather.object.name = "Seasonal particles";
  const seeds = Float32Array.from({ length: count * 3 }, random);
  const fog = scene.fog as T.FogExp2;
  let start = -200,
    clock = 0,
    next = 5;
  let stillWhale = false;
  const state = {
    whale: skyWhale,
    immersive: false,
    weather: 0,
    season: 1,
    festival: 1,
    launch() {
      stillWhale = reduced.matches;
      start = clock;
      next = clock + 65 + random() * 35;
    },
    update(time: number, phase: number) {
      const t = (clock = reduced.matches ? 0 : time),
        mode = scene.userData.lightMode,
        isNight = mode === "night";
      bay(t, isNight, reduced.matches);
      if (t > next || (phase >= 0 && phase < 1 && t - start > 42))
        state.launch();
      far.visible = clouds.visible = state.immersive;
      clouds.rotation.y = t * 0.009;
      fog.density =
        state.weather === 3
          ? 0.004
          : state.weather === 1
            ? 0.0019
            : mode === "dawn"
              ? 0.00165
              : state.immersive
                ? 0.00115
                : 0.00012;
      if (state.immersive && mode === "day") scene.background = daySky;
      else if (scene.background === daySky) scene.background = cream;
      stars.visible = aurora.visible = isNight;
      aurora.position.y = sin(t * 0.55) * 3;
      decorate(state.festival, t);
      festival.visible = scene.userData.month === 1;
      const cycle = t % 50;
      const sunlight = reduced.matches
        ? 0.68
        : Math.max(
            T.MathUtils.smoothstep(cycle, 0, 2) *
              (1 - T.MathUtils.smoothstep(cycle, 14, 17)),
            T.MathUtils.smoothstep(phase, 0, 2) *
              (1 - T.MathUtils.smoothstep(phase, 10, 12)),
          );
      rainbow.visible = state.weather !== 1 && !isNight && sunlight > 0;
      rainbow.material.uniforms.light.value =
        sunlight * (mode === "day" ? 0.55 : 0.36);
      pearl.position.y =
        base +
        sin(t * 1.25) * 0.68 +
        (phase > 0 ? 2.2 * sin((phase * PI) / 12) : 0);
      swim.value = t;
      const u = reduced.matches && stillWhale ? 0.32 : (t - start) / 48;
      show(t, u, isNight, reduced.matches);
      skyWhale.visible = u >= 0 && u < 1 && (!reduced.matches || stillWhale);
      if (skyWhale.visible) {
        flight.getPointAt(u, skyWhale.position);
        const d = flight.getTangentAt(u);
        skyWhale.rotation.set(
          0.12 * sin(t),
          Math.atan2(-d.z, d.x),
          Math.asin(d.y),
          "YXZ",
        );
        skyWhale.scale.setScalar(1.95 * Math.min(1, u * 18, (1 - u) * 18));
      }
      const rain = state.weather === 1,
        snow = state.weather === 2 || (!state.weather && state.season === 3);
      // The station gets light flurries in clear weather. Leave winter and
      // explicit precipitation to the park-wide particle system.
      flakes.object.visible = !state.weather && !snow;
      if (flakes.object.visible) {
        for (let i = 0; i < flakes.pos.count; i++) {
          const a = seeds[3*i], b = seeds[3*i+1], c = seeds[3*i+2];
          flakes.pos.setXYZ(i, -80 + 14*a + sin(t*.7 + c*31)*.58,
            10 - (b*10 + t*(.58 + a*.53)) % 10, -118 + c*23);
        }
        flakes.pos.needsUpdate = true;
      }
      weather.object.visible =
        state.weather !== 3 && (rain || snow || state.season !== 1);
      if (weather.object.visible) {
        weather.object.material.color.setHex(
          rain
            ? 0x9adcfb
            : snow
              ? 0xffffff
              : state.season === 2
                ? 0xef8725
                : 0xffc3d9,
        );
        weather.object.material.opacity = rain ? 0.52 : 0.88;
        const n = rain || snow ? count : Math.floor(count * 0.24);
        weather.object.geometry.setDrawRange(0, n);
        for (let i = 0; i < n; i++) {
          const a = seeds[i * 3],
            b = seeds[i * 3 + 1],
            c = seeds[i * 3 + 2];
          weather.pos.setXYZ(
            i,
            (a - 0.5) * 390 + sin(t + a * 17) * (rain ? 1 : 6),
            ((b * 105 + t * (rain ? 27 : 3)) % 105) * -1 + 105,
            (c - 0.5) * 278,
          );
        }
        weather.pos.needsUpdate = true;
      }
      fire.object.visible =
        isNight &&
        !reduced.matches &&
        (phase > 7 || t % 35 < 9 || (state.festival > 0 && t % 35 > 26));
      if (fire.object.visible) {
        for (let i = 0; i < count; i++) {
          const a = seeds[i * 3] * 6.28,
            h = seeds[i * 3 + 1] * 2 - 1,
            k = i % 5,
            f = (t * 0.5 + k * 0.22) % 1,
            r = (1 - (1 - f) ** 3) * (12 + seeds[i * 3 + 2] * 11),
            s = r * Math.sqrt(1 - h * h);
          sparks.setW(i, T.MathUtils.smoothstep(f, 0, .07) *
            (1 - T.MathUtils.smoothstep(f, .42, 1)) * .88);
          fire.pos.setXYZ(
            i,
            (k - 2) * 24 + s * cos(a),
            58 + 14 * (k % 2) + r * h - 22 * f * f,
            -38 + s * sin(a),
          );
        }
        sparks.needsUpdate = true;
        fire.pos.needsUpdate = true;
      }
    },
  };
  const daySky = new T.Color(0xc5ebfa),
    cream = new T.Color(0xfff8ea);
  return state;
}
