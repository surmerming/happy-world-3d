/* 树木资产库：Blender 生成的 GLB（bark / leaf 两个材质）+ 自烘叶簇图集，按 manifest 加载。 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { addFoliageShading } from "./foliage-material";
import { createBarkMaterial } from "./bark-material";

export type TreeLevel = {
  bark: THREE.BufferGeometry;
  /** 立体冠团（不透明实体）。旧管线资产没有这一层 */
  canopy: THREE.BufferGeometry | null;
  /** 叶簇与独立叶片。远景档可能完全没有这一层，只剩冠团实体 */
  leaf: THREE.BufferGeometry | null;
  triangles: number;
  cards: number;
};

export type TreeSpecies = {
  name: string;
  /** 每个变体的近景档（LOD0） */
  near: TreeLevel[];
  /** 每个变体的中景档（LOD1） */
  mid: TreeLevel[];
  /** 远景档（LOD2）全树种共用变体 0：远距离看不出个体差异 */
  far: TreeLevel;
};

export type TreeLibrary = {
  atlas: THREE.Texture;
  bark: THREE.MeshStandardMaterial;
  canopy: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  species: Map<string, TreeSpecies>;
  bytes: number;
  dispose: () => void;
};

export type TreeManifest = {
  atlas: string;
  species: Record<
    string,
    {
      variants: number;
      lods: number[];
      farVariant: number;
      files: Record<string, { tris: number; cards: number; bytes: number }>;
    }
  >;
};

function readLevel(gltf: { scene: THREE.Object3D }): TreeLevel | null {
  let bark: THREE.BufferGeometry | null = null;
  let canopy: THREE.BufferGeometry | null = null;
  let leaf: THREE.BufferGeometry | null = null;
  let triangles = 0;
  let cards = 0;
  gltf.scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const name = material?.name || "";
    const count = mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.getAttribute("position").count;
    triangles += count / 3;
    if (/leaf/i.test(name)) {
      leaf = mesh.geometry;
      cards += count / 6;
    } else if (/canopy/i.test(name)) {
      canopy = mesh.geometry;
    } else {
      bark = mesh.geometry;
    }
  });
  if (!bark) return null;
  return { bark, canopy, leaf, triangles, cards };
}

/**
 * 加载全部树种。叶片材质用 alphaTest 切出叶簇形状并双面渲染，图集按 glTF 约定（flipY = false）
 * 与卡片 UV 对齐；叶片不接收阴影——树冠内部的自阴影会把风格化配色压脏，投影照常投到地面。
 */
export async function loadTreeLibrary(
  baseUrl: string,
  dracoPath: string,
  manifest: TreeManifest,
  variants: number,
): Promise<TreeLibrary> {
  const loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath(dracoPath);
  loader.setDRACOLoader(draco);
  const url = (rel: string) => `${baseUrl}trees/${rel}`;

  const jobs: { key: string; rel: string }[] = [];
  for (const [name, spec] of Object.entries(manifest.species)) {
    const count = Math.min(variants, spec.variants);
    for (let v = 0; v < count; v++) {
      jobs.push({ key: `${name}/near/${v}`, rel: `${name}_v${v}_lod0.glb` });
      jobs.push({ key: `${name}/mid/${v}`, rel: `${name}_v${v}_lod1.glb` });
    }
    jobs.push({ key: `${name}/far`, rel: `${name}_v${spec.farVariant}_lod2.glb` });
  }

  let bytes = 0;
  const [levels, atlas] = await Promise.all([
    Promise.all(
      jobs.map(async (job) => {
        const gltf = await loader.loadAsync(url(job.rel));
        const level = readLevel(gltf);
        if (!level) throw new Error(`树木资产缺少 bark/leaf 材质：${job.rel}`);
        return { key: job.key, level };
      }),
    ),
    new THREE.TextureLoader().loadAsync(url(manifest.atlas)),
  ]).finally(() => draco.dispose());
  for (const spec of Object.values(manifest.species)) {
    for (const file of Object.values(spec.files)) bytes += file.bytes;
  }
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.flipY = false;
  atlas.anisotropy = 4;

  const bark = createBarkMaterial();
  // 冠团实体：带透光与边缘光，但强度略低于外层叶片，避免抢戏
  const canopy = addFoliageShading(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }), {
    translucency: 0.45,
    rim: 0.26,
    wrap: 0.34,
  });
  const leaf = addFoliageShading(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: atlas,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0,
    }),
    { translucency: 0.5, rim: 0.3, wrap: 0.32 },
  );

  const species = new Map<string, TreeSpecies>();
  for (const [name, spec] of Object.entries(manifest.species)) {
    const count = Math.min(variants, spec.variants);
    const entry: TreeSpecies = { name, near: [], mid: [], far: null as unknown as TreeLevel };
    for (let v = 0; v < count; v++) {
      entry.near.push(levels.find((l) => l.key === `${name}/near/${v}`)!.level);
      entry.mid.push(levels.find((l) => l.key === `${name}/mid/${v}`)!.level);
    }
    entry.far = levels.find((l) => l.key === `${name}/far`)!.level;
    species.set(name, entry);
  }

  return {
    atlas,
    bark,
    canopy,
    leaf,
    species,
    bytes,
    dispose() {
      for (const level of levels) {
        level.level.bark.dispose();
        level.level.canopy?.dispose();
        level.level.leaf?.dispose();
      }
      bark.map?.dispose();
      bark.dispose();
      canopy.dispose();
      leaf.dispose();
      atlas.dispose();
    },
  };
}

/** 用某个树种某一级 LOD 拼一棵独立的树（调试、场馆内单棵使用）。 */
export function treeGroup(library: TreeLibrary, species: string, variant: number, tier: "near" | "mid" | "far"): THREE.Group {
  const group = new THREE.Group();
  const entry = library.species.get(species);
  if (!entry) return group;
  const level = tier === "far" ? entry.far : (tier === "near" ? entry.near : entry.mid)[variant % entry.near.length];
  for (const [geometry, material, receive] of [
    [level.bark, library.bark, true],
    [level.canopy, library.canopy, false],
    [level.leaf, library.leaf, false],
  ] as const) {
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = receive;
    group.add(mesh);
  }
  return group;
}
