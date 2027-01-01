import { tr } from "../../locale";
/* 5D 影院控制器：VideoTexture 银幕 + 动感座椅 + 水雾 + 5D 时间轴特效。 */
import * as THREE from "three";
import { easeInOut, type InteriorContext, type InteriorController } from "../common";
import { buildCinemaDom, fmtTime } from "./dom";
import { MistSystem } from "./mist";
import { activeMist, activeShake, buildEvents, type TimedEvent } from "./timeline";

type Phase = "loading" | "idle" | "seating" | "playing" | "paused" | "ended";

export class CinemaController implements InteriorController {
  private ctx!: InteriorContext;
  private effects = false;
  private immersive = false;
  private hideTimer = 0;
  private screenSize = new THREE.Vector3();
  private projection?: THREE.Mesh;
  private readonly fitFilm = () => {
    const video = this.video;
    if (!video?.videoWidth || !video.videoHeight || !this.projection) return;
    const scale = Math.min(this.screenSize.x / video.videoWidth, this.screenSize.y / video.videoHeight);
    this.projection.scale.set(video.videoWidth * scale, video.videoHeight * scale, 1);
  };
  private seats: THREE.Object3D | null = null;
  private video: HTMLVideoElement | null = null;
  private videoTexture: THREE.VideoTexture | null = null;
  private ambient: THREE.AmbientLight | null = null;
  private spill: THREE.PointLight | null = null;
  private warmLights: THREE.PointLight[] = [];
  private baseAmbient = 0.62;
  private baseSpill = 26;
  private entryPos = new THREE.Vector3();
  private entryLook = new THREE.Vector3();
  private seatPos = new THREE.Vector3();
  private seatLook = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private tween: { t: number; dur: number; fromPos: THREE.Vector3; toPos: THREE.Vector3; fromLook: THREE.Vector3; toLook: THREE.Vector3 } | null = null;
  private phase: Phase = "loading";
  private fired: boolean[] = [];
  private events: TimedEvent[] = [];
  private mist: MistSystem | null = null;
  private flashEl: HTMLElement | null = null;
  private flash: { start: number; dur: number; color: string } | null = null;
  private time = 0;
  private elIntro: HTMLElement | null = null;
  private elPlaybar: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;
  private elTime: HTMLElement | null = null;
  private elPlayBtn: HTMLButtonElement | null = null;

  private elEnd: HTMLElement | null = null;
  private readonly onEnded = () => {
    this.setImmersive(false);
    this.resetEffects();
    this.phase = "ended";
    this.updatePlaybarUi();
    if (this.elEnd) this.elEnd.hidden = false;
  };
  private readonly onPlayState = () => {
    if (!this.video || this.video.ended) return;
    if (this.video.paused) this.resetEffects();
    this.phase = this.video.paused ? "paused" : "playing";
    this.updatePlaybarUi();
    this.showReturn();
  };
  private readonly showReturn = () => {
    window.clearTimeout(this.hideTimer);
    this.ctx.root.classList.remove("cinema-quiet");
    if (this.immersive && !this.video?.paused) {
      this.hideTimer = window.setTimeout(() => this.ctx.root.classList.add("cinema-quiet"), 2600);
    }
  };
  private readonly onKey = (event: KeyboardEvent) => {
    if (!this.immersive || event.key !== "Escape") return;
    event.stopImmediatePropagation();
    if (!event.repeat) this.setImmersive(false);
  };
  private setImmersive(enabled: boolean): void {
    if (!this.video || enabled === this.immersive) return;
    this.immersive = enabled;
    this.resetEffects();
    this.ctx.root.classList.toggle("cinema-immersive", enabled);
    this.video.controls = enabled;
    // 在原生播放器里拖动进度后，跳过已经过去的闪光事件。
    if (!enabled) {
      const time = this.video.currentTime;
      this.fired = this.events.map(event => event.at <= time);
    }
    this.showReturn();
  }
  private readonly onClick = (ev: MouseEvent) => {
    const target = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!target) return;
    const act = target.dataset.act;
    if (act === "seat") this.startSeating();
    else if (act === "exit") this.ctx.exit();
    else if (act === "toggle") this.togglePlay();
    else if (act === "replay") this.replay();
    else if (act === "immerse" || act === "return") this.setImmersive(act === "immerse");
    else if (act === "effects") {
      this.effects = !this.effects;
      target.setAttribute("aria-pressed", String(this.effects));
      target.textContent = this.effects ? tr("动感开", "Motion on") : tr("动感关", "Motion off");
      this.resetEffects();
    }
  };
  mount(ctx: InteriorContext): void {
    this.ctx = ctx;
    const { scene, camera, glb, cfg, baseUrl } = ctx;
    scene.background = new THREE.Color(cfg.lighting === "cinema" ? "#090817" : cfg.bg ?? "#090817");

    glb.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshStandardMaterial;
      if (mat?.name?.includes("ParkGlow")) {
        mat.emissive = new THREE.Color(0xffe3a0);
        mat.emissiveIntensity = 1.25;
      }
    });

    this.ambient = new THREE.AmbientLight(0x8f93e0, this.baseAmbient);
    scene.add(this.ambient);
    const warmPositions: [number, number, number][] = [[0, 9.0, 2.5], [0, 9.0, -1.5], [-6.5, 8.6, 1.5], [6.5, 8.6, 1.5]];
    for (const p of warmPositions) {
      const pl = new THREE.PointLight(0xffcf8f, 70, 30, 1.8);
      pl.position.set(...p);
      scene.add(pl);
      this.warmLights.push(pl);
    }

    const screenObj = cfg.screen ? glb.getObjectByName(cfg.screen) : null;

    this.seats = (cfg.motion ? glb.getObjectByName(cfg.motion) : null) ?? null;
    const mistAnchor = new THREE.Vector3(0, 1, -6.5);
    const mistObj = cfg.mistAnchor ? glb.getObjectByName(cfg.mistAnchor) : null;
    if (mistObj) mistAnchor.copy(mistObj.getWorldPosition(new THREE.Vector3()));
    const screenCenter = new THREE.Vector3(0, 5, -9);
    if (screenObj instanceof THREE.Mesh) {
      const bounds = new THREE.Box3().setFromObject(screenObj);
      bounds.getSize(this.screenSize);
      bounds.getCenter(screenCenter);
      // 弧幕作为黑色遮幅，影片在弧幕最前沿的平面上等比放映，避免边缘变形。
      screenCenter.z = bounds.max.z + 0.01;
      screenObj.material = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide });
    }

    const camEntry = glb.getObjectByName(cfg.cameras.entry ?? "");
    const camSeat = glb.getObjectByName(cfg.cameras.seat ?? "");
    this.entryPos.copy(camEntry ? camEntry.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 3.3, 8.3));
    this.seatPos.copy(camSeat ? camSeat.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 2.3, 4.9));
    this.entryLook.copy(screenCenter);
    this.seatLook.copy(screenCenter);
    this.seatPos.y = screenCenter.y;
    this.camPos.copy(this.entryPos);
    this.camLook.copy(this.entryLook);
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);

    const video = document.createElement("video");
    video.src = `${baseUrl}${cfg.media ?? ""}`;
    video.preload = "auto";
    video.playsInline = true;
    video.crossOrigin = "anonymous";
    video.loop = false;
    this.video = video;
    this.videoTexture = new THREE.VideoTexture(video);
    this.videoTexture.colorSpace = THREE.SRGBColorSpace;

    this.videoTexture.minFilter = THREE.LinearFilter;
    this.videoTexture.magFilter = THREE.LinearFilter;
    if (screenObj) {
      const material = new THREE.MeshBasicMaterial({ map: this.videoTexture, toneMapped: false });
      this.projection = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
      this.projection.position.copy(screenCenter);
      scene.add(this.projection);
    }
    this.spill = new THREE.PointLight(0x9fd8ff, this.baseSpill, 42, 1.6);
    this.spill.position.set(0, 4.8, -5.2);
    scene.add(this.spill);

    this.mist = new MistSystem(scene);
    this.mist.build(mistAnchor);
    this.events = buildEvents(cfg.timeline);
    this.fired = this.events.map(() => false);

    video.addEventListener("ended", this.onEnded);
    video.addEventListener("play", this.onPlayState);
    video.addEventListener("pause", this.onPlayState);

    const dom = buildCinemaDom(ctx.content, cfg.film ?? { title: tr("深海奇遇", "Deep Sea Adventure"), titleEn: "THE DEEP SEA ADVENTURE", duration: 12 });
    this.flashEl = dom.flashEl;
    this.elIntro = dom.elIntro;
    this.elPlaybar = dom.elPlaybar;
    this.elProgress = dom.elProgress;
    this.elTime = dom.elTime;
    this.elPlayBtn = dom.elPlayBtn;
    video.className = "cinema-film";
    ctx.content.prepend(video);
    video.addEventListener("resize", this.fitFilm);
    video.addEventListener("loadedmetadata", this.fitFilm);
    ctx.content.addEventListener("pointermove", this.showReturn);
    ctx.content.addEventListener("pointerdown", this.showReturn);
    window.addEventListener("keydown", this.onKey, true);
    this.elEnd = dom.elEnd;
    ctx.content.addEventListener("click", this.onClick);

    this.phase = "idle";
  }

  private startSeating(): void {
    if (this.phase !== "idle") return;
    this.phase = "seating";
    if (this.elIntro) this.elIntro.classList.add("leaving");
    this.tween = {
      t: 0,
      dur: 1.25,
      fromPos: this.camPos.clone(),
      toPos: this.seatPos.clone(),
      fromLook: this.camLook.clone(),
      toLook: this.seatLook.clone(),
    };
  }

  private play(): void {
    // 浏览器拦截延迟播放时，让观众点击播放，避免自动静音。
    void this.video?.play().catch(() => {
      if (this.video?.paused) this.onPlayState();
    });
  }

  private resetEffects(): void {
    this.flash = null;
    if (this.flashEl) this.flashEl.style.opacity = "0";
    this.mist?.reset();
  }

  private togglePlay(): void {
    const video = this.video;
    if (!video) return;
    if (video.ended) this.replay();
    else if (video.paused) this.play();
    else video.pause();
  }

  private replay(): void {
    if (this.elEnd) this.elEnd.hidden = true;
    if (!this.video) return;
    this.video.currentTime = 0;
    this.fired = this.events.map(() => false);
    this.resetEffects();
    this.play();
  }

  private updatePlaybarUi(): void {
    const video = this.video;
    if (!video) return;
    if (this.elPlayBtn) this.elPlayBtn.textContent = video.paused ? tr("播放", "Play") : tr("暂停", "Pause");
  }

  private fireEvent(ev: TimedEvent): void {
    if (ev.type === "flash") {
      this.flash = { start: this.time, dur: ev.duration, color: ev.color ?? "#ffffff" };
      if (this.flashEl) {
        this.flashEl.style.background = `radial-gradient(circle at 50% 42%, ${ev.color ?? "#fff"} 0%, transparent 72%)`;
      }
    }
  }

  update(dt: number, _time: number): void {
    this.time += dt;
    const { camera } = this.ctx;
    const video = this.video;
    const vt = video?.currentTime ?? 0;

    const active = this.effects && !this.immersive && this.phase === "playing" && !video?.paused;
    if (this.phase === "playing" || this.phase === "paused") {
      for (let i = 0; i < this.events.length; i++) {
        if (!this.fired[i] && vt >= this.events[i].at) {
          this.fired[i] = true;
          if (active) this.fireEvent(this.events[i]);
        }
      }
    }

    let entryWeight = this.phase === "idle" ? 1 : 0;
    if (this.tween) {
      this.tween.t += dt / this.tween.dur;
      const k = easeInOut(Math.min(1, this.tween.t));
      this.camPos.lerpVectors(this.tween.fromPos, this.tween.toPos, k);
      this.camLook.lerpVectors(this.tween.fromLook, this.tween.toLook, k);
      entryWeight = 1 - k;
      if (this.tween.t >= 1) {
        this.tween = null;
        if (this.elIntro) this.elIntro.hidden = true;
        if (this.elPlaybar) this.elPlaybar.hidden = false;
        this.play();
      }
    }
    const shake = active ? activeShake(this.events, vt) : 0;
    const pos = this.camPos.clone();
    const look = this.camLook.clone();
    if (shake > 0.001) {
      const t = this.time;
      pos.x += Math.sin(t * 37.0) * 0.11 * shake;
      pos.y += Math.sin(t * 29.0 + 1.2) * 0.09 * shake;
      look.x += Math.sin(t * 23.0 + 0.4) * 0.16 * shake;
      look.y += Math.cos(t * 31.0) * 0.12 * shake;
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.rotation.z += shake * Math.sin(this.time * 21.0) * 0.014;
    // 为上下工具栏预留空间，竖屏时以银幕宽度为准。
    const height = this.ctx.renderer.domElement.clientHeight;
    const usable = Math.max(0.45, 1 - 160 / Math.max(1, height));
    const halfHeight = Math.max(this.screenSize.y / usable, this.screenSize.x / (camera.aspect * 0.94)) / 2;
    const distance = this.camPos.z - this.seatLook.z;
    const fit = THREE.MathUtils.radToDeg(2 * Math.atan2(halfHeight, distance));
    camera.fov = THREE.MathUtils.lerp(fit || 60, Math.max(60, fit), entryWeight);
    camera.updateProjectionMatrix();

    if (this.seats) {
      const t = this.time;
      this.seats.position.y = Math.sin(t * 30.0) * 0.065 * shake;
      this.seats.rotation.x = Math.sin(t * 25.0) * 0.022 * shake;
      this.seats.position.x = Math.sin(t * 18.0) * 0.03 * shake;
    }

    if (this.flash) {
      const p = (this.time - this.flash.start) / this.flash.dur;
      if (p >= 1) {
        this.flash = null;
        if (this.flashEl) this.flashEl.style.opacity = "0";
      } else if (this.flashEl) {
        this.flashEl.style.opacity = String(Math.sin(p * Math.PI) * 0.62);
      }
    }
    const flashAmp = this.flash ? Math.sin(((this.time - this.flash.start) / this.flash.dur) * Math.PI) : 0;

    if (this.ambient) this.ambient.intensity = this.baseAmbient * (1 - flashAmp * 0.3) + flashAmp * 0.55;
    if (this.spill) {
      const playing = active;
      const flicker = playing ? 0.86 + 0.16 * Math.sin(vt * 9.0) + 0.08 * Math.sin(vt * 23.0) : 0.6;
      this.spill.intensity = this.baseSpill * flicker + flashAmp * 60;
      this.spill.color.set(this.flash ? this.flash.color : "#9fd8ff");
    }
    for (const pl of this.warmLights) pl.intensity = 70 * (1 - flashAmp * 0.75);

    this.mist?.update(active ? activeMist(this.events, vt) : 0, this.time);

    if (this.elProgress && this.elTime && video) {
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : this.ctx.cfg.film?.duration || 12;
      const ratio = Math.max(0, Math.min(1, vt / dur));
      this.elProgress.style.width = `${ratio * 100}%`;
      const label = `${fmtTime(vt)} / ${fmtTime(dur)}`;
      if (this.elTime.textContent !== label) this.elTime.textContent = label;
    }
  }

  dispose(): void {
    const video = this.video;
    if (video) {
      video.removeEventListener("resize", this.fitFilm);
      video.removeEventListener("loadedmetadata", this.fitFilm);
      video.removeEventListener("ended", this.onEnded);
      video.removeEventListener("play", this.onPlayState);
      video.removeEventListener("pause", this.onPlayState);
      video.pause();
      video.removeAttribute("src");
      video.load();
      this.video = null;
    }
    if (this.videoTexture) {
      this.videoTexture.dispose();
      this.videoTexture = null;
    }
    this.mist?.dispose();
    this.mist = null;
    this.ctx.content.removeEventListener("click", this.onClick);
    this.ctx.content.removeEventListener("pointermove", this.showReturn);
    this.ctx.content.removeEventListener("pointerdown", this.showReturn);
    window.removeEventListener("keydown", this.onKey, true);
    window.clearTimeout(this.hideTimer);
  }
}