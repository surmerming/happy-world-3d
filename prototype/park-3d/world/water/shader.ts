/* 中心演艺湖水面着色器：流动波光、岸边浪花与花园园区配色变体。 */
import * as THREE from "three";
import { garden } from "../garden";

export interface LakeInfo {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

export function createLakeMaterial(lake: LakeInfo) {
  const uniforms = {
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector2(lake.cx, lake.cz) },
    uRadii: { value: new THREE.Vector2(lake.rx * 0.985, lake.rz * 0.985) },
    uShallow: { value: new THREE.Color("#8fe9f3") },
    uDeep: { value: new THREE.Color("#2e9bd4") },
    uFoam: { value: new THREE.Color("#f4fdff") },
    uSun: { value: new THREE.Color("#fff6d8") },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: garden ? { GARDEN: 1 } : {},
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCenter;
      uniform vec2 uRadii;
      varying vec2 vWorld;
      varying float vRad;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xz;
        vRad = length((wp.xz - uCenter) / uRadii);
        wp.y += sin(wp.x * 0.36 + uTime * 1.5) * 0.07 + cos(wp.z * 0.44 - uTime * 1.15) * 0.055;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCenter;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform vec3 uSun;
      varying vec2 vWorld;
      varying float vRad;
      void main() {
        float r = clamp(vRad, 0.0, 1.0);
        #ifdef GARDEN
        vec3 col = mix(vec3(.105,.305,.355),vec3(.33,.66,.65), smoothstep(.56,1.,r));
        #else
        vec3 col = mix(uShallow, uDeep, smoothstep(0.12, 0.96, r));
        #endif
        // 流动波光
        float w1 = sin(vWorld.x * 0.52 + uTime * 1.15 + sin(vWorld.y * 0.38 - uTime * 0.7) * 2.3);
        float w2 = sin(vWorld.y * 0.62 - uTime * 1.4 + sin(vWorld.x * 0.31 + uTime * 0.6) * 2.1);
        float glint = smoothstep(0.5, 1.0, w1 * w2 * 0.5 + 0.5);
        #ifdef GARDEN
        col += uSun * pow(glint,7.) * .066;
        col = mix(col,uShallow,(1.-smoothstep(.08,.46,r))*.12);
        const float strength=.23;
        #else
        const float strength=.78;
        col += uSun * glint * 0.24;
        // 湖心舞台周围浅色水环
        col = mix(col, uShallow * 1.1, smoothstep(0.46, 0.08, r) * 0.45);
        #endif
        // 岸边浪花
        float ang = atan(vWorld.y - uCenter.y, vWorld.x - uCenter.x);
        float foam = smoothstep(0.84, 0.95, r) * (0.55 + 0.45 * sin(ang * 30.0 + uTime * 2.4));
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * strength);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  return { material, uniforms };
}