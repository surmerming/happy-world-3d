/* 叶片着色增强：透光 + 包裹光照 + 边缘光。
 *
 * 标准 PBR 的兰伯特明暗对树冠来说太硬：背光面发黑、明暗交界生硬、没有阳光穿过树叶的感觉。
 * 这里在片元着色器的最后追加三项，让树冠「阴影里依然有颜色，亮部里依然有细节」：
 * - 透光：阳光从背面照射时，叶片透出温暖的黄绿色；
 * - 包裹光照：明暗交界柔和过渡，暗部不死黑；
 * - 边缘光：树冠外围一圈金色亮边，把轮廓从背景里托出来。
 */
import * as THREE from "three";

export type FoliageShading = {
  /** 背光透射强度 */
  translucency?: number;
  /** 边缘光强度 */
  rim?: number;
  /** 包裹光照强度（0 = 标准兰伯特） */
  wrap?: number;
};

export function addFoliageShading<T extends THREE.MeshStandardMaterial>(
  material: T,
  options: FoliageShading = {},
): T {
  const translucency = options.translucency ?? 0.55;
  const rim = options.rim ?? 0.3;
  const wrap = options.wrap ?? 0.32;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTranslucency = { value: translucency };
    shader.uniforms.uRim = { value: rim };
    shader.uniforms.uWrap = { value: wrap };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTranslucency;\nuniform float uRim;\nuniform float uWrap;",
      )
      .replace(
        "#include <opaque_fragment>",
        `#if NUM_DIR_LIGHTS > 0
  vec3 sunDir = directionalLights[0].direction;
  vec3 sunCol = directionalLights[0].color;
  float ndl = dot(normal, sunDir);
  // 透光集中在迎着太阳看的薄边，避免冠底整片发亮。
  float alignment = max(0.0, dot(-sunDir, normalize(vViewPosition)));
  float back = max(-ndl, 0.0) * (0.12 + 0.55 * alignment * alignment);
  // 只对半透明叶簇补透射，实体冠团维持遮光。图集边缘保留更多暖光。
  #ifdef USE_MAP
    float edge = 1.0 - smoothstep(0.42, 1.0, diffuseColor.a);
    back += smoothstep(0.15, 0.9, alignment) * (0.18 + edge * 0.28) * (1.0 - max(ndl, 0.0));
  #endif
  float wrapped = max((ndl + uWrap) / (1.0 + uWrap), 0.0);
  outgoingLight += diffuseColor.rgb * sunCol * (wrapped - max(ndl, 0.0)) * RECIPROCAL_PI;
  outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.76) * sunCol * back * uTranslucency;
#endif
float fres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.62) * fres * uRim;
#include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => "foliage-shading";
  return material;
}
