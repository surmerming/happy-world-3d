import { globeHeight } from "./ocean";
import { recordObservation } from "../../app/atlas";
import { lessons } from "./lessons";
/* 步行游览控制器：鲸鲨馆、百鸟园与萌宠互动牧场。第一视角自由行走（WASD / 方向键 / 触屏方向键）、
   拖拽环顾、讲解点标签、动物群动画与牧场投喂互动。 */
import * as THREE from "three";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { getNode, type InteriorContext, type InteriorController } from "../common";
import { audio } from "../../core/audio";
import type { WalkConfig } from "../../core/types";
import { WalkWorld } from "./actors";
import { themeHasAction, WalkCards } from "./cards";
import { WalkGuide } from "./guide";
import { Narration } from "./narration";
import { loadGuideVoice, type GuideVoiceMap } from "./voice";
import { PolarView } from "./polar";
import { WalkMover } from "./mover";
import type { HotspotEntry, MoveKey } from "./types";

/** 各主题讲解点可见距离（米） */
const HOTSPOT_RANGE: Record<WalkConfig["theme"], number> = {
  aquarium: 19,
  aviary: 26,
  farm: 23,
  ocean: 26,
  polar: 24,
  gate: 30,
  restaurant: 24,
  forest: 28,
  splash: 22,
  playland: 26,
  fossil: 22,
  service: 24,
};

export class WalkController implements InteriorController {
  private ctx!: InteriorContext;
  private cfg: WalkConfig = { theme: "aquarium" };
  private theme: WalkConfig["theme"] = "aquarium";
  private readonly mover = new WalkMover();
  private readonly world = new WalkWorld();
  private cards: WalkCards | null = null;
  private offMuteUi: (() => void) | null = null;
  private labelRenderer: CSS2DRenderer | null = null;
  private hotspots: HotspotEntry[] = [];
  private view?: PolarView;
  private autoClose = 0;
  private readonly walkPosition = new THREE.Vector3();
  private walkYaw = 0;
  private savedLook = new THREE.Vector2();
  private cardId: string | null = null;
  private actionUntil = new Map<string, number>();
  private narration = new Narration();
  private clips?: GuideVoiceMap;
  private replayStart = 0;
  private playbackTime: number | null = null;
  private slowLeft = 0;
  private disposed = false;
  private waitingBird = false;
  private currentTime = 0;
  private guide: WalkGuide | null = null;

  private readonly onKeyDown = (ev: KeyboardEvent) => {
    if (ev.code === "KeyV" && !ev.metaKey && !ev.ctrlKey) {
      this.toggleTour();
      return;
    }
    if (this.view && !this.guide?.isTouring && /^(Key[WASD]|Arrow)/.test(ev.code)) this.closeCard();
    this.mover.keyDown(ev);
  };
  private readonly onKeyUp = (ev: KeyboardEvent) => this.mover.keyUp(ev);
  private readonly onBlur = () => this.mover.blur();
  private readonly onClick = (ev: MouseEvent) => {
    const t = ev.target as HTMLElement;
    const hotspot = t.closest(".walk-hotspot") as HTMLElement | null;
    if (hotspot?.dataset.id) {
      this.openCard(hotspot.dataset.id);
      return;
    }
    const act = t.closest("[data-act]") as HTMLElement | null;
    if (!act) return;
    if (act.dataset.act === "listen") {
      if (audio.isMuted) audio.setMuted(false);
      else this.narration.repeat();
    } else if (act.dataset.act === "sound") {
      audio.ensure();
      audio.toggleMuted();
    } else if (act.dataset.act === "close-card") this.closeCard();
    else if (act.dataset.act === "reset") {
      if (this.view && this.guide?.isTouring) this.toggleTour();
      this.closeCard();
      this.mover.reset();
      if (this.theme === "ocean") this.mover.setLook(0, Math.atan2(globeHeight - 1.62, 18.5));
    } else if (act.dataset.act === "tour") this.toggleTour();
    else if (act.dataset.act === "action" || act.dataset.act === "feed") this.doAction();
  };
  private readonly onDpadDown = (ev: PointerEvent) => {
    const btn = (ev.target as HTMLElement).closest("[data-move]") as HTMLElement | null;
    if (!btn) return;
    ev.preventDefault();
    if (this.view) this.closeCard();
    this.mover.setKey(btn.dataset.move as MoveKey, true);
    btn.classList.add("active");
    btn.setPointerCapture?.(ev.pointerId);
  };
  private readonly onDpadUp = (ev: PointerEvent) => {
    const btn = (ev.target as HTMLElement).closest("[data-move]") as HTMLElement | null;
    if (!btn) return;
    this.mover.setKey(btn.dataset.move as MoveKey, false);
    btn.classList.remove("active");
  };

  async mount(ctx: InteriorContext): Promise<void> {
    this.ctx = ctx;
    // 先把讲解语音的清单拿到（本地 json，几十毫秒），免得第一个讲解点没声音
    const voice = await loadGuideVoice(ctx).catch(() => null);
    if (this.disposed) return;
    this.cfg = ctx.cfg.walk ?? { theme: "aquarium" };
    this.theme = this.cfg.theme;
    const { glb, camera, scene } = ctx;
    glb.updateMatrixWorld(true);

    const spawnPos = new THREE.Vector3(0, 1.62, 0);
    let eyeY = 1.62;
    const entry = getNode(glb, ctx.cfg.cameras.entry);
    if (entry) {
      spawnPos.copy(entry.getWorldPosition(new THREE.Vector3()));
      eyeY = spawnPos.y;
    }
    const spawnYaw = (this.cfg as WalkConfig & { yaw?: number }).yaw ?? 0;
    camera.rotation.order = "YXZ";
    camera.fov = 72;
    camera.near = 0.06;
    camera.updateProjectionMatrix();

    this.mover.init(ctx.renderer.domElement, this.cfg, spawnPos, eyeY, spawnYaw);

    // 讲解点标签层
    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(this.ctx.root.clientWidth || window.innerWidth, this.ctx.root.clientHeight || window.innerHeight);
    this.labelRenderer.domElement.className = "walk-labels";
    ctx.content.appendChild(this.labelRenderer.domElement);
    for (const h of ctx.cfg.hotspots ?? []) {
      const node = getNode(glb, `HOTSPOT__${h.id}`);
      const pos = h.at ? new THREE.Vector3(...h.at) : node ? node.getWorldPosition(new THREE.Vector3()) : null;
      if (!pos) continue;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "walk-hotspot";
      el.dataset.id = h.id;
      el.innerHTML = `<span class="wh-dot"></span><span class="wh-title">${h.title}</span>`;
      const obj = new CSS2DObject(el);
      obj.position.copy(pos).add(new THREE.Vector3(0, 0.12, 0));
      if (this.theme === "forest" && h.id === "treehouse") obj.position.y += 0.89;
      obj.center.set(0.5, 1);
      scene.add(obj);
      this.hotspots.push({ cfg: h, pos, obj, el });
    }

    if (Object.keys(lessons).some((key) => key.startsWith(this.theme + "/"))) this.view = new PolarView(scene, ctx.content);
    this.cards = new WalkCards(ctx.content, this.theme);
    this.cards.setSound(audio.isMuted);
    this.offMuteUi = audio.onMuteChange((muted) => this.cards?.setSound(muted));

    // 3D 卡通向导：把讲解点串成一条游览路线，跟着它走就行
    const guide = new WalkGuide(scene, this.cfg, spawnPos);
    guide.mount(ctx.content);
    guide.planRoute(
      this.hotspots.map((h) => ({
        id: h.cfg.id,
        title: h.cfg.title,
        desc: h.cfg.desc,
        pos: h.pos,
      })),
    );
    this.guide = guide;
    this.cards.setTour(true);
    // 预生成的讲解语音（Qwen3-TTS）；没有资源时只显示气泡
    if (voice?.size) {
      guide.setVoice(voice);
      this.clips = voice;
    }

    ctx.content.addEventListener("click", this.onClick);
    ctx.content.addEventListener("pointerdown", this.onDpadDown);
    ctx.content.addEventListener("pointerup", this.onDpadUp);
    ctx.content.addEventListener("pointercancel", this.onDpadUp);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);

    this.world.setupWater(glb);
    this.world.setup(this.theme, scene, glb);
    if (this.theme === "aviary") this.world.setupRealBirds(scene, glb);

    // 展区环境音：鸟笼与森林的鸟鸣、牧场的鸡犬、海洋馆的水声与乐园的微风
    audio.ensure();
    const ambience =
      this.theme === "ocean" || this.theme === "aquarium" || this.theme === "restaurant"
        ? "aquarium"
        : this.theme === "farm"
          ? "farm"
          : this.theme === "aviary" || this.theme === "forest"
            ? "aviary"
            : "park";
    audio.startAmbience(ambience);

    this.mover.applyCamera(0, camera);
    if (this.cfg.initialStop) {
      guide.startAt(this.cfg.initialStop);
      this.openCard(this.cfg.initialStop);
    }
  }

  /** 自动带游 ⇄ 自由行走 */
  private toggleTour(): void {
    const guide = this.guide;
    if (!guide) return;
    const on = !guide.isTouring;
    if (!on && this.theme === "ocean" && this.cardId === "earth") {
      this.walkPosition.copy(this.ctx.camera.position);
    }
    if (this.view) {
      this.closeCard();
      this.mover.setLook(0, 0);
    }
    if (on) {
      guide.setTouring(true, this.ctx.camera.position);
    } else {
      guide.setTouring(false);
      if (this.theme === "ocean") {
        const { x, z } = this.walkPosition;
        const yaw = Math.atan2(x, z - 0.5);
        this.mover.teleport(this.walkPosition, yaw);
        this.mover.setLook(yaw, Math.atan2(globeHeight - 1.62, Math.hypot(x, z - 0.5)));
      } else this.mover.teleport(this.walkPosition, this.walkYaw);
    }
    this.cards?.setTour(on);
  }

  /** 讲解卡互动：牧场投喂 / 拍照打卡 / 踩水花 / 刷化石等，持续约 2.6 秒 */
  private doAction(): void {
    if (!themeHasAction(this.theme) || !this.cardId) return;
    const id = this.cardId;
    const hit = this.hotspots.find((h) => h.cfg.id === id);
    const title = hit?.cfg.title ?? "这里";
    this.actionUntil.set(id, this.currentTime + 2.6);
    this.cards?.beginAction(title, this.theme);
    const pos = hit ? hit.pos.clone() : new THREE.Vector3(0, 1.2, 0);
    this.world.triggerAction(this.theme, id, pos);
    if (this.theme !== "farm") audio.chime(720);
    window.setTimeout(() => this.cards?.endAction(this.theme), 1600);
  }

  private closeCard(): void {
    if (!this.cardId) return;
    if (this.view) this.mover.setLook(this.savedLook.x, this.savedLook.y);
    this.narration.stop();
    this.slowLeft = 0;
    this.view?.release();
    this.ctx.camera.clearViewOffset();
    this.waitingBird = false;
    this.cardId = null;
    this.autoClose = 0;
    this.cards?.close();
  }

  private openCard(id: string, auto = false): void {
    const hit = this.hotspots.find((h) => h.cfg.id === id);
    if (!hit || !this.cards) return;
    if (this.view) {
      if (!this.cardId) this.savedLook.set(this.mover.lookYaw, this.mover.lookPitch);
      this.mover.setLook(0, 0);
      this.view.focus(this.theme === "ocean" ? "ocean/" + id : id);
      this.autoClose = auto ? 7 : 0;
    }
    this.cardId = id;
    this.waitingBird = false;
    this.replayStart = this.currentTime;
    this.slowLeft = 0;
    this.narration.stop();
    this.cards.playback(false, false);
    if (auto && lessons[this.theme + "/" + id]) this.autoClose = 18;
    if (this.theme === "aviary" && !this.view?.available) {
      this.cards.open(
        {
          ...hit.cfg,
          desc: "这只鸟还没有出现在画面里。可以稍后再点标签，或重新进馆试试。",
          id: "missing",
        },
        this.theme,
        () => {},
      );
      this.waitingBird = true;
      this.autoClose = auto ? 8 : 0;
      return;
    }
    const key = this.theme + "/" + id;
    const url = (part: string) => this.ctx.baseUrl + "lesson-voice/" + this.theme + "-" + id + "-" + part + ".mp3";
    recordObservation(key, 1);
    const ask = lessons[key] ? url("ask") : this.clips?.get(id)?.url;
    this.cards.open(
      hit.cfg,
      this.theme,
      (correct) => {
        const badge = recordObservation(key, correct ? 3 : 2);
        this.slowLeft = 0;
        this.cards?.playback(true, false);
        this.narration.play(url("explain"));
        if (badge) this.cards?.award(badge);
        this.autoClose = 0;
        this.mover.setLook(0, 0);
      },
      () => {
        this.mover.setLook(0, 0);
        this.playbackTime = this.replayStart;
        this.world.seek(this.replayStart);
        this.actionUntil.clear();
        this.slowLeft = 7;
        this.cards?.playback(true, true);
        this.narration.play(url("ask"));
      },
    );
    if (ask) {
      this.cards.playback(true, false);
      this.narration.play(ask);
      if (auto && !lessons[key]) this.autoClose = Math.max(7, (this.clips?.get(id)?.dur ?? 0) + 1);
    }
    hit.el.classList.add("visited");
  }

  private updateHotspots(): void {
    const cam = this.ctx.camera;
    cam.updateMatrixWorld();
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    const width = this.ctx.root.clientWidth;
    const xLimit = Math.min(0.9, 1 - 118 / Math.max(width, 1));
    for (const h of this.hotspots) {
      if (this.theme === "aviary") {
        const bird = this.view?.targetFor(h.cfg.id);
        if (bird) {
          bird.getWorldPosition(h.pos);
          h.obj.position.copy(h.pos);
          h.obj.position.y += 0.92;
        }
      }
      const to = h.pos.clone().sub(cam.position);
      const dist = to.length();
      to.normalize();
      const facing = to.dot(dir);
      const ndc = h.pos.clone().project(cam);
      const inView = ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) < xLimit && Math.abs(ndc.y) < 1.0;
      const range = HOTSPOT_RANGE[this.cfg.theme] ?? 26;
      // 竖屏留出顶部提示和底部控制区，避免远处的软垫标签浮在水帘上。
      const clear = this.theme !== "splash" ||
        (ndc.y > -.69 && ndc.y < (cam.aspect < .85 ? .54 : .66) &&
          (h.cfg.id !== "pads" || dist < 10 || cam.position.y > 10));
      const belowHint = this.theme !== "restaurant" || (ndc.y < (cam.aspect < .85 ? .54 : .64) && ndc.y > -.69);
      const show = facing > 0.2 && dist < range && inView && clear && belowHint;
      h.el.classList.toggle("hide", !show);
    }
  }

  update(dt: number, time: number): void {
    const rate = this.slowLeft > 0 ? 0.5 : 1;
    if (this.slowLeft > 0 && (this.slowLeft -= dt) <= 0) this.cards?.playback(true, false);
    if (this.playbackTime !== null) this.playbackTime += dt * rate;
    this.currentTime = this.playbackTime ?? time;
    if (this.waitingBird && this.cardId && this.view?.targetFor(this.cardId)) this.openCard(this.cardId, this.autoClose > 0);
    this.world.update(dt * rate, this.currentTime, this.actionUntil);
    if (this.autoClose > 0 && (this.autoClose -= dt) <= 0) this.closeCard();
    const guide = this.guide;
    if (guide?.isTouring) {
      // 自动带游：向导走、相机跟；打开讲解卡时向导停下等你看完
      guide.setPaused(!!this.cardId);
      const arrival = guide.update(dt, time);
      if (arrival) this.openCard(arrival, true);
      guide.applyCamera(dt, this.ctx.camera, this.mover.lookYaw, this.mover.lookPitch);
    } else {
      this.mover.applyCamera(dt, this.ctx.camera);
      guide?.update(dt, time);
    }
    const camera = this.ctx.camera;
    this.walkPosition.copy(camera.position);
    this.walkYaw = camera.rotation.y;
    if (this.view && guide) {
      guide.group.visible = guide.isTouring && !this.cardId;
      if (this.cardId) this.view.apply(camera, this.mover.lookYaw, this.mover.lookPitch);
    }
    if (this.cardId && this.ctx.content.classList.contains("observation-walk")) return;
    this.updateHotspots();
    this.labelRenderer?.render(this.ctx.scene, this.ctx.camera);
  }

  resize(w: number, h: number): void {
    this.labelRenderer?.setSize(w, h);
  }

  dispose(): void {
    this.disposed = true;
    this.narration.dispose();
    this.mover.dispose();
    this.offMuteUi?.();
    this.offMuteUi = null;
    this.cards?.dispose();
    this.cards = null;
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    const c = this.ctx?.content;
    if (c) {
      c.removeEventListener("click", this.onClick);
      c.removeEventListener("pointerdown", this.onDpadDown);
      c.removeEventListener("pointerup", this.onDpadUp);
      c.removeEventListener("pointercancel", this.onDpadUp);
    }
    this.labelRenderer?.domElement.remove();
    this.guide?.dispose();
    this.guide = null;
    this.world.dispose();
    audio.stopAmbience();
  }
}
