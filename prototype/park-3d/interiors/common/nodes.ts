/* 节点查找与资源释放工具。 */
import * as THREE from "three";

export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function getNode(root: THREE.Object3D, name?: string | null): THREE.Object3D | null {
  if (!name) return null;
  return root.getObjectByName(name) ?? null;
}

export function findByPrefix(root: THREE.Object3D, prefix: string): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name.startsWith(prefix)) out.push(o);
  });
  return out;
}

/** 按锚定正则查找节点（多材质网格会被 GLTFLoader 拆成父组 + 带后缀子网格，可用 /^PREFIX\d+$/ 只取根） */
export function rootNodes(root: THREE.Object3D, re: RegExp): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (re.test(o.name)) out.push(o);
  });
  return out;
}

export function disposeObject(root: THREE.Object3D): void {
  // A flock, its backdrop and its atlas meshes can reuse the same handles.
  const released = new Set<THREE.BufferGeometry | THREE.Material | THREE.Texture>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if(obj instanceof THREE.InstancedMesh)obj.dispose();
    if (!m.isMesh && !(obj instanceof THREE.Points) && !(obj instanceof THREE.Line)) return;
    if (m.geometry && !released.has(m.geometry)) {
      released.add(m.geometry);
      m.geometry.dispose();
    }
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (!mat || released.has(mat)) continue;
      released.add(mat);
      for (const key of Object.keys(mat)) {
        const val = (mat as unknown as Record<string, unknown>)[key];
        if (val instanceof THREE.Texture && !released.has(val)) {
          released.add(val);
          val.dispose();
        }
      }
      mat.dispose();
    }
  });
}
