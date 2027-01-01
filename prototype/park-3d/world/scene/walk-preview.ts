import { digCamp } from "../surfaces/dig-camp";
import { roundedPlayMats } from "../surfaces/play-court";
import * as THREE from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ParkConfig } from "../../core/types";
import { makeWaterMaterial } from "../../interiors/common/effects";
import { WalkWorld } from "../../interiors/walk/actors";
import { ResidentModels } from "../../interiors/walk/resident-models";
import { RealBirdFlock } from "../../interiors/walk/realbirds";

// Map coordinates (Y up) and uniform scales. Keep each walk's local layout intact.
type Site = [x: number, y: number, z: number, scale: number];
const sites: Record<string, [Site, Site]> = {
  petting_zoo: [
    [99, 0.23, -19.75, 0.7],
    [101, 0.22, -17, 0.7],
  ],
  savanna: [
    [130, 0.24, -17.5, 0.52],
    [155.6, 0.22, -10.3, 0.23],
  ],
  fossil_dig: [
    [126, 0.2, 88, 0.76],
    [126, 0.15, 88, 0.62],
  ],
  cheer_playland: [
    [108, 0.24, 22, 1],
    [108, 0.15, 22, 0.84],
  ],
  forest: [
    [52, 0.24, -87, 0.82],
    [54, 0.14, -92, 0.57],
  ],
  wetlands: [
    [-162, 0.12, 8, 0.71],
    [-174, 0.15, 6, 0.48],
  ],
};

export async function installWalkPreviews(
  exterior: Promise<THREE.Group>,
  loader: GLTFLoader,
  config: ParkConfig,
  base: string,
  garden: boolean,
) {
  const occupied: ((x: number, z: number) => boolean)[] = [];
  const exhibits: {
    model: THREE.Group;
    theme: "farm" | "savanna";
    world: WalkWorld;
    residents?: ResidentModels;
  }[] = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const noFeeding = new Map<string, number>();
  let aviary: THREE.Group | undefined;
  let flock: RealBirdFlock | undefined;
  let water: THREE.ShaderMaterial | undefined;
  await Promise.all(
    Object.entries(sites).map(async ([id, layouts]) => {
      const key = config.facilities.find((f) => f.id === id)?.interior;
      if (!key) return;
      const [x, y, z, s] = layouts[garden ? 0 : 1];
      const asset = await loader
        .loadAsync(base + config.interiors[key].glb)
        .catch((error) => {
          console.warn("Keeping original map model", id, error);
        });
      if (!asset) return;
      const root = await exterior;
      const old = root.getObjectByName("POI__" + id);
      if (!old && id !== "savanna") return;
      const model = asset.scene;
      model.name = "POI__" + id;
      model.position.set(x, y, z);
      model.scale.setScalar(s);
      if (id === "savanna" || id === "petting_zoo") {
        const world = new WalkWorld();
        world.setupWater(model);
        if (id === "savanna") {
          model.getObjectByName("SavannaBackdrop")?.removeFromParent();
          model.rotation.y = garden ? Math.PI / 2 : Math.PI;
        } else {
          world.setupFarm(null, model);
          if (garden) {
            model.rotation.y = Math.atan2(112 - x, -6 - z);
            const path = new THREE.Mesh(
              new THREE.BoxGeometry(4, 0.1, 5),
              new THREE.MeshStandardMaterial({ color: 0xe2b978 }),
            );
            path.position.set(0, 0.07, 24.7);
            model.add(path);
          }
        }
        exhibits.push({ model, world, theme: id === "savanna" ? "savanna" : "farm" });
      }
      if (garden && id === "fossil_dig") digCamp(model);
      if (garden && id === "cheer_playland") roundedPlayMats(model);
      if (id === "forest")
        root.getObjectByName("ENV__bamboo")?.removeFromParent();
      if (id === "wetlands") {
        aviary = model;
        for (const node of model.children)
          if (node.name.startsWith("BIRD__")) node.visible = false;
        const pond = model.getObjectByName("WATER__pond");
        if (pond instanceof THREE.Mesh) {
          water = makeWaterMaterial("#3aa7c0", "#b4f0f4");
          pond.material = water;
        }
        if (garden) {
          // The baked water and old birds shared a mesh. Fill the marsh beneath the island.
          const basin = new THREE.Mesh(
            new THREE.BoxGeometry(45, 0.25, 60),
            new THREE.MeshStandardMaterial({ color: 0x437e76 }),
          );
          basin.position.set(x, -0.65, z);
          root.add(basin);
          // Aim the entrance at the existing boardwalk endpoint (-155, 23).
          model.rotation.y = Math.atan2(-155 - x, 23 - z);
        }
      }
      old?.removeFromParent();
      root.add(model);
      let anchor = root.getObjectByName("anchor_" + id);
      if (!anchor) {
        anchor = new THREE.Group();
        anchor.name = "anchor_" + id;
        root.add(anchor);
      }
      anchor.position.set(x, (id === "forest" ? 23 : id === "wetlands" ? 18 : 13) * s, z);
      if (id === "savanna") {
        occupied.push((tx, tz) =>
          Math.abs(tx - x) < (garden ? 22 : 27) * s && Math.abs(tz - z) < (garden ? 27 : 22) * s
        );
        return;
      }
      occupied.push((tx, tz) =>
        id === "fossil_dig"
          ? Math.abs(tx - x) < 17 * s && Math.abs(tz - z) < 18 * s
          : id === "cheer_playland"
          ? Math.abs(tx - x) < 16 * s && Math.abs(tz - z) < 14 * s
          : Math.hypot(tx - x, tz - z) < 25 * s,
      );
    }),
  );
  return {
    clearSites(items: number[][]) {
      for (let i = items.length - 1; i >= 0; i--) {
        const [, x, , z] = items[i];
        if (occupied.some((inside) => inside(x, z))) items.splice(i, 1);
      }
    },
    update(camera: THREE.Vector3, time: number, dt: number) {
      for (const exhibit of exhibits) {
        const { model, theme, world } = exhibit;
        if (camera.distanceTo(model.position) > 220) continue;
        if (!exhibit.residents) {
          exhibit.residents = new ResidentModels();
          exhibit.residents.mount(model, theme);
        }
        const still = theme === "farm" && reduced.matches;
        world.update(still ? 0 : dt, still ? 0 : time, noFeeding);
        exhibit.residents.update(still ? 0 : time);
      }
      if (water) water.uniforms.uTime.value = time;
      // Defer the six wildlife downloads until the aviary is close enough to see.
      if (!aviary) return;
      const near = camera.distanceTo(aviary.position) <= 220;
      flock?.setVisible(near);
      if (!near) return;
      if (!flock) {
        flock = new RealBirdFlock(aviary);
        flock.install(aviary);
      }
      flock.update(dt, time);
    },
    dispose() {
      for (const { world, residents } of exhibits) {
        residents?.dispose();
        world.dispose();
      }
      flock?.dispose();
    },
  };
}
