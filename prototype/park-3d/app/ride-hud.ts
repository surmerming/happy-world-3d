/* 小火车游园按钮、视角切换与到站下车 HUD。 */
import type { ParkConfig, RideState, Station } from "../core/types";
import type { ParkScene } from "../world/scene";
import { bindSoundButton } from "./sound-button";
import { $ } from "./dom";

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

  function update(state: RideState): void {
    const btn = $("trainBtn");
    const label = $("trainBtnLabel");
    const viewBtn = $<HTMLButtonElement>("viewToggle");
    const hud = $("rideHud");
    const status = $("rideStatus");
    const prompt = $("ridePrompt");
    const promptText = $("ridePromptText");
    btn.classList.toggle("riding", state.riding);
    document.body.classList.toggle("riding", state.riding);
    label.textContent = state.riding ? "结束游园" : config.park.rideLabel;
    viewBtn.hidden = !state.riding;
    viewBtn.textContent = state.view === "fp" ? "切换全图视角" : "切换第一人称";
    hud.hidden = !state.riding;
    const stopped = state.riding && state.paused && !!state.station;
    hud.classList.toggle("prompt", stopped);
    if (stopped && state.station) {
      currentStation = state.station;
      status.textContent = `已到达 ${state.station.name}`;
      prompt.hidden = false;
      promptText.textContent = `到达 ${state.station.name} · 是否下车参观？`;
    } else {
      currentStation = null;
      prompt.hidden = true;
      status.textContent = state.nextStation ? `正在行驶 · 下一站：${state.nextStation.name}` : "小火车环园行驶中";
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
  $("rideGetOff").addEventListener("click", () => {
    const world = deps.getWorld();
    if (!currentStation || !world) return;
    const fid = currentStation.facility;
    world.stopRide();
    deps.onSelectFacility(fid, { focus: true });
  });

  return { update };
}