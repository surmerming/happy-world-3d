import { residents } from "./residents";
import { tankHeight, tankScale } from "./ocean";
import * as THREE from "three";

// 步道停靠点与展品位置分开，绕两座水池外侧走。
export const polarRoute = [
  { id: "walrus", x: 8, z: 6 },
  { id: "seal", x: 16, z: -1 },
  { id: "igloo", x: 11, z: -7 },
  { id: "bear", x: 0, z: -7 },
  { id: "ice_cave", x: -14, z: -7 },
  { id: "penguin", x: -14, z: 5 },
  { id: "arctic-fox", x: -6, z: 6.4 },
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
    offset: [-2.3, 1.08, -2.04],
    width: 3.85,
  },
  duck: {
    node: "ANIMAL__duck_0",
    height: 0.32,
    offset: [1.2, 0.96, -1.14],
    width: 1.72,
  },
  sheep: {
    node: "ANIMAL__sheep_1",
    height: 0.68,
    offset: [1.46, 0.78, -1.22],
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
    offset: [-1.83, 0.99, -1.6],
    width: 2.96,
  },
  butterfly: {
    node: "BUTTERFLY__0",
    height: 0,
    offset: [0.32, 0.78, 0.61],
    width: 1.22,
  },
  "ocean/tank": {
    center: [0, tankHeight, 0.5],
    height: 0,
    offset: [2.2, -2.6, 11],
    width: 23,
  },
  "ocean/coral": {
    center: [-23.7, 3.27, 0],
    height: 0,
    offset: [2.8, 0.45, -0.32],
    width: 3.5,
  },
  manta: { node: "ACTOR__manta_0", height: 0, offset: [0.82, 2.65, -2.49], width: 4.35 },
  turtle: { node: "ACTOR__turtle_0", height: 0, offset: [-1.62, 0.89, -1.25], width: 2.25 },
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
  "ocean/giant": { node: "ACTOR__whale_shark", height: 0, offset: [7, -1.2, -2.6], width: 10 },
  "ocean/moon": { center: [24, 4.25, -6.6], height: 0, offset: [-5.6, -0.5, 0], width: 5.2 },
  "ocean/nettle": { center: [24, 4.25, 0], height: 0, offset: [-5.6, -0.5, 0], width: 5.2 },
  "ocean/egg": { center: [24, 4.25, 6.6], height: 0, offset: [-5.6, -0.5, 0], width: 5.2 },
  fish: { node: "SCHOOL__0", height: 0, offset: [5.2, 0.65, -1.8], width: 7.2 },
  swan: {
    node: "bird-black-swan-0",
    height: 0.57,
    offset: [-0.93, 0.58, -1.7],
    width: 2.18,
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
    offset: [-2.05, 1.18, 0.14],
    width: 2.45,
  },
};

for (const { theme, id, size } of residents) {
  const reef = theme === "ocean";
  shots[reef ? "ocean/" + id : id] = {
    node: "resident-" + id,
    height: 0,
    offset: id === "african-lion" ? [2.26, 1.36, -3.02] :
      id === "asian-elephant" ? [5, 2.35, 3.9] :
      id === "giraffe" ? [1.7, 0.84, 6.4] :
      reef ? [size * 0.45, size * 1.25, 0] : theme === "aquarium" ? [-size * 0.56, size * 0.9, size * 0.84] : [0, size * 0.4, size * 1.28],
    width: size * 1.45,
  };
}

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
    if (id === "ocean/coral" || id === "ocean/giant" || id === "ocean/shark" || id === "ocean/manta") {
      this.depth = this.glb.getObjectByName(id === "ocean/coral" ? "ReefDepth" : "OceanDepth");
      if (this.depth) this.depth.visible = true;
      const subject = shots[id].node;
      this.glb.traverse((node) => {
        if (
          node.visible &&
          node.name !== subject &&
          ((node.name === "ShallowReef" && id !== "ocean/coral") ||
            /^(ENV__|ReefFans|ReefLight|WATER__|SCHOOL__|ACTOR__whale_shark$|ACTOR__\w+_\d+$)/.test(node.name)) &&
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
        (shot === shots.whale_shark || shot === shots["scalloped-hammerhead"] ||
          shot === shots.manta || shot === shots.turtle ||
          shot === shots["ocean/manta"] ||
          shot === shots["ocean/giant"] ||
          shot === shots["ocean/shark"] ||
          [
            shots.swan,
            shots.penguin,
            shots.fish,
            shots.rabbit,
            shots.duck,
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
      if (shot === shots["ocean/tank"]) {
        // A narrow screen follows the whale across the panoramic window.
        if (camera.aspect < 1) {
          const whale = this.glb.getObjectByName("ACTOR__whale_shark");
          if (whale) this.target.x = whale.getWorldPosition(this.offset).x * (1 - camera.aspect) * 1.25;
        }
        this.offset.set(0, -2.4, Math.min(13.25, 5.5 + distance));
      } else if (shot === shots["ocean/giant"]) {
        this.offset.setLength(Math.min(19, Math.max(7.6, distance)));
      } else if (shot === shots["ocean/coral"]) {
        this.offset.setLength(Math.min(5.6, Math.max(2.8, distance)));
      } else if ([shots["ocean/moon"], shots["ocean/nettle"], shots["ocean/egg"]].includes(shot)) {
        this.offset.setLength(Math.min(10.7, Math.max(6.6, 2.4 + distance)));
      } else {
        const scale = shot === shots["ocean/manta"] || shot === shots["ocean/shark"] ? tankScale : 1;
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
