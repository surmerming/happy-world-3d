/* 花园地表程序化贴图：可平铺 value noise 生成的岩层与砖石纹理。 */
import * as THREE from "three";

export interface SurfaceTextures {
  strata: THREE.DataTexture;
  masonry: THREE.DataTexture;
}

// Tileable value noise. The same relief drives colour and grazing-light detail.
export function createSurfaceTextures(): SurfaceTextures {
  const n = 256;
  let seed = 412;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grid = Float32Array.from({ length: n * n }, rand);
  function noise(x: number, y: number, period: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      mask = period - 1;
    const at = (u: number, v: number) => grid[(u & mask) + n * (v & mask)];
    const fade = (t: number) => t * t * (3 - 2 * t);
    const a = fade(x - i),
      b = fade(y - j);
    return (1 - b) * ((1 - a) * at(i, j) + a * at(i + 1, j)) + b * ((1 - a) * at(i, j + 1) + a * at(i + 1, j + 1));
  }
  function tile(sample: (x: number, y: number) => number): THREE.DataTexture {
    const pixels = new Uint8ClampedArray(n * n * 4);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const val = sample(x, y),
          k = (x + n * y) * 4;
        pixels[k] = pixels[k + 1] = pixels[k + 2] = val;
        pixels[k + 3] = 255;
      }
    const tex = new THREE.DataTexture(new Uint8Array(pixels.buffer), n, n);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  const strata = tile((x, y) => {
    const broad = noise(x / 64, y / 64, 4);
    const v = y + 19 * broad + 6 * noise(x / 16, y / 16, 16) + 2 * rand();
    const layer = noise(x / 32, v / 4, 8);
    const split = Math.abs(noise(x / 16, v / 32, 16) - 0.5);
    return 151 + 56 * broad + 48 * layer + 26 * noise(x / 4, y / 4, 64) + 23 * rand() - 37 * Math.max(0, 1 - 28 * split);
  });
  const masonry = tile((x, y) => {
    const row = y >> 4;
    const u = (x + 16 * (row % 2)) % 256;
    const edge = Math.min(u % 32, 32 - (u % 32), y % 16, 16 - (y % 16));
    return 182 + grid[row * n + (u >> 5)] * 25 + 26 * rand() + 22 * noise(x / 8, y / 8, 32) - (edge === 0 ? 49 : edge === 1 ? 15 : 0);
  });
  return { strata, masonry };
}