/* 程序化低模植被、路灯、长椅与糖果色小火车模块门面。 */
export { buildTreeGeometries } from "./trees";
export {
  loadTreeLibrary,
  treeGroup,
  type TreeLevel,
  type TreeLibrary,
  type TreeManifest,
  type TreeSpecies,
} from "./tree-assets";
export { buildLodTrees, planTrees, pickBroadTree, type LodTrees, type TreePlacement } from "./tree-lod";
export { buildPropGeometries } from "./scatter";
export { buildEngine, buildCarriage } from "./train-parts";
