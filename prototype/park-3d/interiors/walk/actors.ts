import { globeScale, oceanTank, swimCycle } from "./ocean";
import { rabbit, grazer, meadow } from "./meadow";
import { reef } from "./reef";
import { iceLandscape, deepenPools, floeDetails } from "./ice";
import { Wildlife } from "./wildlife";
import { Belugas } from "./belugas";
/* 步行游览的动物与特效世界：鲸鲨馆鱼群/气泡、百鸟园飞鸟、萌宠牧场动物与投喂星光、
   海洋奇遇玻璃地球里的深海生物、极地世界白鲸/企鹅/北极熊/海豹与飘雪。 */
import * as THREE from "three";
import { rootNodes, findByPrefix, getNode, makeWaterMaterial, softDotTexture, SplashSystem } from "../common";
import type { WalkConfig } from "../../core/types";
import type { BirdActor, BubbleState, FarmAnimal, JellyActor, OrbitActor, SnowState, SwayActor } from "./types";
import { RealBirdFlock } from "./realbirds";
import { createThemeWorld, type WalkThemeWorld } from "./worlds";

export class WalkWorld {
  private themeWorld: WalkThemeWorld | null = null;
  private tide?: { value: number };
  private wildlife?: Wildlife;
  private belugas?: Belugas;
  private orbit: OrbitActor[] = [];
  private birds: BirdActor[] = [];
  private swaying: SwayActor[] = [];
  private jellies: JellyActor[] = [];
  private bubbles: BubbleState | null = null;
  private waterMat: THREE.ShaderMaterial | null = null;
  private farmAnimals: FarmAnimal[] = [];
  private polarAnimals: FarmAnimal[] = [];
  private globe: THREE.Object3D | null = null;
  private swimmers: Array<(time: number) => void> = [];
  private globeBaseY = 0;
  private snow: SnowState | null = null;
  private splash: SplashSystem | null = null;
  private realBirds: RealBirdFlock | null = null;

  /** 展区水池统一替换为流动水波材质 */
  setupWater(glb: THREE.Group): void {
    glb.traverse((obj) => {
      const water = obj as THREE.Mesh;
      if (water.isMesh && water.name.startsWith("WATER__")) {
        this.waterMat ??= glb.getObjectByName("ENV__polar_ground")
          ? makeWaterMaterial("#08659a", "#52e1e4", 0.43)
          : makeWaterMaterial("#3aa7c0", "#b4f0f4");
        water.material = this.waterMat;
      }
    });
  }

  setup(theme: WalkConfig["theme"], scene: THREE.Scene, glb: THREE.Group): void {
    const themeWorld = createThemeWorld(theme);
    if (themeWorld) {
      this.themeWorld?.dispose();
      this.themeWorld = themeWorld;
      themeWorld.setup(scene, glb);
      return;
    }
    if (theme === "aquarium") this.setupAquarium(scene, glb);
    else if (theme === "farm") this.setupFarm(scene, glb);
    else if (theme === "ocean") this.setupOcean(scene, glb);
    else if (theme === "polar") this.setupPolar(scene, glb);
    else this.setupAviary(glb);
  }

  /** 新主题互动按钮触发的粒子/动画反馈 */
  triggerAction(theme: WalkConfig["theme"], id: string, pos: THREE.Vector3): void {
    if (this.themeWorld) {
      this.themeWorld.trigger(id, pos);
      return;
    }
    if (theme === "farm") this.feedSplash(pos.x, pos.y - 0.25, pos.z);
  }

  /** 百鸟园写实鸟群（异步加载真实模型库，失败时隐藏异种占位并提示重试） */
  setupRealBirds(scene: THREE.Scene, glb: THREE.Group): void {
    this.realBirds?.dispose();
    const flock = new RealBirdFlock(scene);
    flock.install(glb);
    this.realBirds = flock;
  }

  // ---------------- 鲸鲨馆 ----------------
  private setupAquarium(scene: THREE.Scene, glb: THREE.Group): void {
    this.tide = reef(glb);
    const ws = getNode(glb, "ACTOR__whale_shark");
    if (ws) {
      this.wildlife = new Wildlife(glb);
      this.wildlife.shark();
      ws.rotation.order = "YXZ";
      this.orbit.push({
        node: ws,
        cx: 0,
        cz: 0.5,
        rx: 9.4,
        rz: 8.2,
        y: 7.1,
        bob: 0.68,
        speed: 0.17,
        phase: 0.6,
        dir: 1,
        bank: 0.12,
      });
    }
    const mantas = rootNodes(glb, /^ACTOR__manta_\d+$/);
    mantas.forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 6.9 + i * 0.9,
        rz: 5.6 + i * 0.7,
        y: 4.1 + i * 2.0,
        bob: 1.2,
        speed: 0.21 + i * 0.03,
        phase: i * 2.4,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.38,
      });
    });
    const turtles = rootNodes(glb, /^ACTOR__turtle_\d+$/);
    turtles.forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 4.9 + i * 0.7,
        rz: 4.2 + i * 0.6,
        y: 1.9 + i * 0.7,
        bob: 0.35,
        speed: 0.22 + i * 0.05,
        phase: 1.2 + i * 2.8,
        dir: i % 2 === 0 ? -1 : 1,
        bank: 0.1,
      });
    });
    const schools = rootNodes(glb, /^SCHOOL__\d+$/);
    schools.forEach((node, i) => {
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 5.3 + i * 1.0,
        rz: 4.4 + i * 0.85,
        y: 2.9 + (i % 2) * 0.9 + i * 0.45,
        bob: 0.4,
        speed: 0.34 + (i % 3) * 0.09,
        phase: i * 1.9,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.12,
        wiggle: 0.35,
      });
    });
    rootNodes(glb, /^ACTOR__jelly_\d+$/).forEach((node, i) => {
      this.jellies.push({ node, base: node.position.clone(), phase: i * 1.7 });
    });

    // 气泡粒子
    const count = 170;
    const arr = new Float32Array(count * 3);
    const seeds: {
      x: number;
      z: number;
      y: number;
      speed: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < count; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (2.0 + Math.random() * 9.5);
      const z = (Math.random() - 0.5) * 27;
      const y = -1.5 + Math.random() * 10;
      seeds.push({
        x,
        z,
        y,
        speed: 0.3 + Math.random() * 0.8,
        phase: Math.random() * 6,
      });
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const tex = softDotTexture();
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.17,
        map: tex,
        color: new THREE.Color("#c9f4ff"),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    scene.add(points);
    this.bubbles = { points, seeds, arr, minY: -1.8, maxY: 10.5 };
  }

  // ---------------- 海洋奇遇之旅 ----------------
  private setupOcean(scene: THREE.Scene, glb: THREE.Group): void {
    this.globe = getNode(glb, "ENV__globe");
    if (this.globe) {
      this.globeBaseY = this.globe.position.y;
      const tank = oceanTank(glb, this.globe);
      this.tide = tank.tide;
      this.swimmers.push(tank.shoal);
    }
    rootNodes(glb, /^ACTOR__(manta|turtle|shark|jelly)_\d+$/).forEach((node, i) => {
      this.swimmers.push(swimCycle(node, i * 1.4));
    });

    // 球内的蝠鲼、海龟、礁鲨与鱼群都围绕球心 (0, 0.5) 巡游
    rootNodes(glb, /^ACTOR__manta_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 1.85 + i * 0.12,
        rz: 1.85 + i * 0.12,
        y: 5.15 + i * 1.38,
        bob: 0.32,
        speed: 0.24 + i * 0.05,
        phase: 0.5 + i * 2.4,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.14,
      });
    });
    rootNodes(glb, /^ACTOR__turtle_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 1.55 + i * 0.36,
        rz: 1.55 + i * 0.36,
        y: 2.62 + i * 0.68,
        bob: 0.3,
        speed: 0.2 + i * 0.05,
        phase: 1.1 + i * 2.6,
        dir: i % 2 === 0 ? -1 : 1,
        bank: 0.12,
      });
    });
    rootNodes(glb, /^ACTOR__shark_\d+$/).forEach((node, i) => {
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 2.84 + i * 0.1,
        rz: 2.84 + i * 0.1,
        y: 4.12 + i * 1.65,
        bob: 0.25,
        speed: 0.3 + i * 0.06,
        phase: 2.2 + i * 3.1,
        dir: i === 0 ? 1 : -1,
        bank: 0.1,
        wiggle: 0.28,
      });
    });
    rootNodes(glb, /^SCHOOL__\d+$/).forEach((node, i) => {
      node.scale.setScalar(0.65);
      node.rotation.order = "YXZ";
      this.orbit.push({
        node,
        cx: 0,
        cz: 0.5,
        rx: 1.86 + i * 0.12,
        rz: 1.86 + i * 0.12,
        y: 3.5 + i * 0.95,
        bob: 0.3,
        speed: 0.38 + (i % 3) * 0.1,
        phase: i * 1.7,
        dir: i % 2 === 0 ? 1 : -1,
        bank: 0.12,
        wiggle: 0.32,
      });
    });
    rootNodes(glb, /^ACTOR__jelly_\d+$/).forEach((node, i) => {
      this.jellies.push({ node, base: node.position.clone(), phase: i * 1.4 });
    });

    // 玻璃地球内上升的气泡
    const count = 110;
    const arr = new Float32Array(count * 3);
    const seeds: {
      x: number;
      z: number;
      y: number;
      speed: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 3.6;
      const x = r * Math.cos(a);
      const z = 0.5 + r * Math.sin(a);
      const y = 1.4 + Math.random() * 7.4;
      seeds.push({
        x,
        z,
        y,
        speed: 0.25 + Math.random() * 0.6,
        phase: Math.random() * 6,
      });
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.15,
        map: softDotTexture(),
        color: new THREE.Color("#c9f4ff"),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        sizeAttenuation: true,
        blending: THREE.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    if (this.globe) {
      const tank = new THREE.Group();
      tank.name = "OceanGlobe";
      tank.scale.setScalar(globeScale);
      tank.position.set(0, 0.8, 0.5).multiplyScalar(1 - globeScale);
      tank.add(this.globe, points, ...this.orbit.map((a) => a.node), ...this.jellies.map((j) => j.node));
      glb.add(tank);
    } else scene.add(points);
    this.bubbles = { points, seeds, arr, minY: 1.2, maxY: 9.1 };
  }

  // ---------------- 百鸟园 ----------------
  private setupAviary(glb: THREE.Group): void {
    const center = { cx: 0, cz: -1.5 };
    const addBird = (prefix: string, count: number, cfg: { rx: number; rz: number; y: number; speed: number; flap: number }) => {
      const list = findByPrefix(glb, prefix)
        .filter((n) => n.name.startsWith("BIRD__"))
        .slice(0, count);
      list.forEach((node, i) => {
        node.rotation.order = "YXZ";
        const wings = findByPrefix(node, "WL__").concat(findByPrefix(node, "WR__"));
        this.birds.push({
          node,
          cx: center.cx,
          cz: center.cz,
          rx: cfg.rx + (i % 2) * 2.2,
          rz: cfg.rz + (i % 2) * 1.6,
          y: cfg.y + i * 0.75,
          bob: 0.85,
          speed: cfg.speed * (i % 2 === 0 ? 1 : 0.86),
          phase: i * 2.1 + prefix.length,
          dir: i % 2 === 0 ? 1 : -1,
          bank: 0.3 * (i % 2 === 0 ? 1 : -1),
          wings,
          flapSpeed: cfg.flap,
          flapPhase: i * 1.3,
        });
      });
    };
    addBird("BIRD__macaw_", 3, {
      rx: 12.5,
      rz: 10.5,
      y: 6.2,
      speed: 0.42,
      flap: 8.5,
    });
    addBird("BIRD__toucan_", 2, {
      rx: 8.2,
      rz: 7.0,
      y: 4.9,
      speed: 0.36,
      flap: 9.5,
    });
    addBird("BIRD__lorikeet_", 4, {
      rx: 7.0,
      rz: 6.2,
      y: 3.8,
      speed: 0.78,
      flap: 15,
    });

    const sway = [
      { prefix: "BIRD__flamingo_", amp: 0.075, speed: 1.6 },
      { prefix: "BIRD__peacock_", amp: 0.05, speed: 1.0 },
      { prefix: "BIRD__egret_", amp: 0.06, speed: 1.3 },
    ];
    for (const s of sway) {
      findByPrefix(glb, s.prefix).forEach((node, i) => {
        node.rotation.order = "YXZ";
        this.swaying.push({
          node,
          baseY: node.position.y,
          baseRotY: node.rotation.y,
          baseRotZ: node.rotation.z,
          amp: s.amp,
          speed: s.speed,
          phase: i * 1.9,
        });
      });
    }
  }

  // ---------------- 萌宠互动牧场 ----------------
  private setupFarm(scene: THREE.Scene, glb: THREE.Group): void {
    // 投喂时冒出的金色星光粒子
    this.splash = new SplashSystem(scene, 260);
    const mat = this.splash.points.material as THREE.PointsMaterial;
    mat.color.set("#ffd166");
    mat.size = 0.5;

    meadow(glb, [
      [-7.9, 9.88, 1.4],
      [-6.45, 10.5, 1],
      [-9, -1.5, 2.2],
      [9, -2, 1.7],
      [5, -1.9, 2.1],
      [-5, -1, 1.9],
    ]);
    for (const kind of ["alpaca", "sheep", "pony", "goat", "rabbit", "duck"]) {
      rootNodes(glb, new RegExp("^ANIMAL__" + kind + "_[0-9]+$")).forEach((node, i) => {
        node.rotation.order = "YXZ";
        const base = node.position.clone();
        const rec: FarmAnimal = {
          node,
          base,
          baseRotX: node.rotation.x,
          baseRotY: node.rotation.y,
          kind,
          phase: i * 1.9 + kind.length * 0.7,
        };
        if (kind === "duck") {
          // 小鸭绕着水池中心游动（Three 坐标里池心为 z = 10）
          rec.orbit = {
            cx: 8.5,
            cz: 10.0,
            rx: 1.55 + i * 0.5,
            rz: 1.05 + i * 0.32,
            speed: 0.3 + i * 0.07,
            dir: i % 2 === 0 ? 1 : -1,
          };
        } else if (kind === "rabbit") {
          rec.orbit = {
            cx: i ? -6.67 : -8.68,
            cz: i ? 10 : 9.37,
            rx: 0.48,
            rz: i ? 0.56 : 0.29,
            speed: 0.5 + i * 0.12,
            dir: i % 2 === 0 ? 1 : -1,
          };
        }
        if (kind !== "duck") rec.pose = kind === "rabbit" ? rabbit(node, i === 0) : grazer(node, kind);
        this.farmAnimals.push(rec);
      });
    }
  }

  /** 投喂瞬间的金色星光（两次喷发） */
  feedSplash(x: number, y: number, z: number): void {
    this.splash?.spawn(x, y, z, 22, 0.75);
    window.setTimeout(() => this.splash?.spawn(x, y, z, 12, 0.6), 280);
  }

  // ---------------- 极地世界 ----------------
  private setupPolar(scene: THREE.Scene, glb: THREE.Group): void {
    iceLandscape(glb);
    deepenPools(glb);
    floeDetails(glb);
    this.belugas = new Belugas(glb);
    this.wildlife = new Wildlife(glb);
    this.wildlife.penguins();
    this.wildlife.bears();
    this.wildlife.seals();
    // 把 glTF 四元数重新分解为 YXZ 欧拉角，保证读取到的 baseRotY 是真正的水平朝向（否则大角度偏航会被分解成绕 X 翻转）
    const toYawEuler = (node: THREE.Object3D): void => {
      node.rotation.setFromQuaternion(node.quaternion, "YXZ");
    };
    // 企鹅：岸上的摇摆学步，池中的绕池游泳
    findByPrefix(glb, "ANIMAL__penguin_").forEach((node, i) => {
      toYawEuler(node);
      const base = node.position.clone();
      if (node.name.includes("swim")) {
        this.polarAnimals.push({
          node,
          base,
          baseRotX: 0,
          baseRotY: node.rotation.y,
          kind: "penguin_swim",
          phase: i * 2.4,
          orbit: {
            cx: -7.5,
            cz: 0.0,
            rx: 4.4 + i * 0.5,
            rz: 2.8 + i * 0.35,
            speed: 0.26 + i * 0.05,
            dir: i % 2 === 0 ? 1 : -1,
          },
        });
      } else {
        this.polarAnimals.push({
          node,
          base,
          baseRotX: node.rotation.x,
          baseRotY: node.rotation.y,
          kind: "penguin",
          phase: i * 1.7,
        });
      }
    });
    // 北极熊：大熊缓慢呼吸张望，小熊绕雪丘小圈走动
    findByPrefix(glb, "ANIMAL__bear_").forEach((node) => {
      toYawEuler(node);
      const base = node.position.clone();
      if (node.name.endsWith("_1")) {
        this.polarAnimals.push({
          node,
          base,
          baseRotX: 0,
          baseRotY: node.rotation.y,
          kind: "bear_cub",
          phase: 0.8,
          orbit: {
            cx: base.x,
            cz: base.z,
            rx: 1.1,
            rz: 0.8,
            speed: 0.42,
            dir: 1,
          },
        });
      } else {
        this.polarAnimals.push({
          node,
          base,
          baseRotX: node.rotation.x,
          baseRotY: node.rotation.y,
          kind: "bear",
          phase: 0,
        });
      }
    });
    // 海豹在浮冰上晒太阳
    findByPrefix(glb, "ANIMAL__seal_").forEach((node, i) => {
      toYawEuler(node);
      this.polarAnimals.push({
        node,
        base: node.position.clone(),
        baseRotX: node.rotation.x,
        baseRotY: node.rotation.y,
        kind: "seal",
        phase: i * 2.1,
      });
    });

    // 飘雪粒子
    const count = 240;
    const arr = new Float32Array(count * 3);
    const seeds: {
      x: number;
      z: number;
      y: number;
      speed: number;
      phase: number;
    }[] = [];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 21.5;
      const x = r * Math.cos(a);
      const z = r * Math.sin(a);
      const y = 0.4 + Math.random() * 9.2;
      seeds.push({
        x,
        z,
        y,
        speed: 0.55 + Math.random() * 0.75,
        phase: Math.random() * 6,
      });
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.16,
        map: softDotTexture(),
        color: new THREE.Color("#ffffff"),
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    points.frustumCulled = false;
    scene.add(points);
    this.snow = { points, seeds, arr };
  }

  seek(t: number) {
    this.themeWorld?.seek?.(t);
  }
  update(dt: number, time: number, feedUntil: Map<string, number>): void {
    if (this.themeWorld) {
      this.themeWorld.update(dt, time, feedUntil);
      if (this.waterMat) this.waterMat.uniforms.uTime.value = time;
      return;
    }
    this.splash?.update(dt);
    this.realBirds?.update(dt, time);
    this.belugas?.update(time);

    // 牧场动物：吃草 / 跳步 / 游水；被投喂时开心蹦跳
    for (const a of this.farmAnimals) {
      const fed = (feedUntil.get(a.kind) ?? 0) > time;
      if (a.orbit) {
        const tick = (time + a.phase) * 1.25;
        const flight = Math.min(1, (tick % 1) / 0.63);
        const clock = a.kind === "rabbit" ? (Math.floor(tick) + flight) / 1.25 : time;
        const ang = a.phase + clock * a.orbit.speed * a.orbit.dir;
        const x = a.orbit.cx + a.orbit.rx * Math.cos(ang);
        const z = a.orbit.cz + a.orbit.rz * Math.sin(ang);
        const dx = -a.orbit.rx * Math.sin(ang) * a.orbit.dir;
        const dz = a.orbit.rz * Math.cos(ang) * a.orbit.dir;
        const yaw = Math.atan2(-dx, -dz);
        if (a.kind === "duck") {
          a.node.position.set(
            x,
            0.08 + Math.sin(time * 2.6 + a.phase) * 0.025 + (fed ? Math.abs(Math.sin(time * 10 + a.phase)) * 0.07 : 0),
            z,
          );
          a.node.rotation.set(0, yaw, Math.sin(time * 3.2 + a.phase) * 0.06);
        } else {
          const hop = 4 * flight * (1 - flight);
          a.node.position.set(x, 0.02 + hop * (fed ? 0.3 : 0.17), z);
          a.node.rotation.set(-hop * 0.14, yaw, 0);
          a.pose?.(time + a.phase, hop, fed);
        }
      } else {
        a.node.position.copy(a.base);
        a.node.rotation.set(0, a.baseRotY, 0);
        a.pose?.(time + a.phase, 0, fed);
      }
    }

    // 极地动物：企鹅摇摆学步、北极熊呼吸张望、小熊走动、海豹拍尾
    for (const a of this.polarAnimals) {
      if (a.orbit) {
        const ang = a.phase + time * a.orbit.speed * a.orbit.dir;
        const x = a.orbit.cx + a.orbit.rx * Math.cos(ang);
        const z = a.orbit.cz + a.orbit.rz * Math.sin(ang);
        const dx = -a.orbit.rx * Math.sin(ang) * a.orbit.dir;
        const dz = a.orbit.rz * Math.cos(ang) * a.orbit.dir;
        const yaw = Math.atan2(-dx, -dz);
        if (a.kind === "penguin_swim") {
          a.node.position.set(x, -0.32 + Math.sin(time * 2.8 + a.phase) * 0.04, z);
          a.node.rotation.set(0.42, yaw, Math.sin(time * 4.2 + a.phase) * 0.12);
        } else {
          const hop = Math.abs(Math.sin(time * 5.6 + a.phase));
          a.node.position.set(x, a.base.y + hop * 0.12, z);
          a.node.rotation.set(-hop * 0.08, yaw, Math.sin(time * 5.6 + a.phase) * 0.07);
        }
      } else if (a.kind === "penguin") {
        const sway = Math.sin(time * 1.1 + a.phase);
        a.node.position.set(a.base.x, a.base.y, a.base.z);
        a.node.rotation.set(0, a.baseRotY + sway * 0.13, 0);
      } else if (a.kind === "bear") {
        a.node.position.set(a.base.x, a.base.y + Math.sin(time * 1.1 + a.phase) * 0.025, a.base.z);
        a.node.rotation.set(
          a.baseRotX + Math.sin(time * 0.7 + a.phase) * 0.04,
          a.baseRotY + Math.sin(time * 0.34 + a.phase) * 0.16,
          Math.sin(time * 0.9 + a.phase) * 0.03,
        );
      } else {
        a.node.rotation.set(
          a.baseRotX + Math.max(0, Math.sin(time * 0.8 + a.phase)) * 0.1,
          a.baseRotY + Math.sin(time * 0.5 + a.phase) * 0.12,
          Math.sin(time * 1.3 + a.phase) * 0.05,
        );
      }
    }

    for (const swim of this.swimmers) swim(time);
    if (this.tide) this.tide.value = time;
    this.wildlife?.update(time);
    // 环绕游动的海洋生物 / 飞鸟
    for (const a of this.orbit) {
      const ang = a.phase + time * a.speed * a.dir;
      const x = a.cx + a.rx * Math.cos(ang);
      const z = a.cz + a.rz * Math.sin(ang);
      const y = a.y + Math.sin(time * 0.4 + a.phase) * a.bob;
      const dx = -a.rx * Math.sin(ang) * a.dir;
      const dz = a.rz * Math.cos(ang) * a.dir;
      const dy = Math.cos(time * 0.4 + a.phase) * 0.4 * a.bob;
      const yaw = Math.atan2(-dx, -dz);
      const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1) * 0.8;
      a.node.position.set(x, y, z);
      a.node.rotation.set(pitch, yaw, a.bank * a.dir * Math.sin(ang + 0.6));
      if (a.wiggle) a.node.rotation.z += Math.sin(time * 3.4 + a.phase) * a.wiggle * 0.2;
    }
    // 飞鸟拍翼
    for (const b of this.birds) {
      const flap = Math.sin(time * b.flapSpeed + b.flapPhase) * 0.72 + 0.08;
      for (const w of b.wings) {
        if (w.name.startsWith("WL__")) w.rotation.z = -flap;
        else if (w.name.startsWith("WR__")) w.rotation.z = flap;
      }
    }
    // 站立鸟类轻微摇曳
    for (const s of this.swaying) {
      s.node.rotation.y = s.baseRotY + Math.sin(time * s.speed * 0.4 + s.phase) * 0.16;
      s.node.rotation.z = s.baseRotZ + Math.sin(time * s.speed + s.phase) * s.amp;
      s.node.position.y = s.baseY + Math.abs(Math.sin(time * s.speed * 0.7 + s.phase)) * 0.025;
    }
    // 水母漂浮
    for (const j of this.jellies) {
      j.node.position.set(
        j.base.x + Math.sin(time * 0.34 + j.phase) * 0.7,
        j.base.y + Math.sin(time * 0.8 + j.phase) * 0.8,
        j.base.z + Math.cos(time * 0.3 + j.phase) * 0.5,
      );
      j.node.rotation.y = time * 0.25 + j.phase;
      const s = 1 + Math.sin(time * 2.65 + j.phase) * 0.17;
      j.node.scale.set(s, 2 - s, s);
    }
    // 气泡上升
    if (this.bubbles) {
      const { seeds, arr, points, minY, maxY } = this.bubbles;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        if (this.globe) {
          const half = Math.sqrt(4.05 ** 2 - s.x ** 2 - (s.z - 0.5) ** 2);
          arr[i * 3] = s.x + 0.08 * Math.sin(time + s.phase);
          arr[i * 3 + 1] = this.globeBaseY + 0.14 * Math.sin(time * 0.6) - half + ((s.y + time * s.speed) % (2 * half));
          arr[i * 3 + 2] = s.z + 0.08 * Math.cos(time + s.phase);
          continue;
        }
        s.y += s.speed * dt;
        if (s.y > maxY) s.y = minY;
        arr[i * 3] = s.x + Math.sin(time * 1.3 + s.phase) * 0.16;
        arr[i * 3 + 1] = s.y;
        arr[i * 3 + 2] = s.z + Math.cos(time * 1.1 + s.phase) * 0.16;
      }
      (points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
    // 玻璃地球缓慢自转与浮动
    if (this.globe) {
      this.globe.rotation.y = time * 0.12;
      this.globe.position.y = this.globeBaseY + Math.sin(time * 0.6) * 0.14;
    }
    // 极地飘雪
    if (this.snow) {
      const { seeds, arr, points } = this.snow;
      for (let i = 0; i < seeds.length; i++) {
        const s = seeds[i];
        s.y -= s.speed * dt;
        if (s.y < 0.1) s.y = 9.6;
        arr[i * 3] = s.x + Math.sin(time * 0.8 + s.phase) * 0.7;
        arr[i * 3 + 1] = s.y;
        arr[i * 3 + 2] = s.z + Math.cos(time * 0.6 + s.phase) * 0.5;
      }
      (points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }

    if (this.waterMat) this.waterMat.uniforms.uTime.value = time;
  }

  dispose(): void {
    this.wildlife?.dispose();
    this.belugas?.dispose();
    this.themeWorld?.dispose();
    this.themeWorld = null;
    this.splash?.dispose();
    this.splash = null;
    this.realBirds?.dispose();
    this.realBirds = null;
    for (const state of [this.bubbles, this.snow]) {
      if (!state) continue;
      state.points.geometry.dispose();
      const mat = state.points.material as THREE.PointsMaterial;
      mat.map?.dispose();
      mat.dispose();
      state.points.removeFromParent();
    }
    this.bubbles = null;
    this.snow = null;
    this.globe = null;
  }
}
