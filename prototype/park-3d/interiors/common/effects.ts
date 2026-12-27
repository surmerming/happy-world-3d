/* 粒子与水面材质：柔光圆点贴图、低成本水面着色器、水花粒子系统。 */
import * as THREE from "three";

export function softDotTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, "rgba(255,255,255,0.96)");
  g.addColorStop(0.5, "rgba(225,246,255,0.6)");
  g.addColorStop(1, "rgba(220,246,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 低成本水面材质：两层正弦波叠加 + 高光闪点，由控制器每帧更新 uTime。 */
export function makeWaterMaterial(deep = "#2f9fc4", shallow = "#9fe8f5", opacity = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: opacity < 1,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(deep) },
      uShallow: { value: new THREE.Color(shallow) },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float w = sin(p.x * 0.85 + uTime * 1.5) * 0.5 + sin(p.y * 1.15 - uTime * 1.15) * 0.5 + sin((p.x + p.y) * 0.62 + uTime * 0.8) * 0.4;
        w = smoothstep(-1.0, 1.2, w);
        vec3 col = mix(uDeep, uShallow, w * 0.75);
        float glint = smoothstep(0.9, 1.0, sin(p.x * 2.2 + uTime * 2.4) * sin(p.y * 2.6 - uTime * 1.9));
        col += vec3(0.16, 0.19, 0.2) * glint;
        ${opacity<1?`vec2 q=p*6.+.72*sin(p.yx*4.+uTime*.72)+.43*cos(p.xy*7.-uTime*.4);
        float caustic=pow(max(0.,1.-abs(sin(q.x+uTime*.46)+cos(q.y-uTime*.32))),12.);
        float fresnel=pow(1.-abs(normalize(cameraPosition-vWorld).y),3.);
        col+=vec3(.11,.18,.24)*caustic+vec3(.36,.52,.6)*fresnel;
        gl_FragColor=vec4(col,.39+.21*fresnel);`:"gl_FragColor=vec4(col,1.0);"}
      }`,
    side: THREE.DoubleSide,
  });
}

/** 轻量水花粒子：演出与乘骑共用（Points 固定大小，抛物线运动后隐藏）。 */
export class SplashSystem {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly data: { vx: number; vy: number; vz: number; life: number; max: number; active: boolean }[];
  private readonly texture: THREE.CanvasTexture;
  private cursor = 0;
  private count: number;

  constructor(parent: THREE.Object3D, max = 800) {
    this.count = max;
    this.pos = new Float32Array(max * 3);
    for (let i = 0; i < max; i++) this.pos[i * 3 + 1] = -999;
    this.data = Array.from({ length: max }, () => ({ vx: 0, vy: 0, vz: 0, life: 0, max: 1, active: false }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    this.texture = softDotTexture();
    this.points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.52,
        map: this.texture,
        color: new THREE.Color("#eafcff"),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;
    parent.add(this.points);
  }

  spawn(x: number, y: number, z: number, n = 18, power = 1): void {
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.count;
      const d = this.data[i];
      const a = Math.random() * Math.PI * 2;
      const sp = (0.5 + Math.random()) * power;
      d.vx = Math.cos(a) * sp * 1.5;
      d.vz = Math.sin(a) * sp * 1.5;
      d.vy = (2.6 + Math.random() * 3.6) * power;
      d.max = 0.55 + Math.random() * 0.55;
      d.life = 0;
      d.active = true;
      this.pos[i * 3] = x + Math.cos(a) * 0.25 * Math.random();
      this.pos[i * 3 + 1] = y + 0.05;
      this.pos[i * 3 + 2] = z + Math.sin(a) * 0.25 * Math.random();
    }
  }

  update(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.count; i++) {
      const d = this.data[i];
      if (!d.active) continue;
      d.life += dt;
      if (d.life >= d.max) {
        d.active = false;
        this.pos[i * 3 + 1] = -999;
        dirty = true;
        continue;
      }
      d.vy -= 9.8 * dt;
      this.pos[i * 3] += d.vx * dt;
      this.pos[i * 3 + 1] += d.vy * dt;
      this.pos[i * 3 + 2] += d.vz * dt;
      dirty = true;
    }
    if (dirty) (this.points.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
    this.texture.dispose();
    this.points.removeFromParent();
  }
}