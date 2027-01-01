/* 逐实例 LOD 的树木实例化：按相机距离把每棵树分到近/中/远三个桶，带滞回避免来回抖动。 */
import * as THREE from "three";
import { quality } from "../../core/quality";
import { garden } from "../garden";
import type { TreeLevel, TreeLibrary, TreeSpecies } from "./tree-assets";

export type LodTrees = {
  update: (camera: THREE.Camera) => void;
  /** 近/中/远三档当前实例数 */
  counts: () => number[];
  /** 每个树种的实例数与三档分布，调试与实测用 */
  stats: () => { species: string; total: number; near: number; mid: number; far: number }[];
  /** 资产三角形数（各档），实测用 */
  levelTriangles: () => { species: string; near: number; mid: number; far: number }[];
  /** 某个树种的一棵实例位置，截图检查用 */
  sample: (species: string) => THREE.Vector3 | null;
  meshes: THREE.InstancedMesh[];
  bytes: number;
  dispose: () => void;
};

/** [近景上限, 中景上限]（世界单位）；低画质不使用近景档 */
const RANGES: Record<string, [number, number]> = {
  high: [95, 260],
  medium: [60, 170],
  low: [0, 45],
};

const HYSTERESIS = 0.12;

/** 灌木只有两米多高，远处直接用中景档即可 */
const RANGE_SCALE: Record<string, number> = { shrub: 0.45 };

/** 新资产的原始尺寸比旧程序化树略大，按树种收一收，保持园区疏密观感 */
const BASE_SCALE: Record<string, number> = { oak: 0.74, blossom: 1.12, pine: 0.86, acacia: 0.88, shrub: 0.78 };

export type TreePlacement = {
  species: string;
  variant: number;
  matrix: THREE.Matrix4;
  color: THREE.Color;
  rangeScale: number;
};

/** 旧撒点的 kind：0 阔叶 / 1 针叶 / 2 花树（部分带暖色染色）/ 3 灌木 → 新管线树种。 */
export function planTrees(items: number[][]): TreePlacement[] {
  const dummy = new THREE.Object3D();
  const out: TreePlacement[] = [];
  for (const it of items) {
    const [kind, x, y, z, scale, rot] = it;
    const warm = kind === 2 && garden && (it[6] === 1 || Math.cos(x * 0.11 + z * 0.04) > 0.16);
    const species = kind === 0 ? "oak" : kind === 1 ? "pine" : kind === 2 ? (warm ? "blossom" : "acacia") : "shrub";
    const tilt = garden ? Math.sin(x * 7 + z) : 0;
    const s = scale * (BASE_SCALE[species] ?? 1);
    dummy.position.set(x, y - 0.1, z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s * (1 - 0.14 * tilt), s * (1 + 0.19 * tilt), s);
    dummy.updateMatrix();
    // 变体按位置哈希，保证同一棵树每次进园都是同一形态
    const hash = Math.abs(Math.round(x * 13.7 + z * 7.3)) % 997;
    out.push({
      species,
      variant: hash,
      matrix: dummy.matrix.clone(),
      color: garden ? new THREE.Color(1 + 0.14 * tilt, 1 + 0.09 * tilt, 1 - 0.14 * tilt) : new THREE.Color(1, 1, 1),
      rangeScale: RANGE_SCALE[species] ?? 1,
    });
  }
  return out;
}

// Blender fallback meshes carry local Y-up placements. Apply the map venue's
// rotation and scale only after choosing the same variant as the walk.
export function venueTrees(root: THREE.Object3D): TreePlacement[] {
  const trees: TreePlacement[] = [];
  const local = new THREE.Object3D();
  root.updateWorldMatrix(true, true);
  root.traverse(node => {
    if (!node.userData.treePlan) return;
    node.visible = false;
    for (const [species, x, z, width, height, yaw, variant] of JSON.parse(node.userData.treePlan)) {
      local.position.set(x, 0, z);
      local.scale.set(width, height, width);
      local.rotation.y = yaw;
      local.updateMatrix();
      trees.push({
        species, variant,
        matrix: new THREE.Matrix4().multiplyMatrices(node.matrixWorld, local.matrix),
        color: new THREE.Color(0xffffff),
        rangeScale: Math.max(1, height),
      });
    }
  });
  return trees;
}

type Bucket = {
  bark: THREE.InstancedMesh;
  canopy: THREE.InstancedMesh | null;
  leaf: THREE.InstancedMesh | null;
  filled: number;
  species: string;
  tier: number;
};

export function buildLodTrees(scene: THREE.Scene, placements: TreePlacement[], library: TreeLibrary): LodTrees {
  const [near, mid] = RANGES[quality] ?? RANGES.high;
  const useNear = near > 0;
  const buckets: Bucket[] = [];
  const makeMesh = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    capacity: number,
    receiveShadow: boolean,
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, capacity));
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacity) * 3).fill(1), 3);
    // 实例会在桶之间移动，包围球不可靠；园区基本都在视野内，直接关闭视锥裁剪
    mesh.frustumCulled = false;
    // 远景档只有几百三角形，保留投影，全景下树影才不会消失
    mesh.castShadow = true;
    // 叶片与冠团不接收阴影（见 tree-assets），枝干照常接收
    mesh.receiveShadow = receiveShadow;
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  };

  const makeBucket = (species: string, tier: number, level: TreeLevel, capacity: number): Bucket => {
    const bucket: Bucket = {
      bark: makeMesh(level.bark, library.bark, capacity, true),
      canopy: level.canopy ? makeMesh(level.canopy, library.canopy, capacity, false) : null,
      leaf: level.leaf ? makeMesh(level.leaf, library.leaf, capacity, false) : null,
      filled: 0,
      species,
      tier,
    };
    buckets.push(bucket);
    return bucket;
  };

  const bySpecies = new Map<string, TreeSpecies>();
  const counts = new Map<string, number>();
  for (const p of placements) {
    bySpecies.set(p.species, library.species.get(p.species)!);
    counts.set(p.species, (counts.get(p.species) ?? 0) + 1);
  }

  // 桶：每个树种 × 变体各一组近景/中景，远景全树种共用一个
  type SlotSet = { near: Map<number, Bucket>; mid: Map<number, Bucket>; far: Bucket };
  const slots = new Map<string, SlotSet>();
  const variantOf = (p: TreePlacement): number => p.variant % bySpecies.get(p.species)!.near.length;
  for (const [name, entry] of bySpecies) {
    if (!entry) continue;
    const total = counts.get(name) ?? 0;
    const perVariant = new Map<number, number>();
    for (const p of placements) {
      if (p.species !== name) continue;
      const v = variantOf(p);
      perVariant.set(v, (perVariant.get(v) ?? 0) + 1);
    }
    const set: SlotSet = { near: new Map(), mid: new Map(), far: makeBucket(name, 2, entry.far, total) };
    for (const [v, n] of perVariant) {
      set.near.set(v, useNear ? makeBucket(name, 0, entry.near[v], n) : set.far);
      set.mid.set(v, makeBucket(name, 1, entry.mid[v], n));
    }
    slots.set(name, set);
  }

  const perPlacement = placements.map((p) => {
    const set = slots.get(p.species)!;
    const v = variantOf(p);
    return [set.near.get(v)!, set.mid.get(v)!, set.far];
  });

  const state = new Uint8Array(placements.length).fill(255);
  const dist = new Float32Array(placements.length);

  const update = (camera: THREE.Camera): void => {
    const p = camera.position;
    let dirty = false;
    for (let i = 0; i < placements.length; i++) {
      const e = placements[i].matrix.elements;
      const dx = e[12] - p.x;
      const dy = e[13] - p.y;
      const dz = e[14] - p.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      dist[i] = d;
      const k = placements[i].rangeScale;
      const n = near * k;
      const m = mid * k;
      let lod = state[i];
      if (lod === 255) lod = d < n ? 0 : d < m ? 1 : 2;
      else if (lod === 0) {
        if (d > n * (1 + HYSTERESIS)) lod = d > m * (1 + HYSTERESIS) ? 2 : 1;
      } else if (lod === 1) {
        if (d < n * (1 - HYSTERESIS)) lod = 0;
        else if (d > m * (1 + HYSTERESIS)) lod = 2;
      } else if (d < m * (1 - HYSTERESIS)) lod = d < n * (1 - HYSTERESIS) ? 0 : 1;
      if (lod !== state[i]) {
        state[i] = lod;
        dirty = true;
      }
    }
    if (!dirty) return;
    for (const b of buckets) b.filled = 0;
    for (let i = 0; i < placements.length; i++) {
      const bucket = perPlacement[i][state[i]];
      const slot = bucket.filled++;
      bucket.bark.setMatrixAt(slot, placements[i].matrix);
      bucket.bark.setColorAt(slot, placements[i].color);
      if (bucket.leaf) {
        bucket.leaf.setMatrixAt(slot, placements[i].matrix);
        bucket.leaf.setColorAt(slot, placements[i].color);
      }
      if (bucket.canopy) {
        bucket.canopy.setMatrixAt(slot, placements[i].matrix);
        bucket.canopy.setColorAt(slot, placements[i].color);
      }
    }
    for (const b of buckets) {
      for (const mesh of [b.bark, b.canopy, b.leaf]) {
        if (!mesh) continue;
        mesh.count = b.filled;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  };

  return {
    update,
    counts: () => {
      const out = [0, 0, 0];
      for (const b of buckets) out[b.tier] += b.filled;
      return out;
    },
    stats: () => {
      const map = new Map<string, { species: string; total: number; near: number; mid: number; far: number }>();
      for (const p of placements) {
        const row = map.get(p.species) ?? { species: p.species, total: 0, near: 0, mid: 0, far: 0 };
        row.total++;
        map.set(p.species, row);
      }
      for (const b of buckets) {
        const row = map.get(b.species);
        if (row) row[b.tier === 0 ? "near" : b.tier === 1 ? "mid" : "far"] += b.filled;
      }
      return [...map.values()];
    },
    levelTriangles: () =>
      [...bySpecies.entries()].filter(([, entry]) => entry).map(([name, entry]) => ({
        species: name,
        near: entry.near[0].triangles,
        mid: entry.mid[0].triangles,
        far: entry.far.triangles,
      })),
    meshes: buckets.flatMap((b) => [b.bark, b.canopy, b.leaf]).filter((m): m is THREE.InstancedMesh => !!m),
    bytes: library.bytes,
    sample: (species) => {
      // 选最孤立的一棵，避免截图时镜头钻进旁边树的树冠
      let best: TreePlacement | null = null;
      let bestGap = -1;
      for (const a of placements) {
        if (a.species !== species) continue;
        let gap = Infinity;
        for (const b of placements) {
          if (a === b) continue;
          const dx = a.matrix.elements[12] - b.matrix.elements[12];
          const dz = a.matrix.elements[14] - b.matrix.elements[14];
          gap = Math.min(gap, dx * dx + dz * dz);
        }
        if (gap > bestGap) {
          bestGap = gap;
          best = a;
        }
      }
      return best ? new THREE.Vector3().setFromMatrixPosition(best.matrix) : null;
    },
    dispose() {
      for (const b of buckets) {
        for (const mesh of [b.bark, b.canopy, b.leaf]) {
          if (!mesh) continue;
          scene.remove(mesh);
          mesh.dispose();
        }
      }

    },
  };
}

/** 选一棵适合做对比/测量的阔叶树：优先与最近邻保持 10–18 单位。 */
export function pickBroadTree(treeItems: number[][]): number[] {
  const broad = treeItems.filter((it) => it[0] === 0);
  let pick = broad[0];
  let best = Infinity;
  for (const it of broad) {
    let nearest = Infinity;
    for (const other of treeItems) {
      if (other === it) continue;
      nearest = Math.min(nearest, Math.hypot(other[1] - it[1], other[3] - it[3]));
    }
    const score = Math.abs(nearest - 14);
    if (score < best) {
      best = score;
      pick = it;
    }
  }
  return pick;
}
