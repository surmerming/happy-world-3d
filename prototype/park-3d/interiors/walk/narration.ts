import { english, voiceFolder } from "../../locale";
import { audio } from "../../core/audio";

export function lessonClip(base: string, key: string, part: "ask" | "explain") {
  // The original Chinese beluga recording predates the move to Beluga Hall.
  const file = !english && key === "beluga/beluga" ? "polar-beluga" : key.replace("/", "-");
  return base + "lesson-voice/" + voiceFolder + file + "-" + part + ".mp3";
}

// One media element per visit. A new prompt immediately interrupts the old one.
export class Narration {
  private readonly player = new Audio();
  private url = "";
  private readonly unsubscribe = audio.onMuteChange((muted) => {
    if (muted) this.player.pause();
    else this.repeat();
  });
  get speaking() {
    return !this.player.paused && !this.player.ended && !this.player.error && this.player.readyState >= 2;
  }
  play(url: string) {
    this.stop();
    this.url = url;
    this.repeat();
  }
  repeat() {
    if (!this.url || audio.isMuted) return;
    this.player.src = this.url;
    void this.player.play().catch(() => {
      /* The listen button provides a fresh user gesture. */
    });
  }
  stop() {
    this.url = "";
    this.player.pause();
  }
  dispose() {
    this.unsubscribe();
    this.stop();
    this.player.removeAttribute("src");
    this.player.load();
  }
}
