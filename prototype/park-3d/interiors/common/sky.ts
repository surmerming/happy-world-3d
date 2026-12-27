/* 户外远景：渐变天穹、太阳、漂移云层、环形远山、地平线树带、热气球与远处盘旋的飞鸟。
   过山车、雨林漂流这类露天乘骑在运行时叠加这一层，坐上去就能看到园外风景。 */
import * as THREE from "three";

const SKY_VERT = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SKY_FRAG = `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uSun;
  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(0.42, 0.62, h));
    col = mix(col, uTop, smoothstep(0.58, 0.98, h));
    float sunAmt = pow(clamp(dot(normalize(vDir), normalize(uSun)), 0.0, 1.0), 220.0);
    float halo = pow(clamp(dot(normalize(vDir), normalize(uSun)), 0.0, 1.0), 8.0);
    col += vec3(1.0, 0.93, 0.74) * sunAmt * 1.6 + vec3(1.0, 0.9, 0.7) * halo * 0.22;
    gl_FragColor = vec4(col, 1.0);
  }`;

function cloudTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, 256, 128);
  const blobs = 18;
  for (let i = 0; i < blobs; i++) {
    const x = 40 + Math.random() * 176;
    const y = 58 + (Math.random() - 0.5) * 34;
    const r = 16 + Math.random() * 30;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const a = 0.16 + Math.random() * 0.16;
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.6, `rgba(255,255,255,${a * 0.55})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CloudActor {
  sprite: THREE.Sprite;
  angle: number;
  radius: number;
  height: number;
  speed: number;
}

interface BalloonActor {
  group: THREE.Group;
  angle: number;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

interface FlockActor {
  group: THREE.Group;
  radius: number;
  height: number;
  speed: number;
  phase: number;
}

export interface OutdoorOptions {
  /** 太阳方向（世界坐标，越小越靠地平线） */
  sunDir?: [number, number, number];
  /** 天空主色，默认晴天午后 */
  palette?: { top: string; mid: string; horizon: string };
  balloons?: number;
  flocks?: number;
  /** 地平线树带密度，0 表示不生成 */
}

/** 单只远处飞鸟的剪影（两片翅膀，扇动由 update 驱动） */
function makeBirdSilhouette(color: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(
      new Float32Array([0, 0, 0.12, -0.52, 0.06, -0.1, -0.06, 0, -0.24, 0, 0, 0.12, 0.06, 0, -0.24, 0.52, 0.06, -0.1]),
      3,
    ),
  );
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
}

export class OutdoorScenery {
  private readonly group = new THREE.Group();
  private readonly clouds: CloudActor[] = [];
  private readonly balloons: BalloonActor[] = [];
  private readonly flocks: FlockActor[] = [];
  private readonly sky: THREE.Mesh;
  private readonly cloudTex: THREE.CanvasTexture;
  private time = 0;

  constructor(scene: THREE.Scene, opts: OutdoorOptions = {}) {
    const palette = opts.palette ?? { top: "#5aa7e8", mid: "#a8d8f5", horizon: "#e8f4ff" };
    const sunDir = new THREE.Vector3(...(opts.sunDir ?? [0.45, 0.62, 0.42])).normalize();

    // 天穹
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color(palette.top) },
        uMid: { value: new THREE.Color(palette.mid) },
        uHorizon: { value: new THREE.Color(palette.horizon) },
        uSun: { value: sunDir.clone() },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(620, 32, 20), skyMat);
    this.sky.renderOrder = -20;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);

    // 太阳光晕
    const sunSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTexture(),
        color: 0xfff4d0,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    sunSprite.position.copy(sunDir.clone().multiplyScalar(430));
    sunSprite.scale.setScalar(120);
    this.group.add(sunSprite);

    // Terrain and trees are shared with walk-through venues.
    const rng = mulberry32(20261226);
    // 云层
    this.cloudTex = cloudTexture();
    const cloudCount = 26;
    for (let i = 0; i < cloudCount; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.cloudTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.5 + rng() * 0.35,
        depthWrite: false,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      const actor: CloudActor = {
        sprite,
        angle: rng() * Math.PI * 2,
        radius: 165 + rng() * 230,
        height: 55 + rng() * 130,
        speed: 0.006 + rng() * 0.012,
      };
      const scale = 90 + rng() * 170;
      sprite.scale.set(scale, scale * 0.5, 1);
      this.clouds.push(actor);
      this.group.add(sprite);
    }

    // 热气球
    const balloonCount = opts.balloons ?? 3;
    for (let i = 0; i < balloonCount; i++) {
      const group = new THREE.Group();
      const hue = [0xff6f61, 0xffd166, 0x6fd3c7, 0x8fb8ff][i % 4];
      const canopy = new THREE.Mesh(
        new THREE.SphereGeometry(3.4, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({ color: new THREE.Color(hue), roughness: 0.8, flatShading: false }),
      );
      canopy.scale.set(1, 1.15, 1);
      group.add(canopy);
      for (let k = 0; k < 6; k++) {
        const stripe = new THREE.Mesh(
          new THREE.SphereGeometry(3.44, 16, 10, (k / 6) * Math.PI * 2, Math.PI / 12, 0, Math.PI * 0.6),
          new THREE.MeshStandardMaterial({ color: 0xfff6e2, roughness: 0.85 }),
        );
        stripe.scale.set(1, 1.15, 1);
        group.add(stripe);
      }
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.1, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xa9764a, roughness: 1 }),
      );
      basket.position.y = -4.6;
      group.add(basket);
      const ropeGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.7, -4.0, -0.7),
        new THREE.Vector3(-0.5, -2.6, -0.5),
        new THREE.Vector3(0.7, -4.0, 0.7),
        new THREE.Vector3(0.5, -2.6, 0.5),
      ]);
      group.add(new THREE.LineSegments(ropeGeo, new THREE.LineBasicMaterial({ color: 0x6b4a2f })));
      const actor: BalloonActor = {
        group,
        angle: rng() * Math.PI * 2,
        radius: 95 + rng() * 90,
        height: 42 + rng() * 40,
        speed: 0.008 + rng() * 0.01,
        phase: rng() * Math.PI * 2,
      };
      this.balloons.push(actor);
      this.group.add(group);
    }

    // 远处飞鸟群
    const flockCount = opts.flocks ?? 3;
    for (let i = 0; i < flockCount; i++) {
      const flock = new THREE.Group();
      const n = 7 + Math.floor(rng() * 5);
      for (let k = 0; k < n; k++) {
        const bird = makeBirdSilhouette("#3d4a55");
        bird.position.set((rng() - 0.5) * 9, (rng() - 0.5) * 2.4, (rng() - 0.5) * 7);
        bird.scale.setScalar(0.9 + rng() * 0.5);
        bird.rotation.y = Math.PI;
        flock.add(bird);
      }
      const actor: FlockActor = {
        group: flock,
        radius: 70 + rng() * 70,
        height: 34 + rng() * 26,
        speed: 0.05 + rng() * 0.04,
        phase: rng() * Math.PI * 2,
      };
      this.flocks.push(actor);
      this.group.add(flock);
    }

    scene.add(this.group);
  }

  private glowTexture(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.28, "rgba(255,240,200,0.55)");
    g.addColorStop(1, "rgba(255,230,180,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  update(dt: number, time: number): void {
    this.time = time;
    for (const c of this.clouds) {
      c.angle += c.speed * dt;
      c.sprite.position.set(
        Math.cos(c.angle) * c.radius,
        c.height + Math.sin(time * 0.12 + c.angle) * 2.5,
        Math.sin(c.angle) * c.radius,
      );
    }
    for (const b of this.balloons) {
      b.angle += b.speed * dt;
      b.group.position.set(
        Math.cos(b.angle) * b.radius,
        b.height + Math.sin(time * 0.4 + b.phase) * 3.2,
        Math.sin(b.angle) * b.radius,
      );
      b.group.rotation.y = -b.angle + Math.PI;
      b.group.rotation.z = Math.sin(time * 0.5 + b.phase) * 0.05;
    }
    for (const f of this.flocks) {
      const a = f.phase + time * f.speed;
      f.group.position.set(Math.cos(a) * f.radius, f.height + Math.sin(time * 0.5 + f.phase) * 3, Math.sin(a) * f.radius);
      f.group.rotation.y = -a;
      for (const child of f.group.children) {
        child.rotation.z = Math.sin(time * 6 + child.position.x) * 0.5;
      }
    }
  }

  dispose(): void {
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) m?.dispose();
    });
    this.cloudTex.dispose();
    this.group.removeFromParent();
  }
}

/** 固定种子的伪随机，保证每次进园远景一致 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
