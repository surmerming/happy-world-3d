/* 新步行主题世界工厂：按主题创建对应世界模块，旧主题返回 null 由 actors.ts 处理。 */
import type { WalkConfig } from "../../../core/types";
import { GateWorld } from "./gate";
import { ForestWorld } from "./forest";
import { SplashWorld } from "./splash";
import { PlaylandWorld } from "./playland";
import { FossilWorld } from "./fossil";
import { RestaurantWorld } from "./restaurant";
import { ServiceWorld } from "./service";
import type { WalkThemeWorld } from "./types";

export type { WalkThemeWorld } from "./types";

export function createThemeWorld(theme: WalkConfig["theme"]): WalkThemeWorld | null {
  switch (theme) {
    case "gate":
      return new GateWorld();
    case "restaurant":
      return new RestaurantWorld();
    case "forest":
      return new ForestWorld();
    case "splash":
      return new SplashWorld();
    case "playland":
      return new PlaylandWorld();
    case "fossil":
      return new FossilWorld();
    case "service":
      return new ServiceWorld();
    default:
      return null;
  }
}