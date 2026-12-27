import { audio } from "../../core/audio";

// One media element per visit. A new prompt immediately interrupts the old one.
export class Narration {
  private readonly player = new Audio();
  private url = "";
  private readonly unsubscribe = audio.onMuteChange((muted) => {
    if (muted) this.player.pause();
    else this.repeat();
  });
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
