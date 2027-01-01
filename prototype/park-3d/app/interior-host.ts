/* 设施内部场景宿主：在 overlay 层中创建 / 销毁 InteriorScene。 */
import { garden } from "../world/garden/pose";
import type { InteriorScene } from "../interiors";
import type { Facility, ParkConfig } from "../core/types";
import type { ParkScene } from "../world/scene";
import { ASSET_BASE } from "./dom";

export interface InteriorHostDeps {
  config: ParkConfig;
  layer: HTMLElement;
  getWorld(): ParkScene | null;
  getInterior(): InteriorScene | null;
  setInterior(interior: InteriorScene | null): void;
  closeDetail(): void;
  onExitTo(f: Facility): void;
}

export interface InteriorHostApi {
  open(f: Facility, stop?: string): Promise<void>;
}

export function createInteriorHost(deps: InteriorHostDeps): InteriorHostApi {
  const { config, layer } = deps;

  let loading = false;
  async function open(f: Facility, stop?: string): Promise<void> {
    const key = f.interior;
    if (!key || loading || deps.getInterior()) return;
    const source = config.interiors[key];
    const cfg =
      stop && source?.walk
        ? { ...source, walk: { ...source.walk, initialStop: stop } }
        : source;
    if (!cfg) return;
    const world = deps.getWorld();
    if (world?.isRiding()) world.stopRide();
    deps.closeDetail();
    layer.hidden = false;
    world?.setActive(false);
    loading = true;
    let interior: InteriorScene | undefined;
    try {
      const { InteriorScene } = await import("../interiors");
      interior = new InteriorScene(
        layer,
        cfg,
        ASSET_BASE,
        `${ASSET_BASE}${config.assets.draco}`,
        {
          treeLibrary: world?.treeLibrary,
          garden: garden ? (world ?? undefined) : undefined,
          onExit: () => {
            deps.setInterior(null);
            layer.hidden = true;
            layer.innerHTML = "";
            deps.getWorld()?.setActive(true);
            if (deps.getWorld()) deps.onExitTo(f);
          },
        },
      );
      deps.setInterior(interior);
      loading = false;
      await interior.enter();
    } catch (err) {
      if (interior && deps.getInterior() !== interior) return;
      loading = false;
      console.error("[park] 内部场景加载失败", err);
      interior?.dispose();
      layer.replaceChildren();
      deps.setInterior(null);
      layer.hidden = true;
      deps.getWorld()?.setActive(true);
      if (deps.getWorld()) deps.onExitTo(f);
    }
  }

  return { open };
}
