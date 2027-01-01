import { rendererResources } from "../../core/renderer-resources";
import { neckMotion } from "./bird-posture";
import { flightProgress, variation } from "./behavior";
import { ASSET_BASE } from "../../app/dom";
import { flightWing, branch } from "./flight";
/* 百鸟园写实鸟类：直接复用项目里的动物模型库的轻量贴图副本，
   按卡通鸟占位节点的位置换上写实的黑天鹅、白鹈鹕、双角犀鸟、巨嘴鸟、吸蜜鹦鹉与太阳锥尾鹦鹉。
   异种占位鸟只提供坐标，避免加载期间或失败时展示错误物种。 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { disposeObject, findByPrefix, getNode } from "../common";

/** 物种表：显示高度（米，按包围盒高度归一）与朝向修正（弧度） */
interface SpeciesDef {
  height: number;
  yaw: number;
  /** 站立类：脚底/腹部相对地面的偏移，水里为负值表示漂浮 */
  float?: number;
}

const SPECIES: Record<string, SpeciesDef> = {
  "black-swan": { height: 0.98, yaw: 0, float: -0.135 },
  "great-white-pelican": { height: 1.02, yaw: 0 },
  hornbill: { height: 0.64, yaw: -0.35 },
  toucan: { height: 0.52, yaw: 0 },
  lorikeet: { height: 0.34, yaw: 0 },
  "sun-conure": { height: 0.32, yaw: 0 },
};

const MODEL_BASE = new URL("wildlife/", ASSET_BASE);

interface PerchedBird {
  ob: THREE.Object3D;
  base: THREE.Vector3;
  phase: number;
  pose?: (time: number) => void;
  lakeAngle?: number;
  wake?: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
}

interface FlyingBird {
  wings: ReturnType<typeof flightWing>[];
  pivot: THREE.Group;
  h: number;
  rest: number;
  ob: THREE.Object3D;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  y: number;
  bob: number;
  speed: number;
  phase: number;
  dir: number;
  bank: number;
}

interface CartoonSlot {
  perched: { species: string; count: number; prefix: string }[];
  flying: {
    species: string;
    count: number;
    prefix: string;
    cfg: { rx: number; rz: number; y: number; speed: number; bank: number };
  }[];
}

/** 卡通占位鸟 → 写实鸟的替换表 */
const SLOTS: CartoonSlot = {
  perched: [
    { species: "black-swan", count: 5, prefix: "BIRD__flamingo_" },
    { species: "great-white-pelican", count: 2, prefix: "BIRD__egret_" },
    { species: "hornbill", count: 1, prefix: "BIRD__peacock_" },
  ],
  flying: [
    { species: "toucan", count: 2, prefix: "BIRD__toucan_", cfg: { rx: 8.2, rz: 7.0, y: 4.9, speed: 0.36, bank: 0.42 } },
    {
      species: "sun-conure",
      count: 3,
      prefix: "BIRD__macaw_",
      cfg: { rx: 12.5, rz: 10.5, y: 6.2, speed: 0.42, bank: 0.38 },
    },
    { species: "lorikeet", count: 4, prefix: "BIRD__lorikeet_", cfg: { rx: 7.0, rz: 6.2, y: 3.8, speed: 0.78, bank: 0.5 } },
  ],
};

const loader = new GLTFLoader();
const cache = new Map<string, Promise<THREE.Object3D | null>>();

/** 加载并归一化一个写实鸟模型（原点居中、按物种高度缩放、投影与光照同步） */
function loadSpecies(species: string): Promise<THREE.Object3D | null> {
  const hit = cache.get(species);
  if (hit) return hit;
  const def = SPECIES[species];
  if (!def) return Promise.resolve(null);
  const url = new URL(`${species}.glb`, MODEL_BASE).href;
  const task = loader
    .loadAsync(url)
    .then((gltf) => {
      const root = gltf.scene;
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const scale = def.height / Math.max(size.y, 1e-4);
      root.scale.setScalar(scale);
      // 重新量一次包围盒，把模型摆到原点居中、底部落在 y=0
      const box2 = new THREE.Box3().setFromObject(root);
      const center = box2.getCenter(new THREE.Vector3());
      const inner = new THREE.Group();
      root.position.sub(center);
      root.position.y -= box2.min.y - center.y;
      // 新犀鸟的尾羽低于脚爪，绕两脚中点转身，保持抓住横枝。
      if (species === "hornbill") root.position.set(0.17 * scale, -0.094 * scale, 0);
      inner.add(root);
      inner.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = false;
          mesh.frustumCulled = true;
        }
      });
      return inner;
    })
    .catch((err) => {
      console.warn("Bird model unavailable", species, err);
      cache.delete(species);
      return null;
    });
  cache.set(species, task);
  return task;
}

export class RealBirdFlock {
  private readonly group = new THREE.Group();
  private perched: PerchedBird[] = [];
  private flying: FlyingBird[] = [];
  private disposed = false;
  private readonly localize = rendererResources();

  private cloneBird(proto: THREE.Object3D) {
    const bird = proto.clone(true);
    bird.traverse((node) => {
      if (node instanceof THREE.Mesh) this.localize(node);
    });
    return bird;
  }

  constructor(scene: THREE.Object3D) {
    this.group.name = "REAL_BIRDS__aviary";
    scene.add(this.group);
  }

  /** 按百鸟园 GLB 里的卡通鸟占位逐个替换；同种占位鸟可保留到加载完成 */
  install(glb: THREE.Group): void {
    glb.updateMatrixWorld(true);
    const leaves = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6), new THREE.MeshStandardMaterial(), 360);
    const tr = new THREE.Object3D();
    for (let i = 0; i < 360; i++) {
      const a = i * 2.4,
        r = 15 + 3 * Math.cos(i);
      tr.position.set(r * Math.sin(a), 0.27 + Math.sin(i * 9) ** 4 * 0.21, r * Math.cos(a));
      tr.scale.set(0.42, 1.14, 0.19);
      tr.rotation.set(0.35 * Math.sin(i), a, 0.67);
      tr.updateMatrix();
      leaves.setMatrixAt(i, tr.matrix);
      leaves.setColorAt(i, new THREE.Color([0x358365, 0x67b940, 0xb3d555][i % 3]));
    }
    glb.add(leaves);
    for (const slot of [...SLOTS.perched, ...SLOTS.flying]) {
      if (slot.prefix !== `BIRD__${slot.species}_`) {
        for (const node of findByPrefix(glb, slot.prefix)) node.visible = false;
      }
    }

    for (const slot of SLOTS.perched) {
      const all = findByPrefix(glb, slot.prefix).filter((n) => n.name.startsWith("BIRD__"));
      const nodes = all.slice(0, slot.count);
      if (!all.length) continue;
      if (!nodes.length) continue;
      void loadSpecies(slot.species).then((proto) => {
        if (!proto || this.disposed) return;
        for (const node of all) {
          node.visible = false;
        }
        for (const [i, node] of nodes.entries()) {
          const pos = this.group.worldToLocal(node.getWorldPosition(new THREE.Vector3()));
          const ob = this.cloneBird(proto);
          ob.name = "bird-" + slot.species + "-" + i;
          const def = SPECIES[slot.species];
          ob.position.set(pos.x + (i % 2 === 0 ? 0.12 : -0.12) * i, pos.y + (def.float ?? 0), pos.z);
          if (slot.species === "hornbill") ob.position.set(7.95, 2.127, 6.15);
          const yaw = def.yaw;
          ob.rotation.order = "YXZ";
          ob.rotation.y = yaw;
          this.group.add(ob);
          let wake: PerchedBird["wake"];
          if (slot.species === "black-swan") {
            wake = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48),
              new THREE.MeshBasicMaterial({ color: 0xdcffff, transparent: true, opacity: 0.33, depthWrite: false }));
            wake.geometry.rotateX(-Math.PI / 2);
            glb.add(wake);
          }
          this.perched.push({
            wake,
            ob,
            base: ob.position.clone(),
            phase: i * 1.7 + slot.species.length,
            pose: neckMotion(ob, slot.species, i),
            lakeAngle: slot.species === "black-swan" ? 2.7 + i * Math.PI * 2 / nodes.length : undefined,
          });
        }
      });
    }

    for (const slot of SLOTS.flying) {
      const all = findByPrefix(glb, slot.prefix).filter((n) => n.name.startsWith("BIRD__"));
      const nodes = all.slice(0, slot.count);
      if (!all.length) continue;
      if (!nodes.length) continue;
      void loadSpecies(slot.species).then((proto) => {
        if (!proto || this.disposed) return;
        for (const node of all) {
          node.visible = false;
        }
        const { cfg } = slot;
        for (const [i, node] of nodes.entries()) {
          const ob = this.cloneBird(proto);
          ob.name = "bird-" + slot.species + "-" + i;
          ob.rotation.order = "YXZ";
          this.group.add(ob);
          const h = SPECIES[slot.species].height;
          // Centre the breast over the flight path and pitch the folded tail back.
          const pivot = new THREE.Group();
          pivot.add(ob.children[0]);
          ob.add(pivot);
          pivot.children[0].position.y -= h * 0.55;
          pivot.rotation.set(0.69, slot.species === "sun-conure" ? -Math.PI / 2 : Math.PI / 2, 0, "YXZ");
          const color = slot.species === "toucan" ? 0x202738 : slot.species === "sun-conure" ? 0xf4ae26 : 0x208f67;
          const wings = [-1, 1].map((side) => flightWing(side, h, color));
          for (const wing of wings) ob.add(wing.shoulder);
          // Stagger landings and place the perches at separate points on the perimeter.
          const rest = i === 0 ? (slot.species === "toucan" ? 0 : slot.species === "lorikeet" ? Math.PI : -1.5) : NaN;
          if (Number.isFinite(rest)) branch(glb, cfg.rx * Math.cos(rest), cfg.y - 1.5, -1.5 + cfg.rz * Math.sin(rest));
          this.flying.push({
            wings,
            pivot,
            h,
            rest,
            ob,
            cx: 0,
            cz: -1.5,
            rx: cfg.rx + (i % 2) * 2.2,
            rz: cfg.rz + (i % 2) * 1.6,
            y: cfg.y + i * 0.75,
            bob: 0.6,
            speed: cfg.speed * (i % 2 === 0 ? 1 : 0.86),
            phase: i * 2.1 + slot.species.length,
            dir: i % 2 === 0 ? 1 : -1,
            bank: cfg.bank * (i % 2 === 0 ? 1 : -1),
          });
        }
      });
    }
  }

  update(_dt: number, time: number): void {
    for (const b of this.perched) {
      b.pose?.(time);
      if (b.lakeAngle === undefined) continue;
      // A common drift keeps neighbouring swans apart even during a slow glide.
      const a = b.lakeAngle + 0.132 * time + 0.068 * Math.sin(time * 0.92 + b.phase);
      const x = 4.91 * Math.cos(a), z = 3.41 * Math.sin(a);
      b.ob.position.set(x, b.base.y + 0.011 * Math.sin(time * 1.35 + b.phase), z - 1.5);
      if (b.wake) {
        const age = (time * 0.72 + b.phase) % 1;
        const trail = b.lakeAngle + 0.132 * (time - age) + 0.068 * Math.sin((time - age) * 0.92 + b.phase);
        b.wake.position.set(4.91 * Math.cos(trail), 0.048, 3.41 * Math.sin(trail) - 1.5);
        b.wake.rotation.y = Math.atan2(-4.91 * Math.sin(trail), 3.41 * Math.cos(trail));
        b.wake.scale.set(0.28 + 0.37 * age, 1, 0.49 + 0.45 * age);
        b.wake.material.opacity = 0.34 * Math.sin(age * Math.PI);
      }
      b.ob.rotation.y = Math.atan2(-4.91 * Math.sin(a), 3.41 * Math.cos(a)) + 1.02;
    }
    // 飞行鸟：椭圆航线 + 侧倾 + 轻微俯仰摆动
    for (const b of this.flying) {
      const flight = (2 * Math.PI) / b.speed;
      const pause = 2.8 + 1.95 * variation(b.phase, 2);
      const elapsed = (time + flight * 0.36) % (flight + pause);
      const easing = flightProgress(elapsed, flight);
      const stop = Number.isFinite(b.rest);
      const ang = stop ? b.rest + easing * 2 * Math.PI : b.phase + time * b.speed * b.dir;
      const gap = Math.max(0, Math.min(elapsed, flight - elapsed));
      const air = stop ? THREE.MathUtils.smoothstep(gap, 0.02, 1.56) : 1;
      const spread = stop ? THREE.MathUtils.smoothstep(gap, 0, 0.53) : 1;
      b.pivot.rotation.x = 0.69 * air;
      const x = b.cx + b.rx * Math.cos(ang);
      const z = b.cz + b.rz * Math.sin(ang);
      const dx = -b.rx * Math.sin(ang) * b.dir;
      const dz = b.rz * Math.cos(ang) * b.dir;
      const yaw = Math.atan2(dx, dz);
      const cruise = THREE.MathUtils.smoothstep(Math.sin(time * 1.9 + b.phase), -0.6, 0.4);
      const effort = stop ? Math.max(cruise, 1 - THREE.MathUtils.smoothstep(gap, 1.1, 2.1)) : cruise;
      const flap =
        0.17 + effort *
          Math.sin(time * (b.speed * 10 + 7) + b.phase) *
          0.72;
      for (const { shoulder, elbow, wrist, side } of b.wings) {
        shoulder.visible = spread > 0.06;
        shoulder.rotation.z = side * (flap * 0.93 * spread + 0.38 * (1 - spread));
        elbow.rotation.y = -side * (0.1 + 1.22 * (1 - spread) + 0.18 * Math.max(0, -flap));
        wrist.rotation.z = side * (0.12 * Math.sin(time * 10 + b.phase) - 0.2 * flap);
        wrist.rotation.y = -side * (0.12 + 0.22 * Math.max(0, flap));
        shoulder.scale.setScalar(spread);
      }
      const altitude = b.y + Math.sin(time * 1.5 + b.phase) * b.bob;
      b.ob.position.set(
        x,
        THREE.MathUtils.lerp(b.y - 1.5 + b.h * (b.ob.name.includes("sun-conure") ? 0.3 : 0.35), altitude, air),
        z,
      );
      b.ob.rotation.set(
        Math.sin(time * 1.9 + b.phase) * 0.06 * air,
        yaw,
        air * (b.bank * 0.5 + Math.sin(time * 1.1 + b.phase) * 0.05),
      );
    }
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  get count(): number {
    return this.perched.length + this.flying.length;
  }

  dispose(): void {
    this.disposed = true;
    for (const { wake } of this.perched) {
      wake?.removeFromParent();
      wake?.geometry.dispose();
      wake?.material.dispose();
    }
    this.perched.length = 0;
    this.flying.length = 0;
    this.group.traverse((n) => {
      if (n instanceof THREE.SkinnedMesh) n.skeleton.dispose();
    });
    disposeObject(this.group);
    this.group.removeFromParent();
    this.group.clear();
  }
}

/** 百鸟园讲解点用的写实鸟坐标（放在写实鸟附近，供 HotspotConfig.at 使用） */
export function aviaryHotspotAnchors(glb: THREE.Group): Record<string, [number, number, number]> {
  const read = (name: string, lift: number): [number, number, number] | null => {
    const node = getNode(glb, name);
    if (!node) return null;
    const p = node.getWorldPosition(new THREE.Vector3());
    return [p.x, p.y + lift, p.z];
  };
  const out: Record<string, [number, number, number]> = {};
  const swan = read("BIRD__flamingo_0", 1.9);
  if (swan) out.swan = swan;
  const pelican = read("BIRD__egret_0", 1.8);
  if (pelican) out.pelican = pelican;
  const hornbill = read("BIRD__peacock_0", 1.7);
  if (hornbill) out.hornbill = hornbill;
  const toucan = read("BIRD__toucan_0", 1.4);
  if (toucan) out.toucan = toucan;
  const lorikeet = read("BIRD__lorikeet_0", 1.2);
  if (lorikeet) out.lorikeet = lorikeet;
  return out;
}
