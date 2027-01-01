import { queues } from "../promenade/queues";
import { audio } from "../../core/audio";
import { districtIndex, landmark } from "../realm/landmarks";
import { attendance } from "../promenade/attendance";
import { watershed } from "../realm/watershed";
import { crossing } from "../realm/crossing";
import { life } from "../realm/life";
import { expedition } from "../../app/expedition";
import { sky } from "../realm/sky";
import { districts } from "../realm/districts";
import { reshape, relief, lakeOutline } from "../realm/relief";
import { plantBorders } from "../garden/borders";
import { buildDescent, isDescent } from "../garden/descent";
import { mountainAir } from "../garden/mountain-air";
import { raiseMountains } from "../garden/elevation";
import { buildRidge } from "../garden/ridge";
import { tideTour } from "./tide-tour";
import { ridgeWalk } from "./ridge-walk";
import { buildCable } from "../garden/cable";
import { walkTree } from "./tree-walk";
import { buildTreehouse, treeGate } from "../garden/treehouse";
import { buildLighthouse } from "../garden/lighthouse";
import { buildBalloon } from "../garden/balloon";
import { rideScenic } from "./wheel-ride";
import { buildKitty } from "../garden/kitty";
import { buildFlowerGarden } from "../garden/flowers";
import { installWalkPreviews } from "./walk-preview";
import { installKartPreview } from "./kart-preview";
import { installTheaters } from "../garden/venues";
import {
  pixelRatio,
  quality,
  requested,
  resolutionBudget,
} from "../../core/quality";
import { TideShow } from "../garden/tide";
import {
  garden,
  dressGarden,
  animateGardenRides,
  reflectGallery,
} from "../garden";
/* 欢乐天地 3D 导览图 · 外围场景：GLB 加载、光照雾效、植被/路灯实例化、标签、拾取与镜头飞行。 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Train } from "../train";
import { createLakeWater, type WaterHandle } from "../water";
import type { Facility, ParkConfig, RideState } from "../../core/types";
import { easeInOut, focusPose, overviewPose, zoomCamera } from "./camera";
import { setupLights } from "./environment";
import { buildInstances } from "./instances";
import {
  loadTreeLibrary,
  type TreeLibrary,
  type TreeManifest,
} from "../props/tree-assets";
import {
  buildLodTrees,
  planTrees,
  venueTrees,
  pickBroadTree,
  type LodTrees,
} from "../props/tree-lod";
import { buildLabels, updateLabelLod, type LabelRecord } from "./labels";
import { parseExterior } from "./parse";

export interface SceneHooks {
  onPick: (id: string | null, fromLabel?: boolean) => void;
  onHover?: (id: string | null) => void;
  /** 双击设施标题直接进入内部 */
  onEnter?: (id: string) => void;
  onTrainState: (state: RideState) => void;
}

interface Tween {
  t: number;
  dur: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromFov: number;
  toFov: number;
  done?: () => void;
}

export class ParkScene {
  private resolution =
    garden && !requested
      ? resolutionBudget(pixelRatio, matchMedia("(pointer: coarse)").matches)
      : undefined;
  private nextPreview = 0;
  private expedition?: ReturnType<typeof expedition>;
  focusSecret(anchor: THREE.Vector3) {
    this.flyTo(
      anchor.clone().add(new THREE.Vector3(12, 36, 64)),
      anchor,
      0.8,
      46,
    );
  }
  openExpedition(stop: number) {
    if (!this.expedition || this.isRiding()) return;
    this.cancelTween();
    this.expedition.begin(stop === -1 ? "coaster" : "voyage", stop);
  }
  navigate(id: string) {
    const facility = this.facilities.get(id);
    if (
      !facility ||
      !this.expedition ||
      this.expedition.active ||
      this.isRiding()
    )
      return;
    this.cancelTween();
    this.expedition.navigate(id, facility.name, () => this.hooks.onPick(id));
  }
  playTide() {
    this.tide.play();
  }
  crowds?: ReturnType<typeof attendance>;
  sky?: ReturnType<typeof sky>;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(
    40,
    1,
    0.5,
    garden ? 4500 : 2200,
  );
  readonly renderer: THREE.WebGLRenderer;
  readonly labelRenderer = new CSS2DRenderer();
  readonly controls: OrbitControls;
  readonly train: Train | null = null;

  private readonly container: HTMLElement;
  private readonly config: ParkConfig;
  private readonly baseUrl: string;
  private readonly hooks: SceneHooks;
  private readonly facilities = new Map<string, Facility>();
  private readonly anchors = new Map<string, THREE.Vector3>();
  private readonly labels = new Map<string, LabelRecord>();
  private readonly poiObjects: THREE.Object3D[] = [];
  private readonly clock = new THREE.Clock();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private readonly lakeRing = garden
    ? lakeOutline()
    : new THREE.RingGeometry(0.968, 1, 128);
  private readonly facilityRing = garden
    ? new THREE.RingGeometry(0.968, 1, 128)
    : new THREE.RingGeometry(0.84, 1, 72);
  private readonly selectRing: THREE.Mesh;
  private readonly selectRingMat: THREE.MeshBasicMaterial;
  readonly setSunset: (
    evening: boolean,
    night?: boolean,
    dawn?: boolean,
  ) => void;
  private trees?: ReturnType<typeof buildInstances>;
  /** 外景树木：默认走 Blender 建模资产 + 逐实例三级 LOD；?trees=legacy 回退到程序化低模 */
  treeLibrary?: TreeLibrary;
  treeLod: LodTrees | null = null;
  /** 测量与截图用的固定探针位置（一棵阔叶树） */
  probe: THREE.Vector3 | null = null;
  private water: WaterHandle | null = null;
  private clouds: THREE.Group | null = null;
  private tween: Tween | null = null;
  private labelsDirty = true;
  private readonly labelLayout = new ResizeObserver(() => {
    this.labelsDirty = true;
  });
  private readonly lastView = new THREE.Matrix4();
  private readonly lastProjection = new THREE.Matrix4();
  private selectedId: string | null = null;
  private hoverId: string | null = null;
  private active = true;
  private time = 0;
  private raf = 0;
  private downPos: { x: number; y: number } | null = null;
  private walkPreviews?: Awaited<ReturnType<typeof installWalkPreviews>>;
  private descents = new Map<string, ReturnType<typeof buildDescent>>();
  private cable?: ReturnType<typeof buildCable>;
  private lighthouse?: ReturnType<typeof buildLighthouse>;
  private balloon?: ReturnType<typeof buildBalloon>;
  private ferris?: ReturnType<typeof buildFlowerGarden>["ferris"];
  private readonly deckRail = new THREE.Group();
  private scenicRide?: ReturnType<typeof rideScenic>;
  private kitty?: ReturnType<typeof buildKitty>;
  petKitty() {
    this.kitty?.pet();
  }

  private updateRides?: (time: number, dt: number) => void;
  private galleryProbe?: THREE.WebGLCubeRenderTarget;
  private readonly tide = new TideShow();
  private readonly reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  private streamTime?: { value: number };
  private hoverRaf = 0;
  private readonly proj = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    config: ParkConfig,
    baseUrl: string,
    hooks: SceneHooks,
  ) {
    this.container = container;
    this.config = config;
    this.baseUrl = baseUrl;
    this.hooks = hooks;
    for (const f of config.facilities) this.facilities.set(f.id, f);

    // 暖奶油色背景 + 轻雾：贴近设计图的沙盘底座质感
    this.scene.fog = new THREE.FogExp2(0xf5ebda, garden ? 0.00012 : 0.00065);

    const overview = overviewPose(container);
    this.camera.position.copy(overview.pos);
    this.camera.fov = garden ? 26 : 40;
    this.camera.aspect =
      container.clientWidth / Math.max(1, container.clientHeight);
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.id = "gl";
    container.appendChild(this.renderer.domElement);

    this.labelRenderer.setSize(container.clientWidth, container.clientHeight);
    this.labelRenderer.domElement.className = "label-layer";
    container.appendChild(this.labelRenderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 24;
    this.controls.maxDistance = garden ? 3500 : 800;
    this.controls.minPolarAngle = 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.445;
    this.controls.panSpeed = 0.9;
    this.controls.rotateSpeed = 0.7;
    this.controls.zoomSpeed = 0.9;
    this.controls.update();

    // 选择高亮圈
    this.selectRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectRing = new THREE.Mesh(this.facilityRing, this.selectRingMat);
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.visible = false;
    this.selectRing.renderOrder = 4;
    this.scene.add(this.selectRing);

    this.setSunset = setupLights(this.scene);
    this.setSunset(false);
    this.bindEvents();
    this.raf = requestAnimationFrame(this.animate);
  }

  /** 加载外围 GLB 并解析约定对象；返回 train 是否就绪 */
  async load(): Promise<void> {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(`${this.baseUrl}${this.config.assets.draco}`);
    loader.setDRACOLoader(draco);
    // Tree assets have their own decoder and do not depend on the exterior scene.
    const trees =
      new URLSearchParams(location.search).get("trees") === "legacy"
        ? null
        : this.loadTrees();
    // Start fetching independent previews while the larger park mesh decodes.
    const exterior = loader
      .loadAsync(this.baseUrl + this.config.assets.exterior)
      .then((asset) => asset.scene);
    const [root, previews] = await Promise.all([
      exterior,
      installWalkPreviews(exterior, loader, this.config, this.baseUrl, garden),
      garden && installTheaters(exterior, loader, this.config, this.baseUrl),
    ]).finally(() => draco.dispose());
    this.walkPreviews = previews;
    this.scene.add(root);
    root.updateMatrixWorld(true);

    const animateKarts = installKartPreview(root, garden);
    const parsed = parseExterior(root, this.poiObjects, this.anchors);
    if (parsed.lakeMesh && parsed.lakeData && parsed.lakeData.rx) {
      if (garden) reshape(root, parsed.lakeData);
      this.water = createLakeWater(parsed.lakeMesh, parsed.lakeData);
    }
    this.walkPreviews?.clearSites(parsed.treeItems);
    const flowers = garden ? buildFlowerGarden(root, parsed) : undefined;
    const treehouse = garden ? buildTreehouse(parsed) : undefined;
    if (treehouse) {
      root.add(treehouse.site);
      this.anchors.set("treehouse", treehouse.anchor);
      this.poiObjects.push(treehouse.site);
    }
    let atmosphere: ReturnType<typeof mountainAir> | undefined;
    if (garden) {
      raiseMountains(root, parsed.treeItems);
      plantBorders(root, parsed);
      this.anchors.set("tide_eye", new THREE.Vector3(-3, 85, -86));
      const polar = this.anchors.get("polar_world");
      if (polar) polar.y += 7;
      this.streamTime = dressGarden(root, parsed.treeItems, this.tide);
      this.cable = buildCable(parsed);
      root.add(this.cable.site);
      this.poiObjects.push(this.cable.site);
      for (const station of this.cable.stations) {
        this.anchors.set(
          station.userData.poiId,
          station.position.clone().add(new THREE.Vector3(0, 13, 0)),
        );
      }
      for (const { id, group, anchor } of buildRidge(parsed, this.deckRail)) {
        root.add(group);
        this.poiObjects.push(group);
        this.anchors.set(id, anchor);
      }
      const trackLights: THREE.Vector3[] = [];
      for (const id of ["zipline", "alpine_slide"] as const) {
        const ride = buildDescent(id, parsed);
        this.descents.set(id, ride);
        root.add(ride.group);
        trackLights.push(...ride.lights);
        this.poiObjects.push(ride.group);
        this.anchors.set(
          id,
          ride.anchor.clone().add(new THREE.Vector3(0, 4, 0)),
        );
      }
      atmosphere = mountainAir(
        this.scene,
        trackLights,
        parsed.propItems,
        this.deckRail,
      );
      this.kitty = buildKitty();
      root.add(this.kitty.site);
      this.poiObjects.push(this.kitty.site);
      this.anchors.set("kitty", this.kitty.anchor);
      this.lighthouse = buildLighthouse(parsed);
      root.add(this.lighthouse.site);
      this.anchors.set("lighthouse", this.lighthouse.anchor);
      this.poiObjects.push(this.lighthouse.site);
      this.balloon = buildBalloon(parsed);
      root.add(this.balloon.site);
      this.anchors.set("balloon", this.balloon.anchor);
      this.poiObjects.push(this.balloon.site);
    }
    if (flowers) {
      this.ferris = flowers.ferris;
      root.add(flowers.site);
      this.anchors.set("flower_wheel", flowers.anchor);
      this.poiObjects.push(flowers.site);
    }
    const delta = garden ? watershed(root) : undefined;
    const reef = garden
      ? crossing(root, parsed.trackPoints, parsed.stationPos)
      : undefined;
    if (garden)
      districts(
        root,
        relief(root, parsed.trackPoints),
        parsed.trackPoints,
        parsed.stationPos,
      );
    if (garden) this.sky = sky(this.scene, root);
    const animateLife = this.sky ? life(this.scene, root, this.sky, this.water?.ducks) : undefined;
    if (garden)
      this.crowds = attendance(
        this.config.facilities.filter((f) => this.anchors.has(f.id)),
        this.anchors,
      );
    const waiting = this.crowds
      ? queues(root, this.anchors, this.crowds, parsed.trackPoints)
      : undefined;
    const gardenRides = garden
      ? animateGardenRides(root, this.poiObjects)
      : undefined;
    this.updateRides = (time, dt) => {
      this.crowds?.update(dt, this.scene.userData);
      waiting?.(
        time,
        this.sky?.weather === 1,
        this.scene.userData.lightMode === "night",
      );
      gardenRides?.(time, dt);
      animateLife?.(time);
      reef?.(this.reducedMotion.matches ? 0 : time);
      delta?.(time, this.reducedMotion.matches);
      flowers?.update(time, dt, this.scene.userData.lightMode === "night");
      this.kitty?.update(time, this.train?.engine.position);
      atmosphere?.(time);
      treehouse?.update(
        this.reducedMotion.matches ? 0 : time,
        this.scene.userData.lightMode === "night",
        this.train?.engine.position,
        this.sky?.weather,
      );
      for (const ride of this.descents.values()) ride.update(dt);
      this.cable?.update(dt);
      this.lighthouse?.update(
        time,
        dt,
        this.train?.engine.position,
        this.scene.userData.lightMode === "night",
        this.reducedMotion.matches,
      );
      this.balloon?.update(time, dt);
      animateKarts?.(time);
      this.walkPreviews?.update(this.camera.position, time, dt);
    };
    const probeItem = pickBroadTree(parsed.treeItems);
    this.probe = new THREE.Vector3(
      probeItem[1],
      probeItem[2] - 0.1,
      probeItem[3],
    );
    let items = parsed.treeItems;
    const library = await trees;
    if (library) {
      this.treeLibrary = library;
      this.treeLod = buildLodTrees(
        this.scene,
        [...planTrees(parsed.treeItems), ...venueTrees(root)],
        library,
      );
      items = [];
    }
    this.trees = buildInstances(this.scene, items, parsed.propItems);
    if (garden) {
      this.updateRides?.(0, 0);
      if (quality !== "low")
        this.galleryProbe = reflectGallery(this.scene, this.renderer);
    }
    if (garden)
      this.expedition = expedition(this, root, this.anchors, () =>
        this.hooks.onPick(null),
      );
    this.labelsDirty = true;
    for (const el of document.querySelectorAll(
      ".topbar, #legend, #detail, .zoom-ctl, .exp-dock",
    )) {
      this.labelLayout.observe(el);
    }
    buildLabels(this.scene, this.config, this.anchors, this.labels, {
      onPick: (id, fromLabel) => this.hooks.onPick(id, fromLabel),
      onHover: (id) => this.setHover(id),
      waitMinutes: (id) => this.crowds?.byId.get(id)?.minutes,
      onEnter: (id) => this.hooks.onEnter?.(id),
    });

    const trainStations = this.config.stations.filter((s) =>
      parsed.stationPos.has(s.id),
    );
    if (parsed.trackPoints.length > 6) {
      const t = new Train(
        this.scene,
        parsed.trackPoints,
        trainStations,
        parsed.stationPos,
        {
          onState: (state) => this.hooks.onTrainState(state),
        },
      );
      (this as { train: Train | null }).train = t;
    }
  }

  /** 加载树木资产库；失败时返回 null，由调用方回退到程序化低模。 */
  private async loadTrees(): Promise<Awaited<
    ReturnType<typeof loadTreeLibrary>
  > | null> {
    const query = new URLSearchParams(location.search);
    try {
      const manifest = (await fetch(`${this.baseUrl}trees/manifest.json`).then(
        (r) => {
          if (!r.ok) throw new Error(`manifest ${r.status}`);
          return r.json();
        },
      )) as TreeManifest;
      const variants = Math.max(1, Number(query.get("treeVariants") ?? 3));
      return await loadTreeLibrary(
        this.baseUrl,
        `${this.baseUrl}${this.config.assets.draco}`,
        manifest,
        variants,
      );
    } catch (error) {
      console.warn("树木资产加载失败，回退到程序化低模：", error);
      return null;
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (ev) => {
      this.downPos = { x: ev.clientX, y: ev.clientY };
    });
    dom.addEventListener("pointerup", (ev) => {
      if (!this.downPos || !this.active) return;
      const moved = Math.hypot(
        ev.clientX - this.downPos.x,
        ev.clientY - this.downPos.y,
      );
      this.downPos = null;
      if (this.expedition?.active || moved > 6 || this.isRiding()) return;
      const id = this.pickAt(ev.clientX, ev.clientY);
      if (id === "kitty") {
        this.petKitty();
        if (this.selectedId === id) return;
      }
      this.hooks.onPick(id, false);
    });
    dom.addEventListener("pointermove", (ev) => {
      if (this.hoverRaf) return;
      const cx = ev.clientX;
      const cy = ev.clientY;
      this.hoverRaf = requestAnimationFrame(() => {
        this.hoverRaf = 0;
        if (this.expedition?.active || !this.active || this.isRiding()) return;
        const id = this.pickAt(cx, cy);
        this.setHover(id);
      });
    });
    dom.addEventListener("pointerleave", () => this.setHover(null));
    window.addEventListener("resize", this.onResize);
  }

  private onResize = (): void => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    if (
      garden &&
      !this.tween &&
      !this.isRiding() &&
      this.camera.position.distanceTo(overviewPose(this.container).pos) < 0.1
    ) {
      this.camera.position.copy(overviewPose(this.container).pos);
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelsDirty = true;
    this.labelRenderer.setSize(w, h);
  };

  private pickAt(clientX: number, clientY: number): string | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.poiObjects, true);
    if (garden) {
      const district = landmark(
        this.raycaster.ray,
        hits[0]?.distance ?? Infinity,
      );
      if (district) return district;
    }
    if (!hits.length) return null;
    // Birds and perches can be added after the map has registered its POIs.
    for (
      let obj: THREE.Object3D | null = hits[0].object;
      obj;
      obj = obj.parent
    ) {
      if (obj.userData.poiId) return obj.userData.poiId;
    }
    return null;
  }

  private setHover(id: string | null): void {
    if (this.hoverId === id) return;
    if (this.hoverId)
      this.labels.get(this.hoverId)?.el.classList.remove("hover");
    this.hoverId = id;
    if (id) this.labels.get(id)?.el.classList.add("hover");
    this.renderer.domElement.style.cursor = id ? "pointer" : "";
    this.hooks.onHover?.(id);
  }

  // ---- 对外交互 ----
  isRiding(): boolean {
    return !!this.scenicRide || !!this.train?.getState().riding;
  }

  exploreTreehouse(): void {
    if (!garden || this.scenicRide) return;
    if (this.isRiding()) this.stopRide();
    this.cancelTween();
    this.controls.enabled = false;
    this.setHover(null);
    this.setSelected(null);
    this.scenicRide = walkTree(
      this.camera,
      this.renderer.domElement,
      this.scene,
      () => this.stopRide(),
    );
  }

  walkRidge(start: string): void {
    if (!this.cable || this.scenicRide) return;
    if (this.isRiding()) this.stopRide();
    this.cancelTween();
    this.controls.enabled = false;
    this.setHover(null);
    this.setSelected(null);
    this.scenicRide = rideScenic(
      ridgeWalk(start, this.deckRail),
      this.camera,
      this.renderer.domElement,
      this.scene,
      () => this.stopRide(),
      (station) => {
        this.stopRide();
        this.boardScenicRide(station);
      },
    );
  }

  boardWheel(): void {
    this.boardScenicRide("flower_wheel");
  }

  boardScenicRide(
    id:
      | "tide_eye"
      | "lighthouse"
      | "flower_wheel"
      | "balloon"
      | "cable_west"
      | "cable_east"
      | "zipline"
      | "alpine_slide",
  ): void {
    const ride =
      id === "tide_eye"
        ? tideTour(() => this.tide.play())
        : id === "lighthouse"
          ? this.lighthouse
          : isDescent(id)
            ? this.descents.get(id)
            : id.startsWith("cable_")
              ? this.cable
              : id === "balloon"
                ? this.balloon
                : this.ferris;
    if (!ride || this.scenicRide) return;
    if (this.isRiding()) this.stopRide();
    this.cancelTween();
    this.controls.enabled = false;
    this.setHover(null);
    this.setSelected(null);
    if ("eastbound" in ride) ride.eastbound = id === "cable_west";
    this.scenicRide = rideScenic(
      ride,
      this.camera,
      this.renderer.domElement,
      this.scene,
      () => this.stopRide(),
      (station) => {
        this.stopRide();
        if (isDescent(station)) this.boardScenicRide(station);
        else this.walkRidge(station);
      },
    );
  }

  startRide(approach?: "treehouse" | "reef"): void {
    if (this.scenicRide) this.stopRide();
    this.cancelTween();
    this.controls.enabled = false;
    this.setSelected(null);
    this.container.classList.add("riding");
    this.train?.start(
      approach === "treehouse"
        ? treeGate
        : approach === "reef"
          ? new THREE.Vector3(-180, -8, -42)
          : undefined,
    );
  }

  stopRide(): void {
    if (this.scenicRide) {
      this.scenicRide.dispose();
      this.scenicRide = undefined;
      const overview = overviewPose(this.container);
      this.camera.position.copy(overview.pos);
      this.controls.target.copy(overview.target);
      this.camera.fov = 26;
      this.camera.updateProjectionMatrix();
      this.controls.enabled = true;
      this.controls.update();
      this.labelsDirty = true;
      return;
    }
    this.train?.stop();
    this.controls.enabled = true;
    this.container.classList.remove("riding");
    const state = this.train?.getState();
    if (state && state.view === "fp") {
      // 保持小火车当前视角，交由后续聚焦镜头接管
    }
  }

  toggleNonstop(): void {
    this.train?.toggleNonstop();
  }

  continueRide(): void {
    this.train?.continueRide();
  }

  toggleRideView(): void {
    this.train?.toggleView();
  }

  select(id: string | null): void {
    if (garden && id) audio.ensure();
    this.setSelected(id);
  }

  private setSelected(id: string | null): void {
    this.labelsDirty = true;
    this.selectedId = id;
    if (garden && !this.expedition?.active) {
      if (id) audio.districtSound(districtIndex.get(id) ?? 0);
      else audio.stopAmbience();
    }
    for (const [fid, l] of this.labels)
      l.el.classList.toggle("active", fid === id);
    if (!id) {
      this.selectRing.visible = false;
      return;
    }
    const anchor = this.anchors.get(id);
    const f = this.facilities.get(id);
    if (!anchor) return;
    this.selectRing.visible =
      id !== "tide_eye" &&
      id !== "lighthouse" &&
      id !== "kitty" &&
      id !== "treehouse" &&
      !isDescent(id) &&
      !id.startsWith("ridge_") &&
      !id.startsWith("cable_") &&
      id !== "kids_driving_school" &&
      id !== "fossil_dig";
    const r =
      id === "savanna"
        ? garden
          ? 15
          : 7
        : Math.max(9, Math.min(22, (f?.viewDistance ?? 70) * 0.17));
    // 湖的标签锚点偏离湖心，沿水岸内侧标记实际范围。
    const lake = id === "center_lake" && this.water?.lake;
    this.selectRing.geometry = lake ? this.lakeRing : this.facilityRing;
    if (lake) {
      this.selectRing.position.set(lake.cx, 0.1, lake.cz);
      this.selectRing.scale.set(lake.rx * 0.975, lake.rz * 0.975, 1);
    } else {
      this.selectRing.position.set(anchor.x, garden ? 0.35 : 1.1, anchor.z);
      this.selectRing.scale.setScalar(r);
    }
    this.selectRingMat.color.set(
      this.config.categories[f?.category ?? ""]?.color ?? "#ffd166",
    );
  }

  /** 聚焦到设施：依据设施相对园区中心的方向选择机位，镜头从外侧看向园区 */
  focusFacility(id: string): void {
    const anchor = this.anchors.get(id);
    const f = this.facilities.get(id);
    if (!anchor) return;
    const compact = garden && this.container.clientWidth <= 820;
    const { pos, target } = focusPose({
      id,
      anchor,
      viewDistance: f?.viewDistance,
      compact,
      aspect: this.camera.aspect,
    });
    const tideView =
      garden &&
      (id === "ocean_wonder" || id === "tide_eye" || id === "polar_world");
    this.flyTo(
      pos,
      target,
      1.2,
      40,
      tideView ? () => this.tide.play() : undefined,
    );
  }

  resetView(): void {
    const ov = overviewPose(this.container);
    if (this.isRiding()) this.stopRide();
    this.flyTo(ov.pos, ov.target, 1.1, garden ? 26 : 40);
  }

  /** 缩放按钮：沿视线方向推拉镜头 */
  zoomBy(factor: number): void {
    if (this.isRiding()) return;
    if (this.tween) this.cancelTween();
    zoomCamera(
      this.camera,
      this.controls.target,
      this.controls.minDistance,
      this.controls.maxDistance,
      factor,
    );
    this.controls.update();
  }

  private flyTo(
    pos: THREE.Vector3,
    target: THREE.Vector3,
    dur = 1.1,
    toFov = 40,
    done?: () => void,
  ): void {
    this.controls.enabled = false;
    this.tween = {
      t: 0,
      dur,
      fromPos: this.camera.position.clone(),
      toPos: pos,
      fromTarget: this.controls.target.clone(),
      toTarget: target,
      fromFov: this.camera.fov,
      toFov,
      done,
    };
  }

  private cancelTween(): void {
    this.tween = null;
    this.controls.enabled = true;
  }

  setActive(active: boolean): void {
    this.active = active;
    if (active) {
      this.controls.enabled = !this.isRiding();
      this.clock.getDelta();
    }
  }

  // ---- 帧循环 ----
  private animate = (): void => {
    this.raf = requestAnimationFrame(this.animate);
    if (!this.active) return;
    const elapsed = this.clock.getDelta();
    const dt = Math.min(elapsed, 0.05);
    if (this.resolution && this.time > 3 && !document.hidden) {
      const ratio = this.resolution(elapsed);
      if (this.renderer.getPixelRatio() !== ratio)
        this.renderer.setPixelRatio(ratio);
    }
    this.time += dt;
    this.updateRides?.(this.time, dt);
    if (this.streamTime) this.streamTime.value = this.reducedMotion.matches ? 0 : this.time;

    if (this.tween) {
      const tw = this.tween;
      tw.t += dt / tw.dur;
      const k = easeInOut(Math.min(1, tw.t));
      this.camera.position.lerpVectors(tw.fromPos, tw.toPos, k);
      this.controls.target.lerpVectors(tw.fromTarget, tw.toTarget, k);
      this.camera.fov = tw.fromFov + (tw.toFov - tw.fromFov) * k;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.controls.target);
      if (tw.t >= 1) {
        this.tween = null;
        this.controls.enabled = !this.isRiding();
        tw.done?.();
      }
    }

    const riding = this.isRiding();
    this.train?.update(dt, this.camera);
    this.scenicRide?.update(dt);
    if (this.expedition?.locked) this.controls.enabled = false;
    else if (!riding && !this.tween) {
      this.controls.enabled = true;
      this.controls.update();
    }

    if (garden && this.selectedId && !this.expedition?.active) audio.update(dt);
    this.expedition?.update(dt);
    if (garden) this.tide.update(this.scene.userData.lightMode === "night");
    this.sky?.update(this.time, this.tide.phase.value);
    if (garden)
      this.water?.lighting(
        this.scene.userData.lightMode,
        this.sky?.weather === 1,
        this.galleryProbe?.texture,
      );
    this.water?.update(this.time, dt, this.tide.phase.value);
    if (this.clouds) this.clouds.rotation.y += dt * 0.006;
    if (this.selectRing.visible) {
      this.selectRingMat.opacity = 0.72 + Math.sin(this.time * 3.2) * 0.2;
    }
    this.trees?.update(
      riding ? 0 : this.camera.position.distanceTo(this.controls.target),
    );
    this.treeLod?.update(this.camera);
    this.renderer.render(this.scene, this.camera);
    if (this.selectedId && garden && this.time >= this.nextPreview) {
      this.nextPreview = this.time + 0.2;
      const preview = document.querySelector<HTMLCanvasElement>(
        "#detail.open #livePreview",
      );
      const source = this.renderer.domElement;
      if (preview && preview.offsetWidth) {
        const width = Math.min(source.width, source.height * 2),
          height = width / 2;
        preview
          .getContext("2d")
          ?.drawImage(
            source,
            (source.width - width) / 2,
            (source.height - height) / 2,
            width,
            height,
            0,
            0,
            320,
            160,
          );
      }
    }
    // Map anchors are static. Camera matrices have already been updated by WebGLRenderer.
    if (
      this.labelsDirty ||
      !this.camera.matrixWorld.equals(this.lastView) ||
      !this.camera.projectionMatrix.equals(this.lastProjection)
    ) {
      this.lastView.copy(this.camera.matrixWorld);
      this.lastProjection.copy(this.camera.projectionMatrix);
      this.labelsDirty = false;
      this.labelRenderer.render(this.scene, this.camera);
      this.updateLabelLod();
    }
  };

  private filteredPlaces: Set<string> | null = null;

  filterLabels(ids: Set<string> | null): void {
    this.filteredPlaces = ids;
    this.labelsDirty = true;
  }

  private updateLabelLod(): void {
    updateLabelLod({
      filteredPlaces: this.filteredPlaces,
      labels: this.labels,
      distance: this.camera.position.distanceTo(this.controls.target),
      selectedId: this.selectedId,
      camera: this.camera,
      proj: this.proj,
      container: this.container,
    });
  }

  dispose(): void {
    this.expedition?.dispose();
    this.labelLayout.disconnect();
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.scenicRide?.dispose();
    this.walkPreviews?.dispose();
    this.galleryProbe?.dispose();
    this.trees?.dispose();
    this.treeLod?.dispose();
    this.treeLibrary?.dispose();
    this.lakeRing.dispose();
    if (this.facilityRing !== this.lakeRing) this.facilityRing.dispose();
    this.selectRingMat.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
