import { poseSeaLion } from "./sea-lion";
import { Soundtrack } from "./soundtrack";
import { lessonClip, Narration } from "../walk/narration";
import { tr } from "../../locale";
import { recordObservation } from "../../app/atlas";
import { lessons } from "../walk/lessons";
/* 剧场演出控制器：海豚剧场 / 海狮剧场 / 白鲸馆。观众席第一视角与全景视角可切换，
   海豚、海狮与白鲸按剧本完成跃水、穿环、顶球、喷水、转圈与谢幕，并伴随水花和掌声提示。 */
import { addAurora } from "./aurora";
import * as THREE from "three";
import {
  findByPrefix,
  getNode,
  LookDrag,
  makeWaterMaterial,
  FountainFx,
  type FountainJet,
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
  ballSpot,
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
  dolphin: [1, tr("海豚穿过圆环时，身体朝哪里？", "Which part of the dolphin goes through first?"), tr("头先穿过，尾巴最后离开。", "The head goes first and the tail comes last.")],
  sealion: [2, tr("海狮穿环前后，身体怎样移动？", "How does the sea lion move through the hoop?"), tr("先向上跃起，再向下入水。", "It jumps up, then dives down.")],
  beluga: [1, tr("最先跃起的两头白鲸，谁先离开水面？", "Which of the first two belugas jumps first?"), tr("两头一起起跳，这就是同步跃水。", "They jump together, in sync.")],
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
  private impacts?: FountainFx;
  private spouts: FountainFx[] = [];
  private ball: THREE.Object3D | null = null;
  private ballBase = new THREE.Vector3();
  private tmpQuat = new THREE.Quaternion();
  private waterMat: THREE.ShaderMaterial | null = null;
  private aurora?: ReturnType<typeof addAurora>;
  private waterTime = 0;
  private waitingTime = 0;
  private wrapped = false;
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
  private narration?: Narration;
  private soundtrack?: Soundtrack;
  private offSound?: () => void;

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
    if (cfg.type === "lake") {
      // Leave room for both fans at peak pressure, above the foreground boats.
      ctx.scene.fog = new THREE.Fog(0xe1eee9, 65, 175);
      if (!ovNode) this.overviewPos.set(cx + 6, 23, cz + 44);
      this.overviewLook.set(cx, 2.6, cz);
    } else if(ctx.root.classList.contains("garden-venue")){
      this.overviewPos.set(0,10.6,14);
      this.overviewLook.set(cx,1.2,cz+1.6);
    }

    const dolphin = cfg.type === "dolphin";
    const beluga = cfg.type === "beluga";
    if (beluga) this.aurora = addAurora(glb);
    const list = findByPrefix(glb, actorPrefix(cfg.type));
    const seeds = actorSeeds(cfg.type);
    this.actors = list.map((node, i) => {
      if (node instanceof THREE.Mesh && (dolphin || beluga || cfg.type === "sealion")) {
        const mat = node.material.clone() as THREE.MeshStandardMaterial;
        mat.roughness = dolphin ? 0.36 : beluga ? 0.42 : 0.54;
        node.material = mat;
        const geo = node.geometry as THREE.BufferGeometry;
        // Atlas swimmers share vertex data, but keep individual stroke weights.
        if (!geo.morphAttributes.position) {
          const pos = geo.attributes.position;
          const stroke = pos.clone();
          const tailLift = dolphin ? 0.32 : beluga ? 0.29 : 0.095;
          const finLift = dolphin ? 0.085 : beluga ? 0.19 : 0.31;
          for (let j = 0; j < pos.count; j++) {
            const tail = THREE.MathUtils.smoothstep(pos.getZ(j), 0.32, 1.66);
            // Keep the beluga's eyes and cheeks rigid while its flippers paddle.
            const fin = beluga
              ? THREE.MathUtils.smoothstep(Math.abs(pos.getX(j)), 0.52, 0.93) * (pos.getY(j) < -0.1 ? 1 : 0)
              : THREE.MathUtils.smoothstep(Math.abs(pos.getX(j)), 0.51, 0.96) * (1 - tail);
            stroke.setY(j, pos.getY(j) + tail * tailLift + fin * finLift);
            stroke.setZ(j, pos.getZ(j) - fin * 0.114);
          }
          geo.morphAttributes.position = [stroke];
        }
        node.updateMorphTargets();
      }
      node.rotation.order = "YXZ";
      const s = seeds[i % seeds.length];
      return { node, a0: s.a0, duration: cfg.duration, dir: s.dir, radius: 0.8, baseY: this.waterY };
    });
    this.jumps = cfg.type === "lake" ? [] : buildJumps(cfg.type, this.waterY);

    this.ball = getNode(glb, "BALL__0");
    if (this.ball) this.ballBase.copy(this.ball.position);
    if (dolphin) this.ballBase.set(ballSpot[0], this.waterY + 0.15, ballSpot[1]);

    const water = getNode(glb, "WATER__pool") as THREE.Mesh | null;
    if (water?.isMesh) {
      this.waterMat = beluga ? makeWaterMaterial("#134e99", "#53cff1") : makeWaterMaterial("#2f9fc4", "#a2ecf7");
      water.material = this.waterMat;
      water.receiveShadow = false;
    }

    if (this.jumps.length) {
      const impacts: FountainJet[] = [];
      for (const jump of this.jumps) {
        const { p0, p1 } = resolveJump(this.pool, this.waterY, jump);
        impacts.push(
          { base: p0.toArray(), at: jump.at, vy: 4.2, count: 72, radius: .095, spread: .72 },
          { base: p1.toArray(), at: jump.at + jump.dur, vy: 5.8, count: 120, radius: .12, spread: 1 },
        );
      }
      this.impacts = new FountainFx(ctx.scene, impacts, { impact: true });
    }
    if (beluga) {
      this.spouts = SPOUT_ACTORS.map((_, i) => new FountainFx(ctx.scene, [
        { base: [0,0,0], count: 235, vy: 8.15, vx: i ? -.52 : .52, spread: .9, radius: .095 },
      ]));
    }
    if (cfg.type === "lake") {
      this.lake = new LakeShow();
      this.lake.mount(glb, ctx.scene, cfg);
    }
    this.look = new LookDrag(ctx.renderer.domElement, { yaw: 1.1, pitchMin: -0.4, pitchMax: 0.5 });

    const lake = cfg.type === "lake";
    const title = ctx.cfg.title ?? (lake ? tr("中心湖演艺", "Lake Show") : dolphin ? tr("海豚剧场", "Dolphin Theater") : beluga ? tr("白鲸馆", "Beluga Hall") : tr("海狮剧场", "Sea Lion Theater"));
    const kicker = `${lake ? "LAKE SHOW" : dolphin ? "DOLPHIN SHOW" : beluga ? "BELUGA SHOW" : "SEA LION SHOW"} · ${tr("约 ", "About ")}${Math.round(this.cfg.duration)} ${tr("秒一轮", "s per show")}`;
    const dom = buildShowDom(ctx.content, { title, kicker, intro: ctx.cfg.intro ?? "" });
    this.offSound = bindSoundButton(ctx.content.querySelector<HTMLButtonElement>("[data-sound]")!);
    this.elIntro = dom.elIntro;
    if (beluga && dom.elIntro) {
      const key = "beluga/beluga";
      const narration = this.narration = new Narration();
      narration.play(lessonClip(ctx.baseUrl, key, "ask"));
      const [, question, options, right, explanation] = lessons[key];
      const quiz = document.createElement("p");
      quiz.className = "interior-sub";
      quiz.setAttribute("aria-live", "polite");
      quiz.textContent = question;
      dom.elIntro.querySelector(".interior-actions")?.before(quiz);
      recordObservation(key, 1);
      options.forEach((option, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn-ghost";
        button.textContent = option;
        button.onclick = () => {
          const badge = recordObservation(key, i === right ? 3 : 2);
          if (i === right) {
            narration.play(lessonClip(ctx.baseUrl, key, "explain"));
            quiz.textContent = tr("答对了！", "Correct! ") + explanation + (badge ? " " + tr("获得徽章「", "Badge earned “") + badge + tr("」","”") : "");
          } else {
            button.disabled = true;
            quiz.firstChild!.textContent = tr("再试试，白鲸的尾鳍是平展的。", "Try again. A beluga’s tail is flat.");
          }
        };
        quiz.append(" ", button);
      });
    }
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
    if (audio.ensure() && this.cfg.type !== "lake")
      this.soundtrack = new Soundtrack(this.cfg.type, this.ctx.baseUrl);
    this.narration?.stop();
    this.phase = "seating";
    this.viewMode = "seat";
    this.t = 0;
    this.wrapped = false;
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
    if (this.elViewBtn) this.elViewBtn.textContent = this.viewMode === "seat" ? tr("全景视角", "Overview") : tr("观众席视角", "Seat view");
    if (this.viewMode === "seat") this.look.reset();
  }

  private togglePause(): void {
    if (this.phase === "idle") return;
    this.paused = !this.paused;
    if (this.paused) this.stopSound();
    else audio.ensure();
    if (this.elPauseBtn) this.elPauseBtn.textContent = this.paused ? tr("继续", "Resume") : tr("暂停", "Pause");
  }

  private replay(): void {
    if (this.phase === "idle") return;
    audio.ensure();
    this.stopSound();
    this.t = 0;
    this.wrapped = false;
    this.prevT = -0.01;
    this.paused = false;
    if (this.elPauseBtn) this.elPauseBtn.textContent = tr("暂停", "Pause");
  }

  private applyActors(t: number, idle = 0, waiting = 0): void {
    applyActorPoses(this.cfg.type, this.pool, this.waterY, this.actors, this.jumps, t, this.wrapped);
    if (this.cfg.type === "dolphin" || this.cfg.type === "beluga" || this.cfg.type === "sealion")
      this.actors.forEach(({ node }, i) => {
        if (!(node instanceof THREE.Mesh) || !node.morphTargetInfluences?.length) return;
        const jumping = this.jumps.find((j) => j.actor === i && t >= j.at && t < j.at + j.dur);
        if (node.userData.animalModel === "sealion") {
          const jump = jumping ? Math.sin(Math.PI * (t - jumping.at) / jumping.dur) : 0;
          const dance = THREE.MathUtils.smoothstep(t, DANCE_START - .6, DANCE_START) *
            (1 - THREE.MathUtils.smoothstep(t, DANCE_START + 2 * TURN_SECONDS, DANCE_START + 2 * TURN_SECONDS + .6));
          const rate = i ? 4.6 : 1.65;
          const cycles = Math.round(rate * this.cfg.duration / (2 * Math.PI));
          const offset = (idle * rate) % (Math.PI * 2);
          const phase = 2 * Math.PI * cycles * t / this.cfg.duration + i * 1.52;
          poseSeaLion(node, phase + waiting * (offset > Math.PI ? offset - 2 * Math.PI : offset), jump, dance);
          return;
        }
        const rate = this.cfg.type === "dolphin" ? 6.4 : 4.35;
        const cycles = Math.round(rate * this.cfg.duration / (2 * Math.PI));
        node.morphTargetInfluences[0] = (jumping ? 0.34 : 1) *
          Math.sin(2 * Math.PI * cycles * t / this.cfg.duration + i * 1.52);
      });
  }

  private poseSwimmers(): void {
    // Keep cruising through the seat transition. Only the performance clock
    // drives the jump and audio cues. Rejoin the circuit before the first dive.
    const tau = 2 * Math.PI;
    const angle = (this.waitingTime * 0.19) % tau;
    const entry = THREE.MathUtils.smoothstep(this.t, 0, 4.1);
    const offset = THREE.MathUtils.lerp(angle, angle < 0.66 ? 0 : tau, entry);
    const waiting = this.wrapped ? 0 : 1 - THREE.MathUtils.smoothstep(this.t, 0, 1.6);
    const clock = this.waitingTime + this.t;
    for (const [i, actor] of this.actors.entries()) {
      const surge = Math.sin(clock * 0.81 + i * 1.87);
      actor.waitingAngle = offset + waiting * 0.052 * surge;
    }
    if (entry === 1) this.waitingTime = 0;
    this.applyActors(this.t, this.waitingTime, waiting);
    if (!waiting) return;
    for (const [i, { node }] of this.actors.entries()) {
      if (!(node instanceof THREE.Mesh) || !node.morphTargetInfluences?.length) continue;
      const seated = this.cfg.type === "sealion" && i === 0;
      const phase = clock * 0.81 + i * 1.87;
      if (!seated) {
        // Dip between strokes, lifting the snout first on the way up.
        const depth = this.cfg.type === "sealion" ? 0.21 : 0.36;
        node.position.y -= waiting * depth * (1 - Math.sin(phase));
        node.rotation.x += waiting * 0.12 * Math.cos(phase);
      }
      if (node.userData.animalModel === "sealion") continue;
      const beat = clock * (seated ? 1.35 : 3.75) + i * 1.53;
      const amplitude = seated ? 1 : 0.63 + 0.37 * Math.cos(phase);
      node.morphTargetInfluences[0] = THREE.MathUtils.lerp(
        node.morphTargetInfluences[0], Math.sin(beat) * amplitude, waiting,
      );
    }
  }

  private get applauseAt(): number {
    if (this.soundtrack) return this.soundtrack.finale;
    const finale = this.cfg.acts.at(-1)?.at ?? this.cfg.duration - 6;
    return finale + (this.cfg.duration - finale) * 0.45;
  }

  private stopSound(): void {
    if (this.soundtrack) this.soundtrack.stop();
    else audio.stopEffects();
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
    if (this.soundtrack) this.soundtrack.update(t, this.prevT);
    else if (crossed(this.applauseAt)) audio.cheer(1.6);
  }

  private splashSound(t: number): void {
    let power = 0, landing = 0, actor = 0;
    for (const j of this.jumps) {
      if (this.prevT < j.at && t >= j.at) power += .74;
      if (this.prevT < j.at + j.dur && t >= j.at + j.dur) {
        landing += 1.26;
        actor = j.actor;
      }
    }
    // Simultaneous landings share one impact instead of clipping the mix.
    if (landing && !this.soundtrack?.landing(Math.min(1.75, landing), actor)) power += landing;
    if (power) audio.splash(Math.min(1.75, power));
  }

  private updateSpouts(t: number): void {
    const { from, to } = SPOUT_WINDOW;
    this.spouts.forEach((fx, i) => {
      const whale = this.actors[SPOUT_ACTORS[i]]?.node;
      if (!whale || t <= from || t >= to) {
        fx.root.visible = false;
        return;
      }
      // The blowhole sits just behind the melon in the model's local coordinates.
      whale.localToWorld(fx.root.position.set(0, whale.userData.animalModel ? .35 : .65, -.62));
      const pressure = THREE.MathUtils.smoothstep(t, from, from + .45)
        * (1 - THREE.MathUtils.smoothstep(t, to - .62, to));
      fx.power = pressure * (.94 + .06 * Math.sin(t * 5 + i));
      fx.update(t + i * .37, Math.max(0, fx.root.position.y - this.waterY));
    });
  }

  private updateActUi(): void {
    const acts = this.cfg.acts;
    let idx = 0;
    for (let i = 0; i < acts.length; i++) if (this.t >= acts[i].at) idx = i;
    if (idx !== this.actIndex) {
      this.actIndex = idx;
      const label = `${tr("第 ", "Act ")}${idx + 1} ${tr("幕 · ", " · ")}${acts[idx].name}`;
      if (this.elActText) {
        this.elActText.textContent = label;
        const cue = watch[this.cfg.type];
        if (cue && idx === cue[0]) {
          const prompt = document.createElement("button");
          prompt.className = "watch-cue";
          prompt.textContent = cue[1] + "  ·  " + tr("看答案", "Show answer");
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
        this.stopSound();
        this.t -= this.cfg.duration;
        this.wrapped = true;
        this.prevT = -0.01;
      }
      this.splashSound(this.t);
    }
    if (!this.paused) this.waterTime += dt;
    if (this.lake) {
      this.lake.update(this.paused ? 0 : dt, this.waterTime, this.t);
    } else {
      if (this.phase !== "playing") this.waitingTime += dt;
      this.poseSwimmers();
      applyBall(this.cfg.type, this.ball, this.ballBase, this.t, this.actors[0]?.node);
    }
    if (this.phase === "playing" && !this.paused) this.updateSound();
    this.aurora?.(this.t);
    this.impacts?.update(this.t);
    this.updateSpouts(this.t);
    if (this.waterMat) this.waterMat.uniforms.uTime.value = this.waterTime;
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
    const portrait = camera.aspect < 0.85;
    const sway = Math.sin(time * 0.2) * 0.05;
    const ovP = this.overviewPos.clone().sub(this.overviewLook).applyAxisAngle(UP, sway).add(this.overviewLook);
    if (this.lake) {
      // 窄屏提高俯角，按湖宽与水平视野留出岸边空间。
      const halfFov = THREE.MathUtils.degToRad(portrait ? 42 : 29);
      const distance = this.pool[2] * 1.12 / (Math.tan(halfFov) * camera.aspect);
      ovP.sub(this.overviewLook);
      if (portrait) ovP.y += 22;
      ovP.setLength(Math.max(ovP.length(), distance)).add(this.overviewLook);
    }
    const ovQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(ovP, this.overviewLook, UP));

    const k = this.viewMix;
    camera.position.lerpVectors(seatP, ovP, k);
    camera.quaternion.slerpQuaternions(seatQ, ovQ, k);
    if (this.lake && this.ctx.scene.fog instanceof THREE.Fog) {
      const fog = this.ctx.scene.fog;
      fog.near = camera.position.distanceTo(this.overviewLook) + 16;
      fog.far = fog.near + 110;
    }
    const gardenShow = this.ctx.root.classList.contains("garden-venue");
    const fov = portrait ? 76 + k * (gardenShow ? 18 : 8) : 62 - k * (gardenShow ? 6 : 4);
    if (Math.abs(camera.fov - fov) > 0.03) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    this.narration?.dispose();
    this.offSound?.();
    if (this.soundtrack) this.soundtrack.dispose();
    else if (this.phase !== "idle") audio.stopEffects();
    this.look?.dispose();
    this.impacts?.dispose();
    for (const fx of this.spouts) fx.dispose();
    this.lake?.dispose();
    this.lake = null;
    this.ctx?.content.removeEventListener("click", this.onClick);
  }
}
