import * as THREE from "three";
import { SplashSystem } from "../../common";
import { isActing, type WalkThemeWorld } from "./types";

const floorJets = [
  [-3.9, 5.4],
  [3.9, 5.4],
  [2.6, -4.9],
  [-2.6, -4.9],
];
const tau = Math.PI * 2;
const up = new THREE.Vector3(0, 1, 0);

// 六条抛物线、两排水帘和四组地喷共用水流、水滴与波纹三个实例批次。
export class SplashWorld implements WalkThemeWorld {
  private splash: SplashSystem | null = null;
  private boost = 0;
  // 水纹只覆盖池面，保留实体池沿和落水处的同心波。
  private readonly pool = new THREE.Mesh(
    new THREE.CircleGeometry(2.87, 64).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader: `
        varying vec2 p;
        void main() {
          p = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        uniform float clock;
        void main() {
          vec2 q = p*5. + .62*sin(p.yx*3.2 + clock);
          float wave = sin(q.x+clock) + sin(q.y-clock*.8) + .67*cos(q.x+q.y+clock*.5);
          float glint = smoothstep(1.88,2.64,wave);
          vec3 col = mix(vec3(.008,.34,.57), vec3(.044,.81,.87), smoothstep(.9,2.9,length(p)));
          gl_FragColor = vec4(col + vec3(.32,.21,.13)*glint + .032*wave, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  private readonly tr = new THREE.Object3D();
  private readonly direction = new THREE.Vector3();
  private readonly water = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.94, 1, 1, 8),
    new THREE.MeshPhongMaterial({
      color: 0x64dcff,
      specular: 0xffffff,
      shininess: 38,
      transparent: true,
      opacity: 0.73,
      depthWrite: false,
    }),
    6 * 32 + 18 + 4,
  );
  private readonly drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 7, 5),
    new THREE.MeshPhongMaterial({
      color: 0xa3edff,
      specular: 0xffffff,
      shininess: 22,
    }),
    6 * 20 + 18 * 9 + 4 * 28,
  );
  private readonly rings = new THREE.InstancedMesh(
    new THREE.TorusGeometry(1, 0.043, 5, 28).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xe1ffff,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
    6 * 2 + 18 + 4 * 2,
  );

  setup(scene: THREE.Scene): void {
    for (const mesh of [this.water, this.drops, this.rings]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    this.pool.position.y = .892;
    scene.add(this.pool);
    this.water.name = "SplashStreams";
    this.splash = new SplashSystem(scene, 300);
    const mat = this.splash.points.material as THREE.PointsMaterial;
    mat.color.set("#bfefff");
    mat.size = 0.32;
    this.update(0, 0, new Map());
  }

  private segment(a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const tr = this.tr;
    const d = this.direction.subVectors(b, a);
    tr.position.lerpVectors(a, b, 0.5);
    tr.scale.set(r, d.length() + 0.014, r);
    tr.quaternion.setFromUnitVectors(up, d.normalize());
    tr.updateMatrix();
    this.water.setMatrixAt(this.water.count++, tr.matrix);
  }

  private bead(
    mesh: THREE.InstancedMesh,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
  ) {
    const tr = this.tr;
    tr.position.set(x, y, z);
    tr.quaternion.identity();
    tr.scale.set(r, h, r);
    tr.updateMatrix();
    mesh.setMatrixAt(mesh.count++, tr.matrix);
  }

  update(dt: number, time: number, actionUntil: Map<string, number>): void {
    this.pool.material.uniforms.clock.value = time;
    this.boost = THREE.MathUtils.damp(
      this.boost,
      isActing(actionUntil, time) ? 1 : 0,
      5,
      dt,
    );
    const power = this.boost;
    const a = new THREE.Vector3(),
      b = new THREE.Vector3();
    this.water.count = this.drops.count = this.rings.count = 0;
    // 固定落水半径。提高喷压时抛物线顶点升高，水仍落在池沿内侧。
    for (let k = 0; k < 6; k++) {
      const angle = (k * tau) / 6;
      const x = Math.cos(angle),
        z = Math.sin(angle);
      const lift = 5.9 + 2.7 * power + 0.32 * Math.sin(time * 2.6 + k);
      const arc = (v: THREE.Vector3, t: number) => {
        const r = 0.34 + 2.08 * t;
        return v.set(r * x, 3.65 + lift * t - (lift + 2.75) * t * t, r * z);
      };
      arc(a, 0);
      for (let i = 1; i <= 32; i++) {
        const t = i / 32;
        arc(b, t);
        this.segment(
          a,
          b,
          0.061 - 0.024 * t + 0.006 * Math.sin(28 * t - time * 8),
        );
        a.copy(b);
      }
      for (let i = 0; i < 20; i++) {
        const t = (time * 0.79 + i * 0.618 + k * 0.13) % 1;
        arc(b, t);
        const d = 0.09 * t * Math.sin(i * 4);
        this.bead(
          this.drops,
          b.x + d * z,
          b.y + 0.09 * Math.cos(i * 2) * t,
          b.z - d * x,
          0.04,
          0.064,
        );
      }
      for (let i = 0; i < 2; i++)
        this.bead(
          this.rings,
          a.x,
          0.905,
          a.z,
          0.09 + 0.4 * ((time * 1.18 + i * 0.5 + k * 0.23) % 1),
          0.24,
        );
    }

    for (const cx of [-6.8, 6.8]) {
      for (let k = 0; k < 9; k++) {
        const angle = Math.PI * (0.14 + 0.09 * k);
        const x = cx + 2.68 * Math.cos(angle),
          y = 0.325 + 2.68 * Math.sin(angle);
        const z = -2.4,
          dz = (k % 2 ? 1 : -1) * (0.19 + power * 0.45);
        this.segment(
          a.set(x, y, z),
          b.set(x, 0.26, z + dz),
          0.026 + power * 0.012,
        );
        for (let j = 0; j < 9; j++) {
          const t = (time * 1.3 + j / 9 + k * 0.27) % 1;
          this.bead(
            this.drops,
            x + 0.039 * Math.sin(j * 7 + k),
            y - (y - 0.26) * t * t,
            z + dz * t * t,
            0.037,
            0.082,
          );
        }
        this.bead(
          this.rings,
          x,
          0.266,
          z + dz,
          0.08 + 0.147 * ((time * 1.65 + k * 0.18) % 1),
          0.16,
        );
      }
    }

    floorJets.forEach(([x, z], k) => {
      const phase = time * 1.83 - (k * Math.PI) / 2;
      const rise = Math.max(0, Math.sin(phase));
      const height = 0.055 + 1.54 * rise + 1.45 * power;
      this.segment(
        a.set(x, 0.355, z),
        b.set(x, 0.355 + height, z),
        0.088 + 0.026 * rise,
      );
      for (let i = 0; i < 28; i++) {
        const t = (time * 1.4 + i * 0.618) % 1;
        const r = t * (0.13 + height * 0.21);
        this.bead(
          this.drops,
          x + r * Math.cos(i * 2.4),
          0.357 + 4 * t * (1 - t) * height * (1 + 0.095 * Math.sin(i)),
          z + r * Math.sin(i * 2.4),
          0.048,
          0.08,
        );
      }
      for (let i = 0; i < 2; i++)
        this.bead(
          this.rings,
          x,
          0.264,
          z,
          0.58 + 0.47 * ((time + i * 0.5) % 1),
          0.25,
        );
    });
    for (const mesh of [this.water, this.drops, this.rings])
      mesh.instanceMatrix.needsUpdate = true;
    this.splash?.update(dt);
  }

  trigger(id: string, pos: THREE.Vector3): void {
    this.splash?.spawn(pos.x, Math.min(pos.y, 1.6), pos.z, 26, 1.15);
    for (const [x, z] of floorJets) this.splash?.spawn(x, 0.45, z, 16, 1);
    if (id === "ball") this.splash?.spawn(0, 3.65, 0, 22, 0.85);
  }

  dispose(): void {
    this.pool.removeFromParent();
    this.pool.geometry.dispose();
    this.pool.material.dispose();
    this.splash?.dispose();
    this.splash = null;
    for (const mesh of [this.water, this.drops, this.rings]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    }
  }
}
