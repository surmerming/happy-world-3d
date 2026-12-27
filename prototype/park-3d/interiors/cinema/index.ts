/* 5D 影院控制器：VideoTexture 银幕 + 动感座椅 + 水雾 + 5D 时间轴特效。 */
import * as THREE from "three";
import { easeInOut, type InteriorContext, type InteriorController } from "../common";
import { buildCinemaDom, fmtTime } from "./dom";
import { MistSystem } from "./mist";
import { activeMist, activeShake, buildEvents, type TimedEvent } from "./timeline";

type Phase = "loading" | "idle" | "seating" | "playing" | "paused" | "ended";

export class CinemaController implements InteriorController {
  private ctx!: InteriorContext;
  private screen: THREE.Mesh | null = null;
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
  private elHint: HTMLElement | null = null;
  private elEnd: HTMLElement | null = null;
  private readonly onEnded = () => {
    this.phase = "ended";
    this.updatePlaybarUi();
    if (this.elEnd) this.elEnd.hidden = false;
  };
  private readonly onPlayState = () => this.updatePlaybarUi();
  private readonly onClick = (ev: MouseEvent) => {
    const target = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!target) return;
    const act = target.dataset.act;
    if (act === "seat") void this.startSeating();
    else if (act === "exit") this.ctx.exit();
    else if (act === "toggle") this.togglePlay();
    else if (act === "replay") void this.replay();
  };
  private readonly onDblClick = () => {
    if (this.phase === "paused") this.togglePlay();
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
    if ((screenObj as THREE.Mesh)?.isMesh) this.screen = screenObj as THREE.Mesh;
    this.seats = (cfg.motion ? glb.getObjectByName(cfg.motion) : null) ?? null;
    const mistAnchor = new THREE.Vector3(0, 1, -6.5);
    const mistObj = cfg.mistAnchor ? glb.getObjectByName(cfg.mistAnchor) : null;
    if (mistObj) mistAnchor.copy(mistObj.getWorldPosition(new THREE.Vector3()));
    const screenCenter = new THREE.Vector3(0, 5, -9);
    if (this.screen) new THREE.Box3().setFromObject(this.screen).getCenter(screenCenter);

    const camEntry = glb.getObjectByName(cfg.cameras.entry ?? "");
    const camSeat = glb.getObjectByName(cfg.cameras.seat ?? "");
    this.entryPos.copy(camEntry ? camEntry.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 3.3, 8.3));
    this.seatPos.copy(camSeat ? camSeat.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 2.3, 4.9));
    this.entryLook.copy(screenCenter);
    this.seatLook.copy(screenCenter);
    this.seatLook.y = screenCenter.y - 0.35;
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
    this.videoTexture.flipY = false;
    this.videoTexture.minFilter = THREE.LinearFilter;
    this.videoTexture.magFilter = THREE.LinearFilter;
    if (this.screen) {
      this.screen.material = new THREE.MeshBasicMaterial({ map: this.videoTexture, toneMapped: false, side: THREE.DoubleSide });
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

    const dom = buildCinemaDom(ctx.content, cfg.film ?? { title: "深海奇遇", titleEn: "THE DEEP SEA ADVENTURE", duration: 12 });
    this.flashEl = dom.flashEl;
    this.elIntro = dom.elIntro;
    this.elPlaybar = dom.elPlaybar;
    this.elProgress = dom.elProgress;
    this.elTime = dom.elTime;
    this.elPlayBtn = dom.elPlayBtn;
    this.elHint = dom.elHint;
    this.elEnd = dom.elEnd;
    ctx.content.addEventListener("click", this.onClick);
    ctx.content.addEventListener("dblclick", this.onDblClick);
    this.phase = "idle";
  }

  private async startSeating(): Promise<void> {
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
    window.setTimeout(() => {
      if (this.phase !== "seating") return;
      if (this.elIntro) this.elIntro.hidden = true;
      if (this.elPlaybar) this.elPlaybar.hidden = false;
      if (this.elHint) this.elHint.classList.add("show");
      window.setTimeout(() => this.elHint?.classList.remove("show"), 3600);
      void this.beginPlayback();
    }, 1150);
  }

  private async beginPlayback(): Promise<void> {
    const video = this.video;
    if (!video) return;
    this.fired = this.events.map(() => false);
    this.EventsReset();
    video.currentTime = 0;
    try {
      await video.play();
    } catch {
      video.muted = true;
      try {
        await video.play();
      } catch {
        this.phase = "paused";
      }
    }
    if (this.phase !== "ended") this.phase = "playing";
    this.updatePlaybarUi();
  }

  private EventsReset(): void {
    this.flash = null;
    if (this.flashEl) this.flashEl.style.opacity = "0";
    this.mist?.reset();
  }

  private togglePlay(): void {
    const video = this.video;
    if (!video) return;
    if (video.paused) {
      if (video.ended) {
        video.currentTime = 0;
        this.fired = this.events.map(() => false);
      }
      void video.play();
      this.phase = "playing";
    } else {
      video.pause();
      this.phase = "paused";
    }
    this.updatePlaybarUi();
  }

  private async replay(): Promise<void> {
    if (this.elEnd) this.elEnd.hidden = true;
    if (!this.video) return;
    this.video.currentTime = 0;
    this.fired = this.events.map(() => false);
    this.EventsReset();
    try {
      await this.video.play();
    } catch {
      /* ignore */
    }
    this.phase = "playing";
    this.updatePlaybarUi();
  }

  private updatePlaybarUi(): void {
    const video = this.video;
    if (!video) return;
    if (this.elPlayBtn) this.elPlayBtn.textContent = video.paused ? "播放" : "暂停";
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

    if (this.phase === "playing" || this.phase === "paused") {
      for (let i = 0; i < this.events.length; i++) {
        if (!this.fired[i] && vt >= this.events[i].at) {
          this.fired[i] = true;
          this.fireEvent(this.events[i]);
        }
      }
    }

    if (this.tween) {
      this.tween.t += dt / this.tween.dur;
      const k = easeInOut(Math.min(1, this.tween.t));
      this.camPos.lerpVectors(this.tween.fromPos, this.tween.toPos, k);
      this.camLook.lerpVectors(this.tween.fromLook, this.tween.toLook, k);
      if (this.tween.t >= 1) this.tween = null;
    }
    const shake = activeShake(this.events, vt);
    const pos = this.camPos.clone();
    const look = this.camLook.clone();
    if (shake > 0.001) {
      const t = this.time;
      pos.x += Math.sin(t * 37.0) * 0.11 * shake;
      pos.y += Math.sin(t * 29.0 + 1.2) * 0.09 * shake;
      look.x += Math.sin(t * 23.0 + 0.4) * 0.16 * shake;
      look.y += Math.cos(t * 31.0) * 0.12 * shake;
    } else if (this.phase === "idle") {
      pos.x += Math.sin(this.time * 0.5) * 0.12;
      pos.y += Math.sin(this.time * 0.7) * 0.04;
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    camera.rotation.z += shake * Math.sin(this.time * 21.0) * 0.014;
    camera.fov = this.phase === "idle" ? 60 : 66;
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
      const playing = this.phase === "playing";
      const flicker = playing ? 0.86 + 0.16 * Math.sin(vt * 9.0) + 0.08 * Math.sin(vt * 23.0) : 0.6;
      this.spill.intensity = this.baseSpill * flicker + flashAmp * 60;
      this.spill.color.set(this.flash ? this.flash.color : "#9fd8ff");
    }
    for (const pl of this.warmLights) pl.intensity = 70 * (1 - flashAmp * 0.75);

    this.mist?.update(activeMist(this.events, vt), this.time);

    if (this.elProgress && this.elTime && video) {
      const dur = video.duration || this.ctx.cfg.film?.duration || 12;
      const ratio = Math.max(0, Math.min(1, vt / dur));
      this.elProgress.style.width = `${ratio * 100}%`;
      this.elTime.textContent = `${fmtTime(vt)} / ${fmtTime(dur)}`;
    }
  }

  dispose(): void {
    const video = this.video;
    if (video) {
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
    this.ctx.content.removeEventListener("dblclick", this.onDblClick);
  }
}