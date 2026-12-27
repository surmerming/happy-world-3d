import {installTheaters} from "../garden/venues";
import { pixelRatio, quality } from "../../core/quality";
import { garden, dressGarden, animateGardenRides, reflectGallery } from "../garden";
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
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.5, garden ? 4500 : 2200);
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
  private readonly selectRing: THREE.Mesh;
  private readonly selectRingMat: THREE.MeshBasicMaterial;
  readonly setSunset: (evening: boolean) => void;
  private trees?: ReturnType<typeof buildInstances>;
  private water: WaterHandle | null = null;
  private clouds: THREE.Group | null = null;
  private tween: Tween | null = null;
  private labelsDirty = true;
  private readonly lastView = new THREE.Matrix4();
  private readonly lastProjection = new THREE.Matrix4();
  private selectedId: string | null = null;
  private hoverId: string | null = null;
  private active = true;
  private time = 0;
  private raf = 0;
  private downPos: { x: number; y: number } | null = null;
  private updateRides?: (time: number, dt: number) => void;
  private galleryProbe?: THREE.WebGLCubeRenderTarget;
  private streamTime?: { value: number };
  private hoverRaf = 0;
  private readonly proj = new THREE.Vector3();

  constructor(container: HTMLElement, config: ParkConfig, baseUrl: string, hooks: SceneHooks) {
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
    this.camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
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
    this.selectRing = new THREE.Mesh(new THREE.RingGeometry(garden ? 0.968 : 0.84, 1.0, 72), this.selectRingMat);
    this.selectRing.rotation.x = -Math.PI / 2;
    this.selectRing.visible = false;
    this.selectRing.renderOrder = 4;
    this.scene.add(this.selectRing);

    this.setSunset = setupLights(this.scene);
    if (garden) this.scene.background = new THREE.Color(0xfff8e7);
    this.bindEvents();
    this.raf = requestAnimationFrame(this.animate);
  }

  /** 加载外围 GLB 并解析约定对象；返回 train 是否就绪 */
  async load(): Promise<void> {
    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath(`${this.baseUrl}${this.config.assets.draco}`);
    loader.setDRACOLoader(draco);
    const gltf = await loader.loadAsync(`${this.baseUrl}${this.config.assets.exterior}`).then(async result=>{
      if(garden) await installTheaters(result.scene,loader,this.config,this.baseUrl);
      return result;
    }).finally(() => draco.dispose());
    const root = gltf.scene;
    this.scene.add(root);
    root.updateMatrixWorld(true);

    const parsed = parseExterior(root, this.poiObjects, this.anchors);
    if (parsed.lakeMesh && parsed.lakeData && parsed.lakeData.rx) {
      this.water = createLakeWater(parsed.lakeMesh, parsed.lakeData);
    }
    if (garden) {
      this.streamTime = dressGarden(root, parsed.treeItems);
      this.updateRides = animateGardenRides(root, this.poiObjects);
    }
    this.trees = buildInstances(this.scene, parsed.treeItems, parsed.propItems);
    if (garden) {
      this.updateRides?.(0, 0);
      if (quality !== "low") this.galleryProbe = reflectGallery(this.scene, this.renderer);
    }
    this.labelsDirty = true;
    buildLabels(this.scene, this.config, this.anchors, this.labels, {
      onPick: (id, fromLabel) => this.hooks.onPick(id, fromLabel),
      onHover: (id) => this.setHover(id),
      onEnter: (id) => this.hooks.onEnter?.(id),
    });

    const trainStations = this.config.stations.filter((s) => parsed.stationPos.has(s.id));
    if (parsed.trackPoints.length > 6) {
      const t = new Train(this.scene, parsed.trackPoints, trainStations, parsed.stationPos, {
        onState: (state) => this.hooks.onTrainState(state),
      });
      (this as { train: Train | null }).train = t;
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", (ev) => {
      this.downPos = { x: ev.clientX, y: ev.clientY };
    });
    dom.addEventListener("pointerup", (ev) => {
      if (!this.downPos || !this.active) return;
      const moved = Math.hypot(ev.clientX - this.downPos.x, ev.clientY - this.downPos.y);
      this.downPos = null;
      if (moved > 6 || this.train?.getState().riding) return;
      const id = this.pickAt(ev.clientX, ev.clientY);
      this.hooks.onPick(id, false);
    });
    dom.addEventListener("pointermove", (ev) => {
      if (this.hoverRaf) return;
      const cx = ev.clientX;
      const cy = ev.clientY;
      this.hoverRaf = requestAnimationFrame(() => {
        this.hoverRaf = 0;
        if (!this.active || this.train?.getState().riding) return;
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
    if (garden && !this.tween && !this.isRiding() && this.camera.position.distanceTo(overviewPose(this.container).pos) < 0.1) {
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
    this.pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.poiObjects, true);
    if (!hits.length) return null;
    return (hits[0].object.userData.poiId as string) ?? null;
  }

  private setHover(id: string | null): void {
    if (this.hoverId === id) return;
    if (this.hoverId) this.labels.get(this.hoverId)?.el.classList.remove("hover");
    this.hoverId = id;
    if (id) this.labels.get(id)?.el.classList.add("hover");
    this.renderer.domElement.style.cursor = id ? "pointer" : "";
    this.hooks.onHover?.(id);
  }

  // ---- 对外交互 ----
  isRiding(): boolean {
    return !!this.train?.getState().riding;
  }

  startRide(): void {
    this.cancelTween();
    this.controls.enabled = false;
    this.setSelected(null);
    this.container.classList.add("riding");
    this.train?.start();
  }

  stopRide(): void {
    this.train?.stop();
    this.controls.enabled = true;
    this.container.classList.remove("riding");
    const state = this.train?.getState();
    if (state && state.view === "fp") {
      // 保持小火车当前视角，交由后续聚焦镜头接管
    }
  }

  continueRide(): void {
    this.train?.continueRide();
  }

  toggleRideView(): void {
    this.train?.toggleView();
  }

  select(id: string | null): void {
    this.setSelected(id);
  }

  private setSelected(id: string | null): void {
    this.labelsDirty = true;
    this.selectedId = id;
    for (const [fid, l] of this.labels) l.el.classList.toggle("active", fid === id);
    if (!id) {
      this.selectRing.visible = false;
      return;
    }
    const anchor = this.anchors.get(id);
    const f = this.facilities.get(id);
    if (!anchor) return;
    this.selectRing.visible = true;
    const r = Math.max(9, Math.min(22, (f?.viewDistance ?? 70) * 0.17));
    this.selectRing.position.set(anchor.x, garden ? 0.35 : 1.1, anchor.z);
    this.selectRing.scale.setScalar(r);
    this.selectRingMat.color.set(this.config.categories[f?.category ?? ""]?.color ?? "#ffd166");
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
    this.flyTo(pos, target, 1.2);
  }

  resetView(): void {
    const ov = overviewPose(this.container);
    if (this.isRiding()) this.stopRide();
    this.flyTo(ov.pos, ov.target, 1.1, garden ? 26 : 40);
  }

  /** 缩放按钮：沿视线方向推拉镜头 */
  zoomBy(factor: number): void {
    if (this.train?.getState().riding) return;
    if (this.tween) this.cancelTween();
    zoomCamera(this.camera, this.controls.target, this.controls.minDistance, this.controls.maxDistance, factor);
    this.controls.update();
  }

  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, dur = 1.1, toFov = 40, done?: () => void): void {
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
      this.controls.enabled = !this.train?.getState().riding;
      this.clock.getDelta();
    }
  }

  // ---- 帧循环 ----
  private animate = (): void => {
    this.raf = requestAnimationFrame(this.animate);
    if (!this.active) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.updateRides?.(this.time, dt);
    if (this.streamTime) this.streamTime.value = this.time;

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
        this.controls.enabled = !this.train?.getState().riding;
        tw.done?.();
      }
    }

    const riding = this.train?.getState().riding ?? false;
    this.train?.update(dt, this.camera);
    if (!riding && !this.tween) {
      this.controls.enabled = true;
      this.controls.update();
    }

    this.water?.update(this.time, dt);
    if (this.clouds) this.clouds.rotation.y += dt * 0.006;
    if (this.selectRing.visible) {
      this.selectRing.rotation.z += dt * 0.5;
      this.selectRingMat.opacity = 0.72 + Math.sin(this.time * 3.2) * 0.2;
    }
    this.trees?.update(riding ? 0 : this.camera.position.distanceTo(this.controls.target));
    this.renderer.render(this.scene, this.camera);
    // Map anchors are static. Camera matrices have already been updated by WebGLRenderer.
    if (
      this.labelsDirty ||
      !this.camera.matrixWorld.equals(this.lastView) ||
      !this.camera.projectionMatrix.equals(this.lastProjection)
    ) {
      this.lastView.copy(this.camera.matrixWorld);
      this.lastProjection.copy(this.camera.projectionMatrix);
      this.labelsDirty = false;
      this.updateLabelLod();
      this.labelRenderer.render(this.scene, this.camera);
    }
  };

  private updateLabelLod(): void {
    updateLabelLod({
      labels: this.labels,
      selectedId: this.selectedId,
      camera: this.camera,
      proj: this.proj,
      container: this.container,
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    this.galleryProbe?.dispose();
    this.trees?.dispose();
    this.controls.dispose();
    this.renderer.dispose();
  }
}
