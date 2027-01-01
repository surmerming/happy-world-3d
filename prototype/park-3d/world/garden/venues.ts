import { rendererResources } from "../../core/renderer-resources";
import { installSwimmers } from "../../interiors/show/swimmers";
import * as T from "three";
import type { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { ParkConfig } from "../../core/types";
import { makeWaterMaterial } from "../../interiors/common/effects";

// Garden coordinates for the origin of each interactive GLB (Y up).
const sites: Record<string, [number, number, number, number]> = {
  // 主拱门在广场局部 z=-3，对齐总图 z=129 的入口。
  gate: [0, 0.22, 132, 1],
  dolphin_theater: [-134, 0.42, -74, 0.84],
  beluga_theater: [-104, 0.4, -94, 0.6],
  sea_lion_theater: [56, 0.4, -42, 0.56],
  river_rafting: [-102, 0, 3, 1],
};

// Fabric follows the 16.6 m arch ribs in interior_scene_shows.py.
// Leave the central skylight open for the approach from above.
export function addAwnings(root: T.Group, id: string) {
  if (id !== "dolphin_theater") return;
  const fabric = new T.MeshStandardMaterial({
    color: 0x195b97,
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

// The classic GLB also contains a second facade and plaza. Only these props
// belong beside the garden clock tower, in both the map and walking views.
export function isGateProp(name: string) {
  return /^(ENV__gate_(booths|cart|frame|balloon_pole)|BALLOON__\d+)$/.test(name);
}

export async function installTheaters(
  exterior: Promise<T.Group>,
  loader: GLTFLoader,
  config: ParkConfig,
  base: string,
) {
  await Promise.all(
    Object.entries(sites).map(async ([id, [x, y, z, s]]) => {
      if (id !== "gate" && !id.endsWith("_theater")) return;
      try {
        const [root, asset] = await Promise.all([exterior, loader.loadAsync(base + config.interiors[id].glb)]);
        const old = root.getObjectByName("POI__" + id);
        if (!old) return;
        const model = asset.scene;
        if (id === "gate") {
          const apron = new T.Mesh(
            new T.BoxGeometry(44, 0.36, 16),
            new T.MeshStandardMaterial({ color: 0xc89274 }),
          );
          apron.name = "ENV__gate_forecourt";
          apron.position.set(x, y - 0.18, z + 15);
          old.add(apron);
          const trim = new T.MeshStandardMaterial({ color: 0xffe2ae });
          for (const offset of [-20, -5, 5, 20]) {
            const stripe = new T.Mesh(new T.BoxGeometry(0.3, 0.035, 16), trim);
            stripe.name = "ENV__forecourt_trim";
            stripe.position.set(offset, y, z + 15);
            old.add(stripe);
          }
          model.position.set(x, y, z);
          for (const node of [...model.children]) {
            if (!isGateProp(node.name)) model.remove(node);
          }
          model.traverse(node => { node.userData.gateProp = true; });
          old.add(model);
          return;
        }
        await installSwimmers(model, config.interiors[id].show?.type);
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
          const [jetX, jetZ] = id === "beluga_theater" ? [-94,-90] : [x,z];
          const geo = spray.geometry,
            pos = geo.attributes.position,
            idx = geo.index;
          const keep: number[] = [];
          for (let i = 0; i < idx.count; i += 3) {
            const j = idx.getX(i);
            if (Math.hypot(pos.getX(j) - jetX, pos.getZ(j) - jetZ) > 7)
              keep.push(j, idx.getX(i + 1), idx.getX(i + 2));
          }
          geo.setIndex(keep);
        }
        if (id === "beluga_theater") {
          root.getObjectByName("anchor_" + id)?.position.set(x,18,z);
          // Fan out the existing footpath into the relocated entrance plaza.
          const plaza = new T.Mesh(
            new T.CylinderGeometry(8,8.3,.32,32),
            new T.MeshStandardMaterial({color:0xead6ad}),
          );
          plaza.position.set(x+4,.035,z+15);
          plaza.name = "ENV__beluga_plaza";
          plaza.receiveShadow = true;
          root.add(plaza);
          const dx = -114 - plaza.position.x, dz = -57 - plaza.position.z;
          const path = new T.Mesh(
            new T.BoxGeometry(4.6, .26, Math.hypot(dx,dz)),
            plaza.material,
          );
          path.name = "ENV__beluga_walk";
          path.position.set(plaza.position.x+dx/2, .04, plaza.position.z+dz/2);
          path.rotation.y = Math.atan2(dx,dz);
          path.receiveShadow = true;
          root.add(path);
          const scatter = root.getObjectByName("SCATTER__trees");
          if (scatter) {
            const trees: number[][] = JSON.parse(scatter.userData.items);
            scatter.userData.items = JSON.stringify(trees.filter(([,tx,,tz]) =>
              Math.hypot(tx-x,tz-z)>18 && Math.hypot(tx-x-4,tz-z-15)>9));
          }
        }
        old.removeFromParent();
        root.add(model);
      } catch (error) {
        console.warn("Keeping compact venue", id, error);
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
  if (id === "gate") {
    region.center.z = 38;
    region.radius = 120;
  }
  const box = new T.Box3();
  const localize = rendererResources();
  world.updateMatrixWorld(true);
  world.traverseVisible((obj) => {
    if (!(obj instanceof T.Mesh) || (id !== "gate" && obj.userData.poiId === id)) return;
    // GateWorld creates live water effects. Don't also clone a frozen frame.
    if (obj.name === "SplashPadDrops") return;
    if (id === "gate" && ((obj.name === "PromenadeCrowd" || obj.name.startsWith("ENV__guests")) || obj.userData.gateProp)) return;
    if (!(obj instanceof T.InstancedMesh)) {
      if (
        !/^(ENV__|POI__|TRACK__|LAKE__|RAFT__)/.test(obj.name) &&
        !obj.userData.poiId
      )
        return;
      if (obj.name === "ENV__spray") return;
      if (river && /^(RAFT__|ENV__river_|ENV__rapids)/.test(obj.name)) return;
      if (!box.setFromObject(obj).intersectsSphere(region)) return;
    }
    const copy = obj.clone(false);
    localize(copy);
    obj.matrixWorld.decompose(copy.position, copy.quaternion, copy.scale);
    copy.updateMatrix();
    copy.castShadow = id === "gate" && obj.userData.poiId === id;
    group.add(copy);
  });
  return group;
}
