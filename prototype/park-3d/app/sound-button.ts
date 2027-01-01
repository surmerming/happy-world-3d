import { tr } from "../locale";
import { audio } from "../core/audio";

export function bindSoundButton(button: HTMLButtonElement): () => void {
  const sync = (muted: boolean) => {
    button.textContent = muted ? tr("开声音", "Unmute") : tr("静音", "Mute");
    button.setAttribute("aria-label", muted ? tr("开启声音", "Turn sound on") : tr("静音", "Mute"));
  };
  const toggle = () => {
    audio.ensure();
    audio.toggleMuted();
  };
  sync(audio.isMuted);
  button.addEventListener("click", toggle);
  const off = audio.onMuteChange(sync);
  return () => {
    off();
    button.removeEventListener("click", toggle);
  };
}
