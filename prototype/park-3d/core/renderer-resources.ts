import * as T from "three";

export function rendererResources() {
  // Each WebGL renderer registers disposal listeners. Give it its own handles,
  // retaining the static vertex arrays and image sources across visits.
  const geometries = new Map<T.BufferGeometry, T.BufferGeometry>();
  const textures = new Map<T.Texture, T.Texture>();
  const materials = new Map<T.Material, T.Material>();
  function localMaterial(source: T.Material) {
    const cached = materials.get(source);
    if (cached) return cached;
    const mat = source.clone();
    mat.onBeforeCompile = source.onBeforeCompile;
    mat.customProgramCacheKey = source.customProgramCacheKey;
    for (const [key, value] of Object.entries(mat)) {
      if (!(value instanceof T.Texture)) continue;
      // The park's reflection probe exists only in the exterior WebGL context.
      // Interior backdrops use their own scene lighting instead.
      if (key === "envMap" && value.isRenderTargetTexture) {
        Reflect.set(mat, key, null);
        continue;
      }
      if (!textures.has(value)) textures.set(value, value.clone());
      Reflect.set(mat, key, textures.get(value));
    }
    materials.set(source, mat);
    return mat;
  }
  return (copy: T.Mesh) => {
    const { geometry, material } = copy;
    let geo = geometries.get(geometry);
    if (!geo) {
      geo = new T.BufferGeometry();
      geo.setIndex(geometry.index);
      for (const key of Object.keys(geometry.attributes))
        geo.setAttribute(key, geometry.attributes[key]);
      geo.groups = geometry.groups.slice();
      geo.boundingSphere = geometry.boundingSphere?.clone() ?? null;
      geometries.set(geometry, geo);
    }
    copy.geometry = geo;
    copy.material = Array.isArray(material)
      ? material.map(localMaterial)
      : localMaterial(material);
  };
}
