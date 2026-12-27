import { addAwnings, neighborhood } from "../world/garden/venues";
import { pixelRatio } from "../core/quality";
/* 设施内部场景壳：异步加载 assets/interiors/*.glb，按 kind 分发到影院 / 乘骑 / 演出 / 步行控制器，
   退出时完整释放显存、纹理与 DOM。 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import {
  disposeObject,
  type InteriorContext,
  type InteriorController,
} from "./common";
import { setupInteriorEnvironment } from "./environment";
import { CinemaController } from "./cinema";
import { RideController } from "./ride";
import { ShowController } from "./show";
import { WalkController } from "./walk";
import type { InteriorConfig } from "../core/types";

export interface InteriorHooks {
  garden?: { scene: THREE.Scene; camera: THREE.PerspectiveCamera };
  onExit: () => void;
}

const esc = (s: string) =>
  s.replace(
    /[&<>"]/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string,
  );

export class InteriorScene {
  private readonly layer: HTMLElement;
  private readonly config: InteriorConfig;
  private readonly baseUrl: string;
  private readonly dracoBase: string;
  private readonly hooks: InteriorHooks;

  private root: HTMLElement | null = null;
  private content: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controller: InteriorController | null = null;
  private clock = new THREE.Clock();
  private raf = 0;
  private time = 0;
  private disposed = false;
  private backdrop?: THREE.Group;
  private approach?: THREE.PerspectiveCamera;
  private firstFrame = 0;
  private exited = false;

  constructor(
    layer: HTMLElement,
    config: InteriorConfig,
    baseUrl: string,
    dracoBase: string,
    hooks: InteriorHooks,
  ) {
    this.layer = layer;
    this.config = config;
    this.baseUrl = baseUrl;
    this.dracoBase = dracoBase;
    this.hooks = hooks;
  }

  async enter(): Promise<void> {
    const cfg = this.config;
    const kind = cfg.kind ?? "cinema";
    const title = cfg.title ?? "内部场景";
    const root = document.createElement("div");
    root.className = "interior-root";
    if (this.hooks.garden && /(_theater|river_rafting)\.glb$/.test(cfg.glb))
      root.classList.add("garden-entry");
    root.innerHTML = `
      <div class="interior-canvas-host"></div>
      <div class="interior-ui">
        <header class="interior-topbar">
          <div class="interior-title">
            <span class="interior-badge">${esc(cfg.badge ?? "PLAY")}</span>
            <div><b>${esc(title)}</b><i>${esc(cfg.titleEn ?? "")}</i></div>
          </div>
          <button type="button" class="interior-exit" data-interior-exit>${kind === "cinema" ? "退出影院" : kind === "walk" ? "离开这里" : "结束并离开"}</button>
        </header>
        <div class="interior-content"></div>
      </div>
      <div class="interior-loading"><span class="spinner"></span><p>正在进入${esc(title)}…</p></div>`;
    this.root = root;
    this.layer.appendChild(root);
    root
      .querySelector<HTMLButtonElement>("[data-interior-exit]")
      ?.addEventListener("click", () => this.exit());

    try {
      const loader = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath(this.dracoBase);
      loader.setDRACOLoader(draco);
      const gltf = await loader
        .loadAsync(`${this.baseUrl}${cfg.glb}`)
        .finally(() => draco.dispose());
      if (this.disposed) {
        disposeObject(gltf.scene);
        return;
      }
      const glb = gltf.scene;
      const canvasHost = root.querySelector(
        ".interior-canvas-host",
      ) as HTMLElement;
      this.content = root.querySelector(".interior-content") as HTMLElement;

      const w = this.layer.clientWidth || window.innerWidth;
      const h = this.layer.clientHeight || window.innerHeight;
      this.scene = new THREE.Scene();
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
      });
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(w, h);
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      canvasHost.appendChild(this.renderer.domElement);
      this.camera = new THREE.PerspectiveCamera(60, w / h, 0.08, 320);
      this.scene.add(glb);
      glb.updateMatrixWorld(true);

      const id = cfg.glb.split("/").pop()!.replace(".glb", "");
      this.backdrop =
        this.hooks.garden && neighborhood(this.hooks.garden.scene, id);
      if (this.backdrop) {
        root.classList.add("garden-venue");
        this.scene.add(this.backdrop);
        addAwnings(glb, id);
        const from = this.hooks.garden?.camera;
        if (from && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const eye = from.position
            .clone()
            .multiply(this.backdrop.scale)
            .add(this.backdrop.position);
          const aim = from.getWorldDirection(new THREE.Vector3());
          if (
            eye.length() < 590 &&
            eye.y > 22 &&
            eye.clone().normalize().dot(aim) < -0.88
          ) {
            this.approach = from.clone();
            this.approach.position.copy(eye);
            this.approach.near = 0.15;
            this.approach.far = 800;
            this.approach.updateProjectionMatrix();
          }
        }
        const ground = glb.getObjectByName("ENV__raft_ground");
        if (ground) ground.visible = false;
      }
      setupInteriorEnvironment(
        this.scene,
        this.renderer,
        glb,
        cfg,
        !!this.backdrop,
      );

      this.controller =
        kind === "ride"
          ? new RideController()
          : kind === "show"
            ? new ShowController()
            : kind === "walk"
              ? new WalkController()
              : new CinemaController();
      const ctx: InteriorContext = {
        root,
        content: this.content,
        scene: this.scene,
        camera: this.camera,
        renderer: this.renderer,
        glb,
        cfg,
        baseUrl: this.baseUrl,
        exit: () => this.exit(),
      };
      await this.controller.mount(ctx);
      if (this.disposed) return;
      root.querySelector(".interior-loading")?.remove();
      this.clock.getDelta();
      this.raf = requestAnimationFrame(this.animate);
      window.addEventListener("resize", this.onResize);
    } catch (err) {
      if (!this.disposed) {
        root.remove();
        this.root = null;
      }
      throw err;
    }
  }

  private onResize = (): void => {
    if (!this.renderer || !this.camera || !this.root) return;
    const w = this.layer.clientWidth || window.innerWidth;
    const h = this.layer.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.controller?.resize?.(w, h);
  };

  private animate = (): void => {
    if (this.disposed || !this.renderer || !this.scene || !this.camera) return;
    this.raf = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.controller?.update(dt, this.time);
    let view = this.camera;
    if (!this.firstFrame) this.firstFrame = performance.now();
    if (this.approach) {
      const t = THREE.MathUtils.smootherstep(
        performance.now() - this.firstFrame,
        0,
        840,
      );
      const from = this.approach;
      if (t < 1) {
        view = this.camera.clone();
        view.far = from.far;
        view.position.lerp(from.position, 1 - t);
        view.quaternion.slerp(from.quaternion, 1 - t);
        view.fov = THREE.MathUtils.lerp(from.fov, this.camera.fov, t);
        view.updateProjectionMatrix();
      } else this.approach = undefined;
    }
    // The long approach starts beyond the interior fog range. Shift both
    // planes with the camera so the stage stays visible throughout the move.
    const fog = this.scene.fog;
    const offset = view.position.distanceTo(this.camera.position);
    if (fog instanceof THREE.Fog && offset > 0) {
      fog.near += offset;
      fog.far += offset;
    }
    this.renderer.render(this.scene, view);
    if (fog instanceof THREE.Fog && offset > 0) {
      fog.near -= offset;
      fog.far -= offset;
    }
    if (this.firstFrame && !this.root?.classList.contains("rendered"))
      this.root?.classList.add("rendered");
  };

  exit(): void {
    if (this.exited) return;
    this.exited = true;
    this.dispose();
    this.hooks.onExit();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    try {
      this.controller?.dispose();
    } catch {
      /* ignore */
    }
    this.controller = null;
    if (this.scene) {
      if (this.scene.background instanceof THREE.Texture)
        this.scene.background.dispose();
      this.backdrop = undefined;
      disposeObject(this.scene);
      this.scene.clear();
      this.scene = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.root?.remove();
    this.root = null;
    this.content = null;
    this.camera = null;
  }
}
