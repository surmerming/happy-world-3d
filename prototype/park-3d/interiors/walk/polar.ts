import { globeRadius, globeHeight, globeScale } from "./ocean";
import * as THREE from "three";

// 步道停靠点与展品位置分开，绕两座水池外侧走。
export const polarRoute = [
  { id: "beluga", x: 8, z: 6 },
  { id: "seal", x: 16, z: -1 },
  { id: "igloo", x: 11, z: -7 },
  { id: "bear", x: 0, z: -7 },
  { id: "ice_cave", x: -14, z: -7 },
  { id: "penguin", x: -14, z: 5 },
];

interface Shot {
  node?: string;
  center?: [number, number, number];
  height: number;
  offset: [number, number, number];
  width: number;
}

const shots: Record<string, Shot> = {
  toucan: {
    node: "bird-toucan-0",
    height: 0,
    offset: [0.88, 0.46, 0.84],
    width: 1.17,
  },
  lorikeet: {
    node: "bird-lorikeet-0",
    height: 0,
    offset: [0.54, 0.32, 0.55],
    width: 0.84,
  },
  conure: {
    node: "bird-sun-conure-0",
    height: 0,
    offset: [0.53, 0.33, 0.53],
    width: 0.81,
  },
  rabbit: {
    node: "ANIMAL__rabbit_1",
    height: 0.48,
    offset: [1.02, 1.04, -1.16],
    width: 1.58,
  },
  pony: {
    node: "ANIMAL__pony_0",
    height: 1.03,
    offset: [-2.3, 0.36, -1.52],
    width: 3.25,
  },
  sheep: {
    node: "ANIMAL__sheep_0",
    height: 0.68,
    offset: [1.46, 0.29, -1.22],
    width: 2.35,
  },
  alpaca: {
    node: "ANIMAL__alpaca_0",
    height: 1.14,
    offset: [2.41, 0.24, -1.53],
    width: 2.9,
  },
  goat: {
    node: "ANIMAL__goat_0",
    height: 1,
    offset: [1.62, 0.28, -1.87],
    width: 2.55,
  },
  butterfly: {
    node: "BUTTERFLY__0",
    height: 0,
    offset: [0.32, 0.78, 0.61],
    width: 1.22,
  },
  "ocean/earth": {
    center: [0, globeHeight, 0.5],
    height: 0,
    offset: [2.2, -2.6, 11],
    width: globeRadius * 2,
  },
  "ocean/coral": {
    center: [-13.2, 1.26, 5.6],
    height: 0,
    offset: [0.45, 0.61, 3.95],
    width: 4.8,
  },
  "ocean/manta": {
    node: "ACTOR__manta_0",
    height: 0,
    offset: [0.72, 2.2, -2.55],
    width: 4.8,
  },
  "ocean/shark": {
    node: "ACTOR__shark_0",
    height: 0.12,
    offset: [-2.17, 0.8, -0.7],
    width: 3.6,
  },
  "ocean/jelly": {
    node: "ACTOR__jelly_0",
    height: -0.06,
    offset: [1.22, -0.27, -1.4],
    width: 1.55,
  },
  fish: { node: "SCHOOL__0", height: 0, offset: [5.2, 0.65, -1.8], width: 7.2 },
  swan: {
    node: "bird-black-swan-0",
    height: 0.57,
    offset: [-0.7, 0.51, 1.6],
    width: 1.88,
  },
  pelican: {
    node: "bird-great-white-pelican-0",
    height: 0.5,
    offset: [0.56, 0.33, 1.61],
    width: 1.46,
  },
  hornbill: {
    node: "bird-hornbill-0",
    height: 0.34,
    offset: [-0.42, 0.14, 1.03],
    width: 1,
  },
  whale_shark: {
    node: "ACTOR__whale_shark",
    height: 0,
    offset: [-5.9, 2.85, -1.7],
    width: 9.4,
  },
  igloo: {
    center: [14.8, 1.1, -10.2],
    height: 0,
    offset: [-3, 2.4, 6.1],
    width: 6.4,
  },
  ice_cave: {
    center: [-15.5, 1.55, -10.6],
    height: 0,
    offset: [1, 1.5, 7.6],
    width: 8.5,
  },
  beluga: {
    node: "ACTOR__beluga_0",
    height: 0.22,
    offset: [-2.6, 1.6, -0.85],
    width: 4.2,
  },
  penguin: {
    node: "ANIMAL__penguin_3",
    height: 0.59,
    offset: [1.52, 0.38, -1.03],
    width: 1.65,
  },
  bear: {
    node: "ANIMAL__bear_0",
    height: 1,
    offset: [3.1, 0.45, 1.5],
    width: 3.8,
  },
  seal: {
    node: "ANIMAL__seal_1",
    height: 0.32,
    offset: [-1.65, 0.95, 1.28],
    width: 2.45,
  },
};

export class PolarView {
  private readonly target = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly rotation = new THREE.Euler(0, 0, 0, "YXZ");
  private framed = false;
  private shot?: Shot;
  private actor?: THREE.Object3D;

  constructor(
    private readonly glb: THREE.Object3D,
    private readonly host?: HTMLElement,
  ) {}

  targetFor(id: string) {
    const name = shots[id]?.node;
    return name ? this.glb.getObjectByName(name) : undefined;
  }
  get available() {
    return !!this.actor;
  }

  private occluders: THREE.Object3D[] = [];

  private depth?: THREE.Object3D;
  release(): void {
    if (this.depth) this.depth.visible = false;
    for (const node of this.occluders) node.visible = true;
    this.occluders.length = 0;
  }

  focus(id: string): void {
    this.release();
    if (id === "fish") {
      this.glb.traverse((node) => {
        if (node.visible && /^(ENV__restaurant_|STAFF__|LAMP__|MEAL__|SCHOOL__[1-9]|ACTOR__(manta|turtle|shark|jelly))/.test(node.name)) {
          this.occluders.push(node);
          node.visible = false;
        }
      });
    }
    // Keep the selected underwater scene isolated from the hall and other tanks.
    if (id === "ocean/coral" || id === "ocean/jelly" || id === "ocean/shark" || id === "ocean/manta") {
      this.depth = this.glb.getObjectByName(id === "ocean/coral" ? "ReefDepth" : "OceanDepth");
      if (this.depth) this.depth.visible = true;
      const subject = shots[id].node;
      this.glb.traverse((node) => {
        if (
          node.visible &&
          node.name !== subject &&
          ((node.name === "ShallowReef" && id !== "ocean/coral") ||
            /^(ENV__|ReefFans|ReefLight|WATER__|SCHOOL__|ACTOR__\w+_\d+$)/.test(node.name)) &&
          (!subject || !node.name.startsWith(subject + "_"))
        ) {
          this.occluders.push(node);
          node.visible = false;
        }
      });
    }
    this.shot = shots[id];
    this.actor = this.shot?.node ? this.glb.getObjectByName(this.shot.node) : undefined;
    this.framed = false;
  }

  apply(camera: THREE.PerspectiveCamera, yaw: number, pitch: number): void {
    const { shot, actor } = this;
    if (!shot) return;
    const card = this.host?.querySelector<HTMLElement>(".walk-card");
    const w = this.host?.clientWidth || 1,
      h = this.host?.clientHeight || 1;
    const side = !!card && w > h && h <= 500;
    const usableW = side ? w - card!.offsetWidth - 24 : w;
    const usableH = card && !side ? card.offsetTop : h;
    const top = side ? 56 : Math.min(60, h * 0.075);
    const lift = side ? 0 : Math.max(0, (h - usableH - top) / 2);
    const view = camera.view;
    const left = (w - usableW) / 2;
    if (card && (!view?.enabled || view.width !== w || view.height !== h || view.offsetX !== left || view.offsetY !== lift))
      camera.setViewOffset(w, h, left, lift, w, h);
    // 拖动后保留接管时的机位和朝向，直到收卡。
    if (!this.framed || (!yaw && !pitch)) {
      if (actor) actor.getWorldPosition(this.target);
      else if (shot.center) this.target.fromArray(shot.center);
      else return;
      this.framed = true;
      this.target.y += shot.height;
      this.offset.fromArray(shot.offset);
      if (
        actor &&
        (shot === shots.beluga ||
          shot === shots.whale_shark ||
          shot === shots["ocean/manta"] ||
          shot === shots["ocean/shark"] ||
          [
            shots.penguin,
            shots.fish,
            shots.rabbit,
            shots.goat,
            shots.pony,
            shots.sheep,
            shots.alpaca,
            shots.toucan,
            shots.lorikeet,
            shots.conure,
          ].includes(shot))
      )
        this.offset.applyAxisAngle(this.up, actor.rotation.y);
      const halfFov = THREE.MathUtils.degToRad(camera.fov / 2);
      const distance = shot.width / (2 * camera.aspect * Math.tan(halfFov) * (usableW / w));
      if (shot === shots["ocean/earth"]) {
        // Fit the sphere's apparent silhouette between the HUD and the card.
        const span = Math.min(usableW, usableH - (side ? 2 * top : top));
        const angle = Math.atan((0.93 * Math.max(100, span) / h) * Math.tan(halfFov));
        this.offset.setLength(Math.min(19.6, globeRadius / Math.sin(angle)));
      } else {
        const scale = shot === shots["ocean/manta"] || shot === shots["ocean/shark"] || shot === shots["ocean/jelly"] ? globeScale : 1;
        this.offset.setLength(
          scale * Math.max(distance, this.offset.length() * (card ? Math.max(1, (0.73 * h) / Math.max(100, usableH - top)) : 1)),
        );
      }
      camera.position.copy(this.target).add(this.offset);
      camera.lookAt(this.target);
      // 主体中心略高于画面中线，给底部讲解留白。
      if (!card) camera.rotation.x -= Math.atan(0.16 * Math.tan(halfFov));
      this.rotation.copy(camera.rotation);
    }
    camera.position.copy(this.target).add(this.offset);
    camera.rotation.set(this.rotation.x + pitch, this.rotation.y + yaw, 0);
  }
}
