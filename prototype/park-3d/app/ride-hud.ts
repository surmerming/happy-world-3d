import { audio } from "../core/audio";
import { tr, voiceFolder } from "../locale";
/* 小火车游园按钮、视角切换与到站下车 HUD。 */
import type { ParkConfig, RideState, Station } from "../core/types";
import type { ParkScene } from "../world/scene";
import { bindSoundButton } from "./sound-button";
import { $, ASSET_BASE } from "./dom";

export interface RideHudDeps {
  config: ParkConfig;
  getWorld(): ParkScene | null;
  onBeforeRide(): void;
  onSelectFacility(id: string, opts?: { focus?: boolean }): void;
}

export interface RideHudApi {
  update(state: RideState): void;
}

export function setupRideHud(deps: RideHudDeps): RideHudApi {
  bindSoundButton($<HTMLButtonElement>("trainSound"));
  const { config } = deps;
  let currentStation: Station | null = null;
  const primary = $("rideGetOff");
  const defaultLabel = primary.textContent;
  const alternate = document.createElement("button");
  alternate.type = "button";
  alternate.id = "rideAlternate";
  alternate.className = "btn-primary";
  alternate.hidden = true;
  primary.after(alternate);
  const destinations = new Map(config.facilities.map(f => [f.id, f.name]));

  const nonstop = $("trainNonstop");
  nonstop.addEventListener("click", () => deps.getWorld()?.toggleNonstop());
  const announcement = new Audio();
  let destination: string | undefined;
  function announce(): void {
    announcement.pause();
    if (!destination || audio.isMuted || document.hidden) return;
    announcement.src = `${ASSET_BASE}train-voice/${voiceFolder}${destination}.mp3`;
    void announcement.play().catch(() => {}); // 无法播放时仍显示站名
  }
  audio.onMuteChange(announce);
  document.addEventListener("visibilitychange", announce);

  function update(state: RideState): void {
    nonstop.setAttribute("aria-pressed", String(state.nonstop));
    nonstop.textContent = tr("到站不停", "Nonstop");
    const next = state.riding && !state.paused ? state.nextStation?.id : undefined;
    if (next !== destination) {
      destination = next;
      announce();
    }
    const btn = $("trainBtn");
    const label = $("trainBtnLabel");
    const viewBtn = $<HTMLButtonElement>("viewToggle");
    const hud = $("rideHud");
    const status = $("rideStatus");
    const prompt = $("ridePrompt");
    const promptText = $("ridePromptText");
    btn.classList.toggle("riding", state.riding);
    document.body.classList.toggle("riding", state.riding);
    label.textContent = state.riding ? tr("结束游园", "End ride") : config.park.rideLabel;
    viewBtn.hidden = !state.riding;
    viewBtn.textContent = document.body.classList.contains("garden") ? ({fp:tr("跟随视角","Follow"),map:tr("车厢视角","Window"),seat:tr("电影视角","Cinema"),cinema:tr("鸟瞰视角","Bird’s eye"),bird:tr("车头视角","Engine")})[state.view] : state.view === "fp" ? tr("切换全图视角", "Map view") : tr("切换第一人称", "Rider view");
    hud.hidden = !state.riding;
    const stopped = state.riding && state.paused && !!state.station;
    hud.classList.toggle("prompt", stopped);
    if (stopped && state.station) {
      currentStation = state.station;
      const other = currentStation.alternate;
      alternate.hidden = !other;
      alternate.textContent = other ? destinations.get(other) ?? "" : "";
      primary.textContent = other ? destinations.get(currentStation.facility) ?? defaultLabel : defaultLabel;
      status.textContent = `${tr("已到达 ", "Arrived at ")}${state.station.name}`;
      prompt.hidden = false;
      promptText.textContent = `${tr("到达 ", "At ")}${state.station.name} · ${tr("是否下车参观？", "Get off here?")}`;
    } else {
      currentStation = null;
      prompt.hidden = true;
      status.textContent = state.nextStation ? `${tr("正在行驶 · 下一站：", "Next stop · ")}${state.nextStation.name}` : tr("小火车环园行驶中", "Touring the park");
    }
  }

  $("trainBtn").addEventListener("click", () => {
    const world = deps.getWorld();
    if (!world) return;
    if (world.isRiding()) {
      world.stopRide();
      world.resetView();
      return;
    }
    deps.onBeforeRide();
    world.startRide();
  });
  $("viewToggle").addEventListener("click", () => deps.getWorld()?.toggleRideView());
  $("rideContinue").addEventListener("click", () => deps.getWorld()?.continueRide());
  function getOff(fid?: string) {
    const world = deps.getWorld();
    if (!fid || !world) return;
    world.stopRide();
    deps.onSelectFacility(fid, { focus: true });
  }
  primary.onclick = () => getOff(currentStation?.facility);
  alternate.onclick = () => getOff(currentStation?.alternate);

  return { update };
}