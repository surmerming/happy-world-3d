/* 剧场演出控制器：海豚剧场 / 海狮剧场 / 白鲸剧场。观众席第一视角与全景视角可切换，
   海豚、海狮与白鲸按剧本完成跃水、穿环、顶球、喷水、转圈与谢幕，并伴随水花和掌声提示。 */
import * as THREE from "three";
import {
  findByPrefix,
  getNode,
  LookDrag,
  makeWaterMaterial,
  SplashSystem,
  type InteriorContext,
  type InteriorController,
} from "../common";
import type { ShowConfig } from "../../core/types";
import { audio } from "../../core/audio";
import { bindSoundButton } from "../../app/sound-button";
import {
  DANCE_START,
  TURN_SECONDS,
  DOLPHIN_HIT,
  SEALION_BALANCE,
  actorPrefix,
  actorSeeds,
  applyActors as applyActorPoses,
  applyBall,
  buildJumps,
  resolveJump,
  SPOUT_ACTORS,
  SPOUT_WINDOW,
  type JumpSpec,
  type PoolRect,
  type SwimActor,
} from "./choreography";
import { buildShowDom } from "./dom";
import { LakeShow } from "./lake";

// Match the question to a visible beat of the choreography.
const watch: Record<string, [number, string, string]> = {
  dolphin: [1, "海豚穿过圆环时，身体朝哪里？", "头先穿过，尾巴最后离开。"],
  sealion: [2, "海狮穿环前后，身体怎样移动？", "先向上跃起，再向下入水。"],
  beluga: [1, "最先跃起的两头白鲸，谁先离开水面？", "两头一起起跳，这就是同步跃水。"],
};
type Phase = "idle" | "seating" | "playing";

const UP = new THREE.Vector3(0, 1, 0);

export class ShowController implements InteriorController {
  private ctx!: InteriorContext;
  private cfg!: ShowConfig;
  private phase: Phase = "idle";
  private look!: LookDrag;
  private seatPos = new THREE.Vector3(0, 2.5, 9);
  private seatLook = new THREE.Vector3(0, 1.6, 4);
  private overviewPos = new THREE.Vector3(-16, 13, 20);
  private overviewLook = new THREE.Vector3(0, 1.2, 4);
  private viewMix = 1;
  private viewMode: "seat" | "overview" = "seat";
  private paused = false;
  private t = 0;
  private prevT = -0.01;
  private time = 0;
  private waterY = -0.15;
  private pool: PoolRect = [0, -4.5, 10, 6.8];
  private actors: SwimActor[] = [];
  private jumps: JumpSpec[] = [];
  private splashes: SplashSystem | null = null;
  private ball: THREE.Object3D | null = null;
  private ballBase = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private waterMat: THREE.ShaderMaterial | null = null;
  private lake: LakeShow | null = null;

  private elIntro: HTMLElement | null = null;
  private elBar: HTMLElement | null = null;
  private elActChip: HTMLElement | null = null;
  private elActText: HTMLElement | null = null;
  private elProgress: HTMLElement | null = null;
  private elViewBtn: HTMLButtonElement | null = null;
  private elPauseBtn: HTMLButtonElement | null = null;
  private elApplause: HTMLElement | null = null;
  private elHint: HTMLElement | null = null;
  private actIndex = -1;
  private offSound?: () => void;
  private spoutAcc = 0;

  private readonly onClick = (ev: MouseEvent) => {
    const target = (ev.target as HTMLElement).closest("[data-act]") as HTMLElement | null;
    if (!target) return;
    const act = target.dataset.act;
    if (act === "seat") this.seat();
    else if (act === "view") this.toggleView();
    else if (act === "pause") this.togglePause();
    else if (act === "replay") this.replay();
    else if (act === "exit") this.ctx.exit();
  };

  mount(ctx: InteriorContext): void {
    this.ctx = ctx;
    const cfg = ctx.cfg.show;
    if (!cfg) throw new Error("缺少 show 配置");
    this.cfg = cfg;
    this.waterY = cfg.waterY ?? -0.15;
    if (cfg.pool) this.pool = cfg.pool;
    const { glb, camera } = ctx;
    glb.updateMatrixWorld(true);

    const seatNode = getNode(glb, cfg.seat);
    if (seatNode) this.seatPos.copy(seatNode.getWorldPosition(new THREE.Vector3()));
    const ovNode = getNode(glb, cfg.overview);
    if (ovNode) this.overviewPos.copy(ovNode.getWorldPosition(new THREE.Vector3()));
    const [cx, cz] = [this.pool[0], this.pool[1]];
    this.seatLook.set(...(cfg.lookAt ?? [cx * 0.4, 1.9, cz - 0.8]));
    this.overviewLook.set(cx, 1.2, cz + 0.4);
    if(ctx.root.classList.contains("garden-venue")){
      this.overviewPos.set(0,10.6,14);
      this.overviewLook.set(cx,1.2,cz+1.6);
    }

    const dolphin = cfg.type === "dolphin";
    const beluga = cfg.type === "beluga";
    const list = findByPrefix(glb, actorPrefix(cfg.type));
    const seeds = actorSeeds(cfg.type);
    this.actors = list.map((node, i) => {
      if (node instanceof THREE.Mesh && (dolphin || cfg.type === "sealion")) {
        const mat = node.material.clone() as THREE.MeshStandardMaterial;
        mat.roughness = dolphin ? 0.36 : 0.54;
        node.material = mat;
        const geo = node.geometry as THREE.BufferGeometry;
        const pos = geo.attributes.position;
        const stroke = pos.clone();
        for (let j = 0; j < pos.count; j++) {
          const tail = THREE.MathUtils.smoothstep(pos.getZ(j), 0.32, 1.66);
          const fin = THREE.MathUtils.smoothstep(Math.abs(pos.getX(j)), 0.51, 0.96) * (1 - tail);
          stroke.setY(j, pos.getY(j) + tail * (dolphin ? 0.32 : 0.095) + fin * (dolphin ? 0.085 : 0.31));
          stroke.setZ(j, pos.getZ(j) - fin * 0.114);
        }
        geo.morphAttributes.position = [stroke];
        node.updateMorphTargets();
      }
      node.rotation.order = "YXZ";
      const s = seeds[i % seeds.length];
      return { node, a0: s.a0, speed: s.speed, dir: s.dir, radius: 0.8, baseY: this.waterY, homeYaw: Math.PI };
    });
    this.jumps = cfg.type === "lake" ? [] : buildJumps(cfg.type);

    this.ball = getNode(glb, "BALL__0");
    if (this.ball) this.ballBase.copy(this.ball.position);

    const water = getNode(glb, "WATER__pool") as THREE.Mesh | null;
    if (water?.isMesh) {
      this.waterMat = makeWaterMaterial("#2f9fc4", "#a2ecf7");
      water.material = this.waterMat;
      water.receiveShadow = false;
    }

    this.splashes = new SplashSystem(ctx.scene, 700);
    if (cfg.type === "lake") {
      this.lake = new LakeShow();
      this.lake.mount(glb, ctx.scene, cfg);
    }
    this.look = new LookDrag(ctx.renderer.domElement, { yaw: 1.1, pitchMin: -0.4, pitchMax: 0.5 });

    const lake = cfg.type === "lake";
    const title = ctx.cfg.title ?? (lake ? "中心湖演艺" : dolphin ? "海豚剧场" : beluga ? "白鲸剧场" : "海狮剧场");
    const kicker = `${lake ? "LAKE SHOW" : dolphin ? "DOLPHIN SHOW" : beluga ? "BELUGA SHOW" : "SEA LION SHOW"} · 约 ${Math.round(this.cfg.duration)} 秒一轮`;
    const dom = buildShowDom(ctx.content, { title, kicker, intro: ctx.cfg.intro ?? "" });
    this.offSound = bindSoundButton(ctx.content.querySelector<HTMLButtonElement>("[data-sound]")!);
    this.elIntro = dom.elIntro;
    this.elBar = dom.elBar;
    this.elActChip = dom.elActChip;
    this.elActText = dom.elActText;
    this.elProgress = dom.elProgress;
    this.elViewBtn = dom.elViewBtn;
    this.elPauseBtn = dom.elPauseBtn;
    this.elApplause = dom.elApplause;
    this.elHint = dom.elHint;
    ctx.content.addEventListener("click", this.onClick);

    camera.fov = 58;
    camera.updateProjectionMatrix();
    this.applyActors(0);
  }

  private seat(): void {
    if (this.phase !== "idle") return;
    audio.ensure();
    this.phase = "seating";
    this.viewMode = "seat";
    this.t = 0;
    this.prevT = -0.01;
    this.paused = false;
    this.look.reset();
    this.elIntro?.classList.add("leaving");
    window.setTimeout(() => {
      if (this.elIntro) this.elIntro.hidden = true;
    }, 380);
    if (this.elBar) this.elBar.hidden = false;
    if (this.elActChip) this.elActChip.hidden = false;
    if (this.elHint) {
      this.elHint.classList.add("show");
      window.setTimeout(() => this.elHint?.classList.remove("show"), 4200);
    }
  }

  private toggleView(): void {
    if (this.phase === "idle") return;
    this.viewMode = this.viewMode === "seat" ? "overview" : "seat";
    if (this.elViewBtn) this.elViewBtn.textContent = this.viewMode === "seat" ? "全景视角" : "观众席视角";
    if (this.viewMode === "seat") this.look.reset();
  }

  private togglePause(): void {
    if (this.phase === "idle") return;
    this.paused = !this.paused;
    if (this.paused) audio.stopEffects();
    else audio.ensure();
    if (this.elPauseBtn) this.elPauseBtn.textContent = this.paused ? "继续" : "暂停";
  }

  private replay(): void {
    if (this.phase === "idle") return;
    audio.ensure();
    audio.stopEffects();
    this.t = 0;
    this.prevT = -0.01;
    this.paused = false;
    if (this.elPauseBtn) this.elPauseBtn.textContent = "暂停";
  }

  private applyActors(t: number): void {
    applyActorPoses(this.cfg.type, this.pool, this.waterY, this.actors, this.jumps, t);
    if (this.cfg.type === "dolphin" || this.cfg.type === "sealion")
      this.actors.forEach(({ node }, i) => {
        if (!(node instanceof THREE.Mesh) || !node.morphTargetInfluences?.length) return;
        const jumping = this.jumps.some((j) => j.actor === i && t >= j.at && t < j.at + j.dur);
        node.morphTargetInfluences[0] =
          (jumping ? 0.34 : 1) * Math.sin(t * (this.cfg.type === "dolphin" ? 6.4 : 4.35) + i * 1.52);
      });
  }

  private get applauseAt(): number {
    const finale = this.cfg.acts.at(-1)?.at ?? this.cfg.duration - 6;
    return finale + (this.cfg.duration - finale) * 0.45;
  }

  private updateSound(): void {
    const t = this.t;
    const crossed = (at: number) => this.prevT < at && t >= at;
    const type = this.cfg.type;
    const spouting = type === "beluga" && t >= SPOUT_WINDOW.from && t < SPOUT_WINDOW.to;
    // 复用滤波噪声模拟水雾，直接跟随喷泉模型的实际强度。
    const spray = this.lake?.sprayPower ?? (spouting ? 1.2 : 0);
    audio.wind(0.14 + spray * 0.36, 0.48 + 0.38 * spray);
    if (this.ball && ((type === "dolphin" && crossed(DOLPHIN_HIT)) ||
        (type === "sealion" && crossed(SEALION_BALANCE)))) audio.ballTap();
    if (this.jumps.some(j => (j.viaHoop || j.spin) && crossed(j.at + j.dur / 2 - 0.12))) audio.whoosh(0.86);
    if (type === "sealion" && (crossed(DANCE_START) || crossed(DANCE_START + TURN_SECONDS))) audio.whoosh(0.48);
    if (crossed(this.applauseAt)) audio.cheer(1.6);
  }

  private spawnSplashes(t: number): void {
    let power = 0;
    for (const j of this.jumps) {
      const { p0, p1 } = resolveJump(this.pool, this.waterY, j);
      if (this.prevT < j.at && t >= j.at) {
        this.splashes?.spawn(p0.x, this.waterY, p0.z, 20, 1.0);
        power += 0.74;
      }
      if (this.prevT < j.at + j.dur && t >= j.at + j.dur) {
        this.splashes?.spawn(p1.x, this.waterY, p1.z, 26, 1.25);
        power += 1.26;
      }
    }
    if (power) audio.splash(Math.min(1.75, power));
  }

  /** 白鲸喷水：喷水幕次里持续从两只白鲸头顶喷出高高的水柱 */
  private spawnSpout(dt: number): void {
    if (this.cfg.type !== "beluga" || this.t < SPOUT_WINDOW.from || this.t >= SPOUT_WINDOW.to) return;
    this.spoutAcc += dt;
    if (this.spoutAcc < 0.12) return;
    this.spoutAcc = 0;
    for (const idx of SPOUT_ACTORS) {
      const n = this.actors[idx]?.node;
      if (n) this.splashes?.spawn(n.position.x, n.position.y + 0.55, n.position.z, 10, 1.3);
    }
  }

  private updateActUi(): void {
    const acts = this.cfg.acts;
    let idx = 0;
    for (let i = 0; i < acts.length; i++) if (this.t >= acts[i].at) idx = i;
    if (idx !== this.actIndex) {
      this.actIndex = idx;
      const label = `第 ${idx + 1} 幕 · ${acts[idx].name}`;
      if (this.elActText) {
        this.elActText.textContent = label;
        const cue = watch[this.cfg.type];
        if (cue && idx === cue[0]) {
          const prompt = document.createElement("button");
          prompt.className = "watch-cue";
          prompt.textContent = cue[1] + "  ·  看答案";
          prompt.onclick = () => {
            prompt.textContent = cue[2];
          };
          this.elActText.append(prompt);
        }
      }
      if (this.elActChip) {
        this.elActChip.classList.remove("pop");
        void this.elActChip.offsetWidth;
        this.elActChip.classList.add("pop");
      }
    }
    if (this.elProgress) this.elProgress.style.width = `${Math.min(100, (this.t / this.cfg.duration) * 100)}%`;
    const showApplause = this.phase === "playing" && this.t >= this.applauseAt;
    if (this.elApplause) this.elApplause.hidden = !showApplause;
  }

  update(dt: number, time: number): void {
    this.time = time;
    const { camera } = this.ctx;

    // 镜头混合：1 = 全景，0 = 观众席第一视角
    const seated = this.viewMode === "seat" && (this.phase === "seating" || this.phase === "playing");
    const targetMix = seated ? 0 : 1;
    this.viewMix += (targetMix - this.viewMix) * Math.min(1, dt * 3.0);
    if (this.phase === "seating" && (!seated || this.viewMix < 0.06)) {
      this.phase = "playing";
      if (seated) this.viewMix = 0;
    }

    // 剧本推进
    if (this.phase === "playing" && !this.paused) {
      this.prevT = this.t;
      this.t += dt;
      if (this.t >= this.cfg.duration) {
        audio.stopEffects();
        this.t -= this.cfg.duration;
        this.prevT = -0.01;
      }
      this.spawnSplashes(this.t);
      this.spawnSpout(dt);
    }
    if (this.lake) {
      this.lake.update(dt, time, this.t);
    } else {
      this.applyActors(this.t);
      applyBall(this.cfg.type, this.ball, this.ballBase, this.t, this.actors[0]?.node);
    }
    if (this.phase === "playing" && !this.paused) this.updateSound();
    this.splashes?.update(dt);
    if (this.waterMat) this.waterMat.uniforms.uTime.value = time;
    if (this.phase !== "idle") this.updateActUi();

    // 观众席机位
    const breathe = Math.sin(time * 0.8) * 0.02;
    const seatP = this.seatPos.clone();
    seatP.y += breathe;
    const target = this.seatLook.clone();
    // Give the first hoop lesson a side view. Preserve free look and overview.
    const pass = this.jumps.find((j) => j.viaHoop);
    if (pass?.viaHoop && this.phase === "playing") {
      const [x, y, z] = pass.viaHoop;
      const d = Math.abs(this.t - pass.at - pass.dur / 2);
      const mix = 1 - THREE.MathUtils.smoothstep(d, 0.66, 2.06);
      const span = camera.aspect < 0.85 ? (this.cfg.type === "sealion" ? 5.6 : 7.25) : 4.65;
      seatP.lerp(new THREE.Vector3(x + span, y + 0.84, z - 0.38 * span), mix);
      target.lerp(new THREE.Vector3(x, y - 0.16, z), mix);
    }
    const seatQ = this.tmpQuat.setFromRotationMatrix(new THREE.Matrix4().lookAt(seatP, target, UP));
    seatQ.multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.look.yaw));
    seatQ.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.look.pitch));

    // 全景机位（轻微环绕）
    const sway = Math.sin(time * 0.2) * 0.05;
    const ovP = this.overviewPos.clone().sub(this.overviewLook).applyAxisAngle(UP, sway).add(this.overviewLook);
    const ovQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ovP, this.overviewLook, UP));

    const k = this.viewMix;
    camera.position.lerpVectors(seatP, ovP, k);
    camera.quaternion.slerpQuaternions(seatQ, ovQ, k);
    const portrait = camera.aspect < 0.85;
    const gardenShow = this.ctx.root.classList.contains("garden-venue");
    const fov = portrait ? 76 + k * (gardenShow ? 18 : 8) : 62 - k * (gardenShow ? 6 : 4);
    if (Math.abs(camera.fov - fov) > 0.03) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    this.offSound?.();
    if (this.phase !== "idle") audio.stopEffects();
    this.look?.dispose();
    this.splashes?.dispose();
    this.lake?.dispose();
    this.lake = null;
    this.ctx?.content.removeEventListener("click", this.onClick);
  }
}
