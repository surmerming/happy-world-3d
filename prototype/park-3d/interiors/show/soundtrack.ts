import { audio } from "../../core/audio";
import { voiceFolder } from "../../locale";

const programs = {
  dolphin: { host: [0.38, 5, 12, 17.55, 28.65], applause: [11.4, 20.15, 32.4] },
  sealion: {
    host: [0.38, 7.6, 12.55, 19.1, 27.9],
    applause: [10.9, 18.45, 30.35],
  },
  beluga: {
    host: [0.45, 4.1, 11.65, 16.65, 23.7, 32.1],
    applause: [9.15, 22.5, 36.25],
  },
};
type Theatre = keyof typeof programs;
type Playing = NonNullable<ReturnType<typeof audio.playClip>>;

// One score per room. Keep only the current language in memory and use the
// animation clock for seeking, including a suspended tab or a late download.
export class Soundtrack {
  private readonly clips = new Map<string, AudioBuffer>();
  private readonly controller = new AbortController();
  private readonly active = new Map<string, Playing>();
  private ducked = false;
  private readonly program;

  constructor(
    private readonly type: Theatre,
    base: string,
  ) {
    this.program = programs[type];
    const load = async (key: string, file: string) => {
      const { signal } = this.controller;
      try {
        const res = await fetch(base + "show-audio/" + file + ".mp3", {
          signal,
        });
        if (!res.ok) throw Error(String(res.status));
        const buffer = await audio.decodeClip(await res.arrayBuffer());
        if (!signal.aborted) this.clips.set(key, buffer);
      } catch (error) {
        if (!signal.aborted) console.warn("Show clip unavailable", file, error);
      }
    };
    this.program.host.forEach(
      (_, i) => void load("host" + i, voiceFolder + type + "-" + i),
    );
    void load("music", type);
    void load("dive", "dive");
    void load("claps", "claps");
  }

  get finale() {
    return this.program.applause.at(-1)!;
  }

  private sync(key: string, offset: number, level: number) {
    const clip = this.clips.get(key);
    if (!clip || offset < 0 || offset >= clip.duration) return;
    let playing = this.active.get(key);
    if (
      playing &&
      Math.abs(playing.source.context.currentTime - playing.origin - offset) >
        0.24
    ) {
      playing.source.stop();
      this.active.delete(key);
      playing = undefined;
    }
    if (!playing) {
      playing = audio.playClip(clip, offset, level);
      if (playing) this.active.set(key, playing);
    }
    return playing;
  }

  update(t: number, previous: number) {
    let speaking = false;
    this.program.host.forEach((at, i) => {
      if (this.sync("host" + i, t - at, 0.88)) speaking = true;
    });
    const level = speaking ? 0.16 : 0.45;
    const music = this.sync("music", t, level);
    if (music && speaking !== this.ducked) {
      const now = music.source.context.currentTime;
      music.gain.gain.setTargetAtTime(level, now, speaking ? 0.045 : 0.22);
    }
    this.ducked = speaking;
    this.program.applause.forEach((at, i) => {
      if (previous >= at || t < at) return;
      const finale = i === this.program.applause.length - 1;
      const claps = this.clips.get("claps");
      if (claps)
        audio.playClip(
          claps,
          0,
          finale ? 0.62 : 0.33,
          1 + (i - 2) * 0.045,
          finale ? 3.65 : 1.55,
        );
      else audio.cheer(finale ? 1.6 : 0.8);
    });
  }

  landing(power: number, actor: number) {
    const dive = this.clips.get("dive");
    if (!dive) return false;
    const pitch =
      this.type === "beluga" ? 0.88 : this.type === "sealion" ? 1.12 : 1;
    audio.playClip(
      dive,
      0,
      power * (this.ducked ? 0.24 : 0.37),
      pitch + actor * 0.035,
    );
    return true;
  }

  stop() {
    audio.stopEffects();
    this.active.clear();
    this.ducked = false;
  }

  dispose() {
    this.controller.abort();
    this.clips.clear();
    this.stop();
  }
}
