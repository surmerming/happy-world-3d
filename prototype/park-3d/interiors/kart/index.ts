import { tr } from "../../locale";
import * as THREE from "three";
import {
  findByPrefix,
  type InteriorContext,
  type InteriorController,
} from "../common";
import { buildCircuit, pads } from "./circuit";
import type { RidePath } from "../ride/path";
import { kartColors, createKart } from "./models";
import { KartBody, solveContacts } from "./physics";
import "./style.css";

const laps = 3;
const keys: Record<string, string> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  Space: "drift",
  ShiftLeft: "drift",
  ShiftRight: "drift",
};
const format = (seconds: number) => seconds.toFixed(2) + " " + tr("秒", "s");

export class KartRace implements InteriorController {
  private path!: RidePath;
  private ctx!: InteriorContext;
  private cars: ReturnType<typeof createKart>[] = [];
  private jets!: THREE.Group;
  private phase: "ready" | "count" | "race" | "finish" = "ready";
  private bodies: KartBody[] = [];
  private get player() {
    return this.bodies[0];
  }
  private boost = 0;
  private charge = 0;
  private elapsed = 0;

  private held = new Map<string, string>();
  private events = new AbortController();
  private aim = new THREE.Vector3();
  private eye = new THREE.Vector3();
  private panel!: HTMLElement;
  private hud!: HTMLElement;
  private cue!: HTMLElement;
  private rush!: HTMLElement;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)")
    .matches;
  private controls!: HTMLElement;
  private meter!: HTMLElement;
  private stats!: HTMLElement[];

  mount(ctx: InteriorContext) {
    this.ctx = ctx;
    // The circuit and open-wheel cars replace the driving school assets.
    findByPrefix(ctx.glb, "ENV__drive_").forEach((o) => (o.visible = false));
    findByPrefix(ctx.glb, ctx.cfg.ride!.carPrefix!).forEach(
      (o) => (o.visible = false),
    );
    const path = buildCircuit(ctx.glb);
    this.path = path;
    this.cars = kartColors.map((color, i) => {
      const kart = createKart(color);
      ctx.glb.add(kart.car);
      if (!i) this.jets = kart.jets;
      return kart;
    });
    ctx.content.innerHTML = `
    <div class="kart">
      <div class="kart-rush" aria-hidden="true"></div>
      <section class="kart-panel">
        <small>PUP KART  /  ${Math.round(path.length)} ${tr("米 × 3 圈", "m × 3 laps")}</small>
        <h2>${tr("汪汪救援赛道", "Pup Rescue Circuit")}</h2>
        <p>${tr("你开红车，自动前进。左右转向，压过蓝色箭头加速。", "Steer the red kart. Drive over blue arrows to boost.")}<br>${tr("入弯按住漂移，蓄满后松开冲刺！", "Hold drift on turns, then release for a boost!")}</p>
        <button type="button">${tr("开始比赛", "Start race")}</button>
      </section>
      <div class="kart-hud" hidden><b></b><b></b><b></b><b></b></div>
      <strong class="kart-cue"></strong>
      <div class="kart-controls" hidden>
        <button data-key="left" aria-label="${tr("向左", "Left")}">◀</button>
        <button data-key="right" aria-label="${tr("向右", "Right")}">▶</button>
        <button data-key="drift">${tr("漂移 ", "Drift ")}<small>${tr("空格", "Space")}</small><i></i></button>
      </div>
    </div>`;
    const get = (name: string) =>
      ctx.content.querySelector<HTMLElement>(".kart-" + name)!;
    this.panel = get("panel");
    this.hud = get("hud");
    this.cue = get("cue");
    this.rush = get("rush");
    this.controls = get("controls");
    this.stats = Array.from(this.hud.querySelectorAll("b"));
    this.meter = this.controls.querySelector("i")!;
    const opts = { signal: this.events.signal };
    this.panel
      .querySelector("button")!
      .addEventListener("click", () => this.start(), opts);
    this.controls.querySelectorAll("button").forEach((button) => {
      button.addEventListener(
        "pointerdown",
        (e) => {
          e.preventDefault();
          button.setPointerCapture(e.pointerId);
          this.held.set(String(e.pointerId), button.dataset.key!);
        },
        opts,
      );
      button.addEventListener(
        "lostpointercapture",
        (e) => this.held.delete(String(e.pointerId)),
        opts,
      );
    });
    window.addEventListener(
      "keydown",
      (e) => {
        if (!keys[e.code] || this.controls.hidden) return;
        e.preventDefault();
        this.held.set(e.code, keys[e.code]);
      },
      opts,
    );
    window.addEventListener("keyup", (e) => this.held.delete(e.code), opts);
    window.addEventListener("blur", () => this.held.clear(), opts);
    this.grid();
    this.draw();
  }

  private grid() {
    this.bodies = [
      new KartBody(-5.2, 0),
      new KartBody(-2.9, -1.58),
      new KartBody(-2.9, 1.58),
      new KartBody(-0.6, 0),
    ];
    this.charge = this.boost = 0;
    this.held.clear();
  }

  private start() {
    this.grid();
    this.phase = "count";
    this.elapsed = -3;
    this.panel.hidden = true;
    this.controls.hidden = this.hud.hidden = false;
  }

  private get rank() {
    return (
      1 +
      this.bodies.slice(1).filter((b) => b.distance > this.player.distance)
        .length
    );
  }

  private finish() {
    this.phase = "finish";
    this.controls.hidden = this.hud.hidden = true;
    this.panel.hidden = false;
    this.cue.textContent = "";
    this.panel.querySelector("small")!.textContent = tr("汪汪救援赛道  /  完赛", "Pup Kart / Finish");
    this.panel.querySelector("h2")!.textContent =
      this.rank === 1 ? tr("冠军！", "Champion!") : tr("第 ", "Rank ") + this.rank + " " + tr("名", "");
    this.panel.querySelector("p")!.textContent =
      tr("三圈用时 ", "Total time ") + format(this.elapsed);
    this.panel.querySelector("button")!.textContent = tr("再跑一次", "Race again");
    this.boost = 0;
    this.held.clear();
  }

  update(dt: number) {
    if (this.phase === "ready" || this.phase === "finish") return;
    this.elapsed += dt;
    if (this.phase === "count" && this.elapsed >= 0) {
      this.phase = "race";
      dt = this.elapsed;
    }
    if (this.phase === "race" && dt > 0) {
      const steps = Math.ceil(dt * 120);
      this.elapsed -= dt;
      for (let i = 0; i < steps && this.phase === "race"; i++) {
        this.elapsed += dt / steps;
        this.race(dt / steps);
      }
    }
    this.draw();
  }

  private addBoost(seconds: number) {
    this.boost = Math.min(2.7, this.boost + seconds);
  }

  private race(dt: number) {
    const { length } = this.path;
    const prev = this.player.distance;
    const inputs = new Set(this.held.values());
    const steer = Number(inputs.has("right")) - Number(inputs.has("left"));
    const drifting = inputs.has("drift");
    const bend = this.path.kappaAt(prev / length) > 0.047;
    const turn = this.path.bankAt(prev / length);
    const player = this.player;
    const outward = steer * player.lane >= 2.32;
    player.lateral = THREE.MathUtils.damp(
      player.lateral,
      outward ? 0 : steer * 5.4,
      14,
      dt,
    );
    this.player.yaw = THREE.MathUtils.damp(
      this.player.yaw,
      drifting && bend ? -Math.sign(turn) * 0.39 : -steer * 0.16,
      9,
      dt,
    );
    this.boost = Math.max(0, this.boost - dt);
    if (drifting) {
      if (bend) this.charge = Math.min(1, this.charge + dt * 1.9);
    } else {
      if (this.charge >= 1) this.addBoost(1.65);
      this.charge = 0;
    }
    const target =
      this.ctx.cfg.ride!.speed! + (this.boost > 0 ? 8.5 : drifting ? -1 : 0);
    this.player.speed = THREE.MathUtils.damp(
      this.player.speed,
      target,
      this.boost > 0 ? 9 : 3.8,
      dt,
    );
    for (let i = 1; i < this.bodies.length; i++) {
      const rival = this.bodies[i];
      const home = i === 1 ? -1.58 : i === 2 ? 1.58 : 0;
      const cruise =
        this.ctx.cfg.ride!.speed! -
        1.2 +
        i * 0.64 +
        0.35 * Math.sin(this.elapsed + i);
      rival.speed = THREE.MathUtils.damp(rival.speed, cruise, 3.8, dt);
      const steering = THREE.MathUtils.clamp((home - rival.lane) * 2, -2, 2);
      rival.lateral = THREE.MathUtils.damp(rival.lateral, steering, 5, dt);
    }
    for (const body of this.bodies) body.advance(this.path, dt);
    solveContacts(this.bodies, this.path);
    const next = player.distance;
    for (const [u, x] of pads) {
      const mark = (Math.floor(prev / length) + u) * length;
      if (prev < mark && next >= mark && Math.abs(x - this.player.lane) <= 1.08)
        this.addBoost(1.4);
    }
    if (next >= length * laps) {
      this.elapsed -= (dt * (next - length * laps)) / (next - prev);
      this.finish();
    }
  }

  private draw() {
    const { length } = this.path;
    const camera = this.ctx.camera;
    const d = this.player.distance;
    this.cars.forEach(({ car, finishes }, i) => {
      this.path.sample(
        this.bodies[i].distance / length,
        car.position,
        car.quaternion,
      );
      const x = this.bodies[i].lane;
      // Keep a rear impact visible without letting the trailing car block the view.
      if (i) {
        const behind = THREE.MathUtils.euclideanModulo(
          d - this.bodies[i].distance,
          length,
        );
        const fade =
          THREE.MathUtils.smoothstep(behind, 1.25, 2.4) *
          (1 - THREE.MathUtils.smoothstep(behind, 5.5, 7)) *
          (1 -
            THREE.MathUtils.smoothstep(
              Math.abs(x - this.player.lane),
              0.6,
              1.6,
            ));
        for (const mat of finishes) {
          mat.opacity = 1 - 0.72 * fade;
          if (mat.transparent !== fade > 0) {
            mat.transparent = fade > 0;
            mat.depthWrite = !mat.transparent;
            mat.needsUpdate = true;
          }
        }
      }
      car.translateY(0.005).translateX(x);
      if (!i) car.rotateY(this.player.yaw);
    });
    const power = THREE.MathUtils.clamp(
      (this.player.speed - this.ctx.cfg.ride!.speed!) / 8.5,
      0,
      1,
    );
    this.jets.visible = this.boost > 0;
    this.jets.scale.z =
      0.85 + power * 0.35 + 0.06 * Math.sin(this.elapsed * 42);
    this.rush.style.opacity = this.controls.hidden ? "0" : String(power);
    this.hud.classList.toggle("boosting", this.boost > 0);
    const wide = camera.aspect >= 1;
    this.path.sample((d - (wide ? 3.95 : 5.1)) / length, this.eye);
    this.path.sample((d + 3.3) / length, this.aim);
    camera.position.copy(this.eye);
    const offset = this.cars[0].car.position;
    camera.position.lerp(offset, 0.06);
    this.path.sample(d / length, this.eye);
    camera.position.addScaledVector(this.eye.sub(offset), -0.58);
    camera.position.y += wide ? 2.05 : 2.45;
    this.aim.lerp(this.cars[0].car.position, wide ? 0.38 : 0.67);
    this.aim.y += wide ? 0.54 : 0.66;
    camera.lookAt(this.aim);
    camera.fov = (wide ? 60 : 74) + (this.reducedMotion ? 0 : power * 12);
    camera.updateProjectionMatrix();
    if (this.controls.hidden) return;
    this.meter.style.transform = "scaleX(" + this.charge + ")";
    this.cue.textContent =
      this.elapsed < 0
        ? String(Math.ceil(-this.elapsed))
        : this.elapsed < 0.75
          ? tr("出发！", "Go!")
          : this.charge >= 1
            ? tr("松开冲刺！", "Release!")
            : this.boost > 0
              ? tr("极速冲刺！", "Boost!")
              : "";
    const lap = Math.min(laps, Math.max(1, 1 + Math.floor(d / length)));
    const labels = [
      tr("第 ", "Rank ") + this.rank + " " + tr("名", ""),
      lap + " / " + laps + " " + tr("圈", "laps"),
      Math.round(this.player.speed * 3.6) + " km/h",
      format(Math.max(0, this.elapsed)),
    ];
    labels.forEach((text, i) => {
      if (this.stats[i].textContent !== text) this.stats[i].textContent = text;
    });
  }

  dispose() {
    this.events.abort();
    this.held.clear();
  }
}
