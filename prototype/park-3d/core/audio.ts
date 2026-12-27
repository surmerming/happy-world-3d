/* 程序化音效引擎：风声、轨道轰鸣、水花、链条卡嗒、旋转木马八音盒与园区鸟鸣，
   全部用 WebAudio 实时合成，不依赖任何音频文件。首次播放必须在用户手势里调用 ensure()。 */

type Ctx = AudioContext;

const MUTE_KEY = "park3d.muted";

export class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private windSrc: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private rumbleSrc: AudioBufferSourceNode | null = null;
  private rumbleFilter: BiquadFilterNode | null = null;
  private rumbleGain: GainNode | null = null;

  private musicTimer = 0;
  private musicOn = false;
  private musicStep = 0;
  private musicNext = 0;

  private ambTimer = 0;
  private ambience: "aviary" | "farm" | "aquarium" | "park" | null = null;
  private ambClock = 0;

  private effects = new Set<AudioScheduledSourceNode>();
  private muted = false;
  private listeners = new Set<(muted: boolean) => void>();

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
    } catch {
      this.muted = false;
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  onMuteChange(fn: (muted: boolean) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** 在用户手势里调用：创建/恢复 AudioContext */
  ensure(): boolean {
    if (!this.ctx) {
      const Ctor: typeof AudioContext | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return false;
      try {
        this.ctx = new Ctor();
      } catch {
        return false;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.ctx.destination);
      document.addEventListener("visibilitychange", this.syncOutput);
      this.syncOutput();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return true;
  }

  setMuted(next: boolean): void {
    this.muted = next;
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      /* localStorage 不可用时忽略 */
    }
    this.syncOutput();
    this.listeners.forEach((fn) => fn(next));
  }

  private readonly syncOutput = (): void => {
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted || document.hidden ? 0 : 0.85, now, 0.05);
    }
  };

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private noise(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // 轻微低通，听感更接近风而不是电视雪花
      last = last * 0.72 + white * 0.28;
      data[i] = last * 1.35;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private loopNoise(): AudioBufferSourceNode | null {
    const ctx = this.ctx;
    const buf = this.noise();
    if (!ctx || !buf) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start();
    return src;
  }

  /** 持续风声：intensity 0–1 */
  wind(intensity: number, brightness = 0.5): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const k = Math.max(0, Math.min(1.4, intensity));
    if (!this.windSrc) {
      this.windSrc = this.loopNoise();
      if (!this.windSrc) return;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.frequency.value = 620;
      this.windFilter.Q.value = 0.65;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.windSrc.connect(this.windFilter).connect(this.windGain).connect(this.master);
    }
    const now = ctx.currentTime;
    this.windGain?.gain.setTargetAtTime(k * k * 0.5 + k * 0.12, now, 0.12);
    this.windFilter?.frequency.setTargetAtTime(430 + brightness * 1150 + k * 700, now, 0.16);
  }

  /** 轨道/车轮轰鸣：intensity 0–1 */
  rumble(intensity: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const k = Math.max(0, Math.min(1.2, intensity));
    if (!this.rumbleSrc) {
      this.rumbleSrc = this.loopNoise();
      if (!this.rumbleSrc) return;
      this.rumbleFilter = ctx.createBiquadFilter();
      this.rumbleFilter.type = "lowpass";
      this.rumbleFilter.frequency.value = 150;
      this.rumbleFilter.Q.value = 0.9;
      this.rumbleGain = ctx.createGain();
      this.rumbleGain.gain.value = 0;
      this.rumbleSrc.connect(this.rumbleFilter).connect(this.rumbleGain).connect(this.master);
    }
    const now = ctx.currentTime;
    this.rumbleGain?.gain.setTargetAtTime(k * k * 0.55, now, 0.1);
    this.rumbleFilter?.frequency.setTargetAtTime(110 + k * 190, now, 0.2);
  }

  /** 停止持续音（结束乘坐 / 退出时调用） */
  stopLoops(): void {
    this.windGain?.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.12);
    this.rumbleGain?.gain.setTargetAtTime(0, this.ctx?.currentTime ?? 0, 0.12);
  }

  private burst(opts: {
    dur: number;
    gain: number;
    type: BiquadFilterType;
    from: number;
    to?: number;
    q?: number;
    attack?: number;
    playbackRate?: number;
  }): void {
    const ctx = this.ctx;
    const buf = this.noise();
    if (!ctx || !buf || !this.master) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = opts.playbackRate ?? 1;
    src.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = opts.type;
    filt.Q.value = opts.q ?? 0.9;
    const now = ctx.currentTime;
    filt.frequency.setValueAtTime(opts.from, now);
    if (opts.to) filt.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), now + opts.dur);
    const g = ctx.createGain();
    const attack = opts.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(opts.gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + opts.dur);
    src.connect(filt).connect(g).connect(this.master);
    this.trackEffect(src);
    src.start(now, Math.random() * 1.2);
    src.stop(now + opts.dur + 0.05);
  }

  private trackEffect(source: AudioScheduledSourceNode): void {
    this.effects.add(source);
    source.onended = () => this.effects.delete(source);
  }

  /** 演出、乘车互斥。切换场景时取消短音并快速淡出持续音。 */
  stopEffects(): void {
    const now = this.ctx?.currentTime ?? 0;
    for (const source of this.effects) source.stop(now);
    this.effects.clear();
    for (const gain of [this.windGain, this.rumbleGain]) {
      gain?.gain.cancelScheduledValues(now);
      gain?.gain.setTargetAtTime(0, now, 0.016);
    }
  }

  ballTap(): void {
    this.tone(294, 0.22, 0.16, "sine", 124);
    this.burst({ dur: 0.11, gain: 0.22, type: "bandpass", from: 840, to: 350 });
  }

  trainBell(): void {
    this.tone(730, 1.15, 0.105);
    this.tone(1486, 0.66, 0.045);
    this.tone(2030, 0.38, 0.018);
  }

  brake(): void {
    this.burst({ dur: 1.45, gain: 0.23, type: "bandpass", from: 2450, to: 580, attack: 0.21 });
  }

  /** 水花：power 0–2 */
  splash(power = 1): void {
    this.burst({ dur: 0.42 + power * 0.1, gain: 0.28 * power, type: "bandpass", from: 1800, to: 320, q: 0.7, attack: 0.004 });
    this.burst({ dur: 0.22, gain: 0.16 * power, type: "highpass", from: 3200, to: 1400, q: 0.5 });
  }

  /** 俯冲风啸：power 0–1.5 */
  whoosh(power = 1): void {
    this.burst({ dur: 0.75, gain: 0.3 * power, type: "bandpass", from: 260, to: 1500, q: 1.1, attack: 0.12 });
  }

  /** 链条/接缝卡嗒 */
  clack(power = 1): void {
    this.burst({ dur: 0.075, gain: 0.14 * power, type: "bandpass", from: 1400, to: 700, q: 2.2, attack: 0.002 });
    this.tone(96 + Math.random() * 20, 0.055, 0.11 * power, "square");
  }

  private tone(freq: number, dur: number, gain: number, type: OscillatorType = "sine", slideTo?: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.02, dur * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(this.master);
    this.trackEffect(osc);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** 到站/完成一圈的清脆铃音 */
  chime(base = 660): void {
    const notes = [1, 1.26, 1.5, 2];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.tone(base * n, 0.5, 0.12, "triangle"), i * 105);
    });
  }

  /** 单声鸟鸣（两三个短促滑音） */
  chirp(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const base = 2100 + Math.random() * 1900;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + i * (0.075 + Math.random() * 0.05);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      const f0 = base * (0.9 + Math.random() * 0.3);
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f0 * (1.25 + Math.random() * 0.5), t + 0.045);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.82, t + 0.09);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      osc.connect(g).connect(this.master!);
      osc.start(t);
      osc.stop(t + 0.12);
    }
  }

  /** 观众欢呼（短促的噪声涌动，用于谢幕/过圈） */
  cheer(power = 1): void {
    this.burst({ dur: 1.5, gain: 0.13 * power, type: "bandpass", from: 900, to: 1500, q: 0.5, attack: 0.35 });
    this.burst({ dur: 1.1, gain: 0.09 * power, type: "bandpass", from: 2200, to: 1800, q: 0.6, attack: 0.4 });
  }

  /** 环境音：按主题随机播放鸟鸣，update 里驱动定时 */
  startAmbience(kind: "aviary" | "farm" | "aquarium" | "park"): void {
    this.ambience = kind;
    this.ambClock = 0;
    this.ambTimer = 1.2 + Math.random() * 1.8;
  }

  stopAmbience(): void {
    this.ambience = null;
  }

  /** 旋转木马八音盒：3/4 拍圆舞曲，边走边循环 */
  startMusic(): void {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.musicStep = 0;
    this.musicNext = this.ctx.currentTime + 0.15;
    const tick = () => {
      if (!this.musicOn || !this.ctx) return;
      const beat = 0.34;
      const melody = [
        587.3, 698.5, 880.0, 698.5, 587.3, 523.3, 587.3, 0,
        659.3, 784.0, 987.8, 784.0, 659.3, 587.3, 659.3, 0,
        698.5, 880.0, 1046.5, 880.0, 698.5, 659.3, 587.3, 523.3,
        587.3, 698.5, 659.3, 587.3, 523.3, 493.9, 523.3, 0,
      ];
      const bass = [146.8, 196.0, 174.6, 130.8];
      while (this.musicNext < this.ctx.currentTime + 0.45) {
        const t = this.musicNext;
        const step = this.musicStep % melody.length;
        const f = melody[step];
        if (f > 0) this.note(f, t, beat * 1.5, 0.075, "triangle");
        if (step % 8 === 0) this.note(bass[Math.floor(step / 8) % bass.length], t, beat * 3.4, 0.06, "sine");
        if (step % 4 === 2) this.note(f * 2, t + beat * 0.5, beat * 0.5, 0.028, "sine");
        this.musicNext += beat;
        this.musicStep += 1;
      }
    };
    tick();
    this.musicTimer = window.setInterval(tick, 180);
  }

  stopMusic(): void {
    this.musicOn = false;
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = 0;
  }

  private note(freq: number, at: number, dur: number, gain: number, type: OscillatorType): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  /** 每帧驱动环境音计时 */
  update(dt: number): void {
    if (!this.ctx || this.muted) return;
    if (this.ambience) {
      this.ambClock += dt;
      this.ambTimer -= dt;
      if (this.ambTimer <= 0) {
        if (this.ambience === "aviary" || this.ambience === "farm") this.chirp();
        else if (this.ambience === "aquarium") this.tone(320 + Math.random() * 200, 0.5, 0.02, "sine", 180);
        this.ambTimer = 1.6 + Math.random() * 3.4;
      }
    }
  }

  dispose(): void {
    document.removeEventListener("visibilitychange", this.syncOutput);
    this.stopEffects();
    this.stopMusic();
    this.stopAmbience();
    try {
      this.windSrc?.stop();
      this.rumbleSrc?.stop();
    } catch {
      /* 已停止时忽略 */
    }
    this.windSrc = this.rumbleSrc = null;
    this.windGain = this.rumbleGain = null;
    void this.ctx?.close();
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
  }
}

export const audio = new AudioEngine();
