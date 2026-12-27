import * as T from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ParkConfig } from "../../core/types";
import { makeWaterMaterial } from "../../interiors/common/effects";

// Garden coordinates for the origin of each interactive GLB (Y up).
const sites: Record<string, [number, number, number, number]> = {
  dolphin_theater: [-134, 0.42, -74, 0.84],
  beluga_theater: [-94, 0.4, -90, 0.6],
  sea_lion_theater: [56, 0.4, -42, 0.56],
  river_rafting: [-102, 0, 3, 1],
};

// Fabric follows the 16.6 m arch ribs in interior_scene_shows.py.
// Leave the central skylight open for the approach from above.
export function addAwnings(root: T.Group, id: string) {
  if (id !== "dolphin_theater" && id !== "beluga_theater") return;
  const white = id === "beluga_theater";
  const fabric = new T.MeshStandardMaterial({
    color: white ? 0xe2f4f8 : 0x195b97,
    side: T.DoubleSide,
    roughness: 0.73,
  });
  const trim = new T.MeshStandardMaterial({ color: 0xffefcd });
  for (const sign of [-1, 1]) {
    const geo = new T.PlaneGeometry(1, 1, 16, 12);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) + 0.5;
      const z = 12.5 + 10 * p.getY(i);
      const a = 0.04 + t * 1.12;
      const r = 16.6 - 0.4 * Math.sin(((z - 7.5) * Math.PI) / 5) ** 2;
      p.setXYZ(i, sign * r * Math.cos(a), 0.25 + r * Math.sin(a), z);
    }
    geo.computeVertexNormals();
    const cloth = new T.Mesh(geo, fabric);
    cloth.castShadow = cloth.receiveShadow = true;
    root.add(cloth);
    const edge = new T.Mesh(new T.CylinderGeometry(0.16, 0.16, 10, 8), trim);
    edge.rotation.x = Math.PI / 2;
    edge.position.set(
      sign * 16.6 * Math.cos(1.16),
      0.25 + 16.6 * Math.sin(1.16),
      12.5,
    );
    root.add(edge);
  }
}

export async function installTheaters(
  root: T.Group,
  loader: GLTFLoader,
  config: ParkConfig,
  base: string,
) {
  await Promise.all(
    Object.entries(sites).map(async ([id, [x, y, z, s]]) => {
      if (!id.endsWith("_theater")) return;
      const old = root.getObjectByName("POI__" + id);
      if (!old) return;
      try {
        const model = (await loader.loadAsync(base + config.interiors[id].glb))
          .scene;
        model.name = old.name;
        addAwnings(model, id);
        model.position.set(x, y, z);
        model.scale.setScalar(s);
        const water = model.getObjectByName("WATER__pool");
        if (water instanceof T.Mesh) water.material = makeWaterMaterial();
        // Pose the idle swimmers above the surface for the map.
        for (const actor of model.children) {
          if (!/^ACTOR__(dolphin|beluga)/.test(actor.name)) continue;
          actor.position.y = 0.34;
          actor.rotation.set(-0.24, actor.position.x < 0 ? 1.2 : -1.2, 0);
        }
        // The map has one combined spray mesh. Remove the old pool jets but retain the waterfalls.
        const spray = root.getObjectByName("ENV__spray");
        if (spray instanceof T.Mesh && spray.geometry.index) {
          const geo = spray.geometry,
            pos = geo.attributes.position,
            idx = geo.index;
          const keep: number[] = [];
          for (let i = 0; i < idx.count; i += 3) {
            const j = idx.getX(i);
            if (Math.hypot(pos.getX(j) - x, pos.getZ(j) - z) > 7)
              keep.push(j, idx.getX(i + 1), idx.getX(i + 2));
          }
          geo.setIndex(keep);
        }
        old.removeFromParent();
        root.add(model);
      } catch (error) {
        console.warn("Keeping compact theater", id, error);
      }
    }),
  );
}

// Share only the local scenery. Never reparent the live map or dispose its buffers.
export function neighborhood(world: T.Scene, id: string) {
  const site = sites[id];
  if (!site || !world.getObjectByName("POI__" + id)) return;
  const [x, y, z, s] = site;
  const group = new T.Group();
  group.name = "GardenBackdrop";
  group.scale.setScalar(1 / s);
  group.position.set(-x / s, -y / s, -z / s);
  const river = id === "river_rafting";
  const region = new T.Sphere(new T.Vector3(x, 0, z), river ? 115 : 72);
  const box = new T.Box3();
  // Each WebGL renderer registers disposal listeners. Give it its own handles,
  // retaining the static vertex arrays and image sources across visits.
  const materials = new Map<T.Material, T.Material>();
  function localMaterial(source: T.Material) {
    const cached = materials.get(source);
    if (cached) return cached;
    const mat = source.clone();
    for (const [key, value] of Object.entries(mat)) {
      if (value instanceof T.Texture) Reflect.set(mat, key, value.clone());
    }
    materials.set(source, mat);
    return mat;
  }
  world.updateMatrixWorld(true);
  world.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh) || obj.userData.poiId === id) return;
    if (!(obj instanceof T.InstancedMesh)) {
      if (
        !/^(ENV__|POI__|TRACK__|LAKE__|RAFT__)/.test(obj.name) &&
        !obj.userData.poiId
      )
        return;
      if (obj.name === "ENV__spray" || obj.name === "ENV__glazing") return;
      if (river && /^(RAFT__|ENV__river_|ENV__rapids)/.test(obj.name)) return;
      if (!box.setFromObject(obj).intersectsSphere(region)) return;
    }
    const copy = obj.clone(false);
    const geo = new T.BufferGeometry();
    geo.setIndex(obj.geometry.index);
    for (const key of Object.keys(obj.geometry.attributes))
      geo.setAttribute(key, obj.geometry.attributes[key]);
    geo.groups = obj.geometry.groups.slice();
    geo.boundingSphere = obj.geometry.boundingSphere?.clone() ?? null;
    copy.geometry = geo;
    copy.material = Array.isArray(obj.material)
      ? obj.material.map(localMaterial)
      : localMaterial(obj.material);
    obj.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
    copy.updateMatrix();
    copy.castShadow = false;
    group.add(copy);
  });
  return group;
}
