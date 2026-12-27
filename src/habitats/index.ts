import type * as T from "three";
import type { HabitatBuilder } from "./types";
import { buildPandaHabitat } from "./giant-panda";

// Animals with an authored 3D enclosure. Others keep the rotating-model exhibit.
const habitats: Record<string, HabitatBuilder> = {
  "giant-panda": buildPandaHabitat,
};

export const hasHabitat = (key: string) => key in habitats;
export const buildHabitat = (key: string, renderer: T.WebGLRenderer) =>
  habitats[key](renderer);