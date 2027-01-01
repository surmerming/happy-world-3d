import { nightWalk } from "./night-walk";
import { quality } from "../../core/quality";
import { RIDGE_RISE } from "../garden/elevation";
import * as T from "three";
import { pathHeight } from "./ridge";
import { Parts } from "./parts";

const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export function fadeTexture(glow: boolean) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, "white");
  gradient.addColorStop(glow ? 0.14 : 0.47, glow ? "#ffffff77" : "#ffffff99");
  gradient.addColorStop(1, "#ffffff00");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  if (!glow) {
    // Layer soft lobes inside a feathered envelope so the wisps have uneven edges.
    ctx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 13; i++) {
      const x = 24 + i * 6.5,
        y = 65 + 14 * Math.sin(i * 4.9),
        r = 21 + 14 * Math.sin(i * 2.7) ** 2;
      const cloud = ctx.createRadialGradient(x, y, 0, x, y, r);
      cloud.addColorStop(0, "#ffffffc0");
      cloud.addColorStop(1, "#ffffff00");
      ctx.fillStyle = cloud;
      ctx.fillRect(0, 0, 128, 128);
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new T.CanvasTexture(canvas);
}

export function mountainAir(
  scene: T.Scene,
  track: T.Vector3[],
  props: number[][],
  deckRail: T.Group,
) {
  const haze = fadeTexture(false),
    halo = fadeTexture(true);
  const mist = new T.Group(),
    lights = new T.Group();
  scene.add(mist, lights);
  const vapor = new T.SpriteMaterial({
    map: haze,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const wisps = Array.from({ length: quality === "low" ? 20 : quality === "medium" ? 34 : 54 }, (_, i) => {
    const s = new T.Sprite(vapor);
    const x = -95 + ((i * 53) % 191),
      y = 13 + RIDGE_RISE*.6 + 6 * Math.cos(i * 7.51),
      z = -125 + 12 * Math.sin(i * 3.3);
    s.scale.set(36 + 14 * Math.sin(i * 1.21), 11 + 5 * Math.cos(i), 1);
    mist.add(s);
    return { s, x, y, z };
  });
  // Keep the second cloud bank below the bridge deck and away from rider sight lines.
  const bank = new T.SpriteMaterial({map:haze,transparent:true,depthWrite:false,opacity:.27});
  const clouds=Array.from({length:quality==="high"?13:6},(_,i)=>{
    const cloud=new T.Sprite(bank);
    cloud.scale.set(42+9*Math.sin(i),9+2*Math.cos(i),1);
    mist.add(cloud);
    return cloud;
  });
  const lamps = new Parts(),
    pools = new Parts();
  const amber = 0xffcb66,
    ice = 0x8beaff;
  const points: T.Vector3[] = [];
  function bulb(a: T.Vector3, c = amber, r = 0.14) {
    lamps.add(new T.IcosahedronGeometry(r), c, a.x, a.y, a.z);
    points.push(a);
  }
  for (const [kind, x, y, z, angle] of props) {
    if (kind !== 0) continue;
    const a = v(
      x + 0.72 * Math.cos(angle),
      y + 4.4,
      z - 0.72 * Math.sin(angle),
    );
    points.push(a);
    pools.add(
      new T.CircleGeometry(3.6, 16).rotateX(-Math.PI / 2),
      amber,
      a.x,
      y + 0.21,
      a.z,
    );
  }
  // Carry the ridge colours through the landmarks visible from the descent.
  for (let i = 0; i < 112; i++) {
    const a = (i * Math.PI) / 56;
    bulb(
      v(38.4 * Math.cos(a), 2.44, -12 + 23.5 * Math.sin(a)),
      i % 2 ? ice : amber,
      0.21,
    );
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 76; i++) {
      const a = (i * Math.PI) / 38;
      const local = v(20 * Math.cos(a), 20 * Math.sin(a), s * 2.09);
      bulb(
        local.applyAxisAngle(v(0, 1, 0), 0.16).add(v(-146, 26, 95)),
        [0xff7991, amber, ice][Math.floor(i / 6) % 3],
        0.32,
      );
    }
    for (let z = 23; z < 106; z += 4) bulb(v(13 * s, 0.36, z), amber, 0.21);
    for (const x of [10, 23]) {
      const h = x === 10 ? 18 : 12;
      lamps.box(0xffda91, s * x, h - 2, 132.2, 1.85, 0.09, 2.42, Math.PI / 2);
      lamps.box(amber, s * x, h, 132.31, 6.32, 0.21, 0.16);
    }
  }
  for (const [x, r, y] of [
    [0, 7.4, 6],
    [-16.5, 4, 4],
    [16.5, 4, 4],
  ]) {
    for (let i = 0; i <= 20; i++) {
      const a = (i * Math.PI) / 20;
      bulb(v(x + r * Math.cos(a), y + r * Math.sin(a), 131.62), amber, 0.23);
    }
  }
  for (const a of track) bulb(a, amber, 0.15);
  // The guide lights above use world coordinates. The ridge fixtures below
  // share the raised station datum with the bridge and garden.
  const firstLamp=lamps.pieces.length, firstPool=pools.pieces.length, firstPoint=points.length;
  for (const s of [-1, 1]) {
    for (let x = -94; x <= 94; x += 2) {
      if (x > 55 && x < 81) continue;
      const bridge = Math.abs(x) <= 36,
        z = -128 + s * (bridge ? 2.32 : 1.94);
      if ((s === 1 && x >= 84 && x <= 88) || (s === -1 && Math.abs(x) > 92))
        continue;
      bulb(v(x, pathHeight(x) + 1.41, z), bridge ? ice : amber, 0.115);
      if (bridge && x < 36)
        lamps.rod(
          ice,
          v(x, pathHeight(x) - 0.17, z + s * 0.17),
          v(x + 2, pathHeight(x + 2) - 0.17, z + s * 0.17),
          0.055,
        );
      if (bridge && x % 4 === 0) bulb(v(x, 27 + 10 * (x / 36) ** 2, z), amber);
    }
    for (const side of [-1, 1]) {
      lamps.box(amber, s * 96, 26.93, -141 + side * 7.5, 20, 0.115, 0.12);
      lamps.box(amber, s * 96, 18.65, -141 + side * 8, 19, 0.11, 0.12);
    }
    for (let x = -9; x <= 9; x++) bulb(v(s * 96 + x, 26.85, -133.5), amber);
    for (const x of [-8, -4, 0, 4, 8]) {
      bulb(v(s * 96 + x, 25.58, -134.64), 0xffe8a2, 0.32);
      pools.add(
        new T.CircleGeometry(1.65, 16).rotateX(-Math.PI / 2),
        amber,
        s * 96 + x,
        19.09,
        -134.8,
      );
    }
    for (const z of [-133, -121]) {
      const x = 68 + s * (z === -133 ? 8 : 8.6);
      for (let i = 0; i < 12; i++)
        bulb(
          v(
            x + 2.76 * Math.cos((i * Math.PI) / 6),
            21.7,
            z + 2.76 * Math.sin((i * Math.PI) / 6),
          ),
          0xff9b93,
        );
    }
    for (const x of [-36, 36])
      bulb(v(x, 38.95, -128 + s * 2.32), 0xffeb9c, 0.32);
  }
  // Keep the bulbs and halos in the same local space as the removable railing.
  const railLamps = new Parts(), railPoints: T.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const angle = i * Math.PI / 24;
    const point = v(68 + 7.93 * Math.cos(angle), 22.29, -116 + 7.93 * Math.sin(angle));
    railLamps.add(new T.IcosahedronGeometry(.14), amber, point.x, point.y, point.z);
    railPoints.push(point);
  }
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    bulb(
      v(68 + 2.92 * Math.sin(a), 24.78, -132.8 + 2.92 * Math.cos(a)),
      amber,
      0.3,
    );
  }
  for (let i = 0; i < 24; i++) {
    const at = (j: number) =>
      v(
        68 + 8.12 * Math.cos((j * Math.PI) / 24),
        20.72,
        -116 + 8.12 * Math.sin((j * Math.PI) / 24),
      );
    lamps.rod(amber, at(i), at(i + 1), 0.08);
  }
  for(const geo of [...lamps.pieces.slice(firstLamp),...pools.pieces.slice(firstPool)])geo.translate(0,RIDGE_RISE,0);
  for(const point of points.slice(firstPoint)) point.y+=RIDGE_RISE;
  for (const x of [-96, 68, 96]) {
    const lamp = new T.PointLight(0xffb657, x === 68 ? 65 : 48, 18, 1.75);
    lamp.position.set(x, (x === 68 ? 26 : 24)+RIDGE_RISE, x === 68 ? -126 : -136);
    lights.add(lamp);
  }
  const glow = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const bulbs = lamps.mesh(glow);
  bulbs.castShadow = false;
  const washes = pools.mesh(
    new T.MeshBasicMaterial({
      map: halo,
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  washes.castShadow = false;
  const gleam = new T.Points(
    new T.BufferGeometry().setFromPoints(points),
    new T.PointsMaterial({
      map: halo,
      color: 0xffce81,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      size: 4.2,
      blending: T.AdditiveBlending,
    }),
  );
  // Prevent halos from filling the screen when the sled passes a guide light.
  gleam.material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <logdepthbuf_vertex>",
      "gl_PointSize = clamp(gl_PointSize, 2.0, 52.0);\n#include <logdepthbuf_vertex>",
    );
  };
  const railLights = new T.Group();
  const railBulbs = railLamps.mesh(glow);
  railBulbs.castShadow = false;
  railLights.add(railBulbs, new T.Points(new T.BufferGeometry().setFromPoints(railPoints), gleam.material));
  deckRail.add(railLights);
  lights.add(bulbs, washes, gleam);
  const animateNight=nightWalk(lights,halo);
  lights.visible = false;
  return (time: number) => {
    const night = scene.userData.lightMode === "night";
    animateNight(time,night);
    lights.visible = night || scene.userData.lightMode === "sunset";
    railLights.visible = lights.visible;
    vapor.color.setHex(night ? 0x99bcf2 : 0xffffff);
    bank.color.setHex(night ? 0x758bc7 : 0xd2edff);
    clouds.forEach((cloud,i)=>{
      const t=time*.055+i*1.74;
      cloud.position.set(-91+182*i/(clouds.length-1)+7*Math.sin(t),15+2*Math.cos(t),-137+3*Math.sin(i*2));
    });
    for (const { s, x, y, z } of wisps) {
      s.position.set(
        x + 11 * Math.sin(time * 0.085 + z),
        y + 1.4 * Math.sin(time * 0.16 + x),
        z + 3 * Math.sin(time * 0.12 + y),
      );
    }
  };
}
