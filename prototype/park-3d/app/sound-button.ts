import { audio } from "../core/audio";

export function bindSoundButton(button: HTMLButtonElement): () => void {
  const sync = (muted: boolean) => {
    button.textContent = muted ? "开声音" : "静音";
    button.setAttribute("aria-label", muted ? "开启声音" : "静音");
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
