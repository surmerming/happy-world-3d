export interface Category {
  name: string;
  color: string;
}

export interface Facility {
  id: string;
  name: string;
  nameEn: string;
  category: string;
  summary: string;
  desc: string;
  highlights: string[];
  tags: string[];
  viewDistance: number;
  interior?: string;
}

export interface Station {
  id: string;
  name: string;
  nameEn: string;
  facility: string;
  alternate?: string;
}

export interface TimelineEvent {
  at: number;
  type: "shake" | "flash" | "mist";
  duration: number;
  intensity?: number;
  color?: string;
}

export interface HotspotConfig {
  id: string;
  title: string;
  desc: string;
  /** 直接指定讲解点世界坐标（优先于 GLB 里的 HOTSPOT__ 节点） */
  at?: [number, number, number];
}

export interface RideConfig {
  type: "spin" | "coaster" | "raft" | "tower" | "drive" | "kart";
  seat: string;
  rotor?: string;
  ponyPrefix?: string;
  cupPrefix?: string;
  cupSpin?: number;
  spinSpeed?: number;
  bobAmp?: number;
  bobSpeed?: number;
  track?: string;
  carPrefix?: string;
  carSpacing?: number;
  speed?: number;
  overview?: string;
  target?: [number, number, number];
  // 高空蹦极塔
  carriage?: string;
  topHeight?: number;
  liftDur?: number;
  holdDur?: number;
  dropDur?: number;
  bounceHeight?: number;
  // 文案覆盖
  kicker?: string;
  startLabel?: string;
  statusLabel?: string;
  hint?: string;
}

export interface ShowConfig {
  type: "dolphin" | "sealion" | "beluga" | "lake";
  seat: string;
  overview: string;
  duration: number;
  acts: { at: number; name: string }[];
  waterY?: number;
  pool?: [number, number, number, number];
  lookAt?: [number, number, number];
}

export interface WalkConfig {
  initialStop?:string;
  theme:
    | "aquarium"
    | "aviary"
    | "savanna"
    | "farm"
    | "ocean"
    | "polar"
    | "gate"
    | "restaurant"
    | "forest"
    | "splash"
    | "playland"
    | "fossil"
    | "service";
  /** 向导路线离讲解点往场地中心收的比例（走廊式展区调大，默认 0.2） */
  tourInset?: number;
  speed?: number;
  /** 圆形广场北侧连接的步行街，范围从广场中心向负 Z 延伸。 */
  avenue?: { halfWidth: number; endZ: number };
  boundsCircle?: [number, number, number];
  avoid?: [number, number, number, number];
  avoids?: [number, number, number, number][];
  yaw?: number;
}

export type InteriorKind = "cinema" | "ride" | "show" | "walk";

export interface InteriorConfig {
  kind?: InteriorKind;
  glb: string;
  badge?: string;
  title?: string;
  titleEn?: string;
  kicker?: string;
  intro?: string;
  enterLabel?: string;
  lighting?: "cinema" | "day" | "ocean";
  bg?: string;
  cameras: Record<string, string>;
  // 5D 影院
  screen?: string;
  motion?: string;
  mistAnchor?: string;
  media?: string;
  film?: { title: string; titleEn: string; duration: number };
  timeline?: TimelineEvent[];
  // 乘骑 / 演出 / 步行游览
  ride?: RideConfig;
  show?: ShowConfig;
  walk?: WalkConfig;
  hotspots?: HotspotConfig[];
}

export interface ParkConfig {
  park: {
    name: string;
    nameEn: string;
    subtitle: string;
    searchPlaceholder: string;
    rideLabel: string;
  };
  assets: {
    exterior: string;
    draco: string;
    interiors: Record<string, string>;
  };
  categories: Record<string, Category>;
  facilities: Facility[];
  stations: Station[];
  interiors: Record<string, InteriorConfig>;
}

export type RideView = "fp" | "map" | "seat" | "bird" | "cinema";

export interface RideState {
  riding: boolean;
  paused: boolean;
  nonstop: boolean;
  view: RideView;
  nextStation: Station | null;
  station: Station | null;
}