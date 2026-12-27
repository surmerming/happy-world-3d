/* 乘骑速度特效层：屏幕边缘的速度线、暗角与俯冲白闪，纯 DOM/Canvas 叠加，不进 3D 渲染管线。 */

interface Streak {
  angle: number;
  r: number;
  speed: number;
  length: number;
  width: number;
  alpha: number;
}

export class RideFx {
  private host: HTMLElement | null = null;
  private wrap: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private vignette: HTMLElement | null = null;
  private flashEl: HTMLElement | null = null;
  private streaks: Streak[] = [];
  private w = 0;
  private h = 0;
  private dpr = 1;
  private intensity = 0;
  private flashTimer = 0;

  mount(host: HTMLElement): void {
    this.host = host;
    const wrap = document.createElement("div");
    wrap.className = "ride-fx";
    wrap.innerHTML = `<canvas class="ride-fx-canvas"></canvas><div class="ride-fx-vignette"></div><div class="ride-fx-flash"></div>`;
    host.insertBefore(wrap, host.firstChild);
    this.wrap = wrap;
    this.canvas = wrap.querySelector(".ride-fx-canvas") as HTMLCanvasElement;
    this.g = this.canvas.getContext("2d");
    this.vignette = wrap.querySelector(".ride-fx-vignette") as HTMLElement;
    this.flashEl = wrap.querySelector(".ride-fx-flash") as HTMLElement;
    this.resize();
    this.streaks = Array.from({ length: 64 }, () => this.spawn(true));
  }

  private spawn(initial = false): Streak {
    return {
      angle: Math.random() * Math.PI * 2,
      r: initial ? Math.random() : 0.06 + Math.random() * 0.08,
      speed: 0.7 + Math.random() * 1.5,
      length: 0.06 + Math.random() * 0.16,
      width: 0.6 + Math.random() * 1.5,
      alpha: 0.1 + Math.random() * 0.32,
    };
  }

  resize(): void {
    if (!this.host || !this.canvas) return;
    const rect = this.host.getBoundingClientRect();
    this.w = Math.max(1, Math.round(rect.width));
    this.h = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = `${this.w}px`;
    this.canvas.style.height = `${this.h}px`;
  }

  /** 俯冲/入水时的一次性白闪 */
  flash(strength = 0.5, color = "rgba(255,255,255,0.9)"): void {
    if (!this.flashEl) return;
    this.flashEl.style.background = color;
    this.flashEl.style.opacity = String(Math.min(1, strength));
    this.flashTimer = 0.28;
  }

  /** intensity 0–1：速度感强度 */
  update(dt: number, intensity: number): void {
    this.intensity += (intensity - this.intensity) * Math.min(1, dt * 6);
    const k = this.intensity;

    if (this.vignette) {
      this.vignette.style.opacity = String(Math.min(0.85, k * 0.9));
    }
    if (this.flashEl && this.flashTimer > 0) {
      this.flashTimer -= dt;
      const o = Math.max(0, this.flashTimer / 0.28);
      this.flashEl.style.opacity = String(o * o * 0.55);
    }

    const g = this.g;
    if (!g || !this.canvas) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (k < 0.05) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const cx = this.w / 2;
    const cy = this.h / 2;
    const maxR = Math.hypot(cx, cy);
    g.lineCap = "round";
    for (const s of this.streaks) {
      s.r += s.speed * dt * (0.35 + k * 1.75);
      if (s.r > 1.15) Object.assign(s, this.spawn());
      const fade = Math.min(1, Math.max(0, (s.r - 0.16) / 0.5)) * (1 - Math.max(0, (s.r - 0.95) / 0.2));
      const alpha = s.alpha * fade * k;
      if (alpha <= 0.004) continue;
      const r0 = s.r * maxR;
      const r1 = Math.min(maxR * 1.1, (s.r + s.length) * maxR);
      const dx = Math.cos(s.angle);
      const dy = Math.sin(s.angle);
      g.strokeStyle = `rgba(255,255,255,${alpha.toFixed(3)})`;
      g.lineWidth = s.width * (0.6 + k * 1.4);
      g.beginPath();
      g.moveTo(cx + dx * r0, cy + dy * r0);
      g.lineTo(cx + dx * r1, cy + dy * r1);
      g.stroke();
    }
  }

  dispose(): void {
    this.wrap?.remove();
    this.wrap = null;
    this.canvas = null;
    this.g = null;
    this.host = null;
  }
}
