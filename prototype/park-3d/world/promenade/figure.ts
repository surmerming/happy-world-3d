/* 游客群像实例化：头、身体、四肢、鞋与背包各用一个 InstancedMesh 批量绘制。 */
import * as THREE from "three";

const CLOTH = [0x355f80, 0xb72e1d, 0xd9872e, 0xffe9b6, 0x246856, 0x963c56, 0x30579c];
const SKIN = [0xe2a979, 0xf5bd8a, 0xa36942, 0xdf996e];

export class CrowdFigures {
  readonly heads: THREE.InstancedMesh;
  readonly bodies: THREE.InstancedMesh;
  readonly legs: THREE.InstancedMesh;
  readonly arms: THREE.InstancedMesh;
  readonly shoes: THREE.InstancedMesh;
  readonly packs: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private readonly frame = new THREE.Matrix4();
  private readonly paint = new THREE.Color();
  private readonly all: THREE.InstancedMesh[];

  constructor(scene: THREE.Group, count: number) {
    const ball = new THREE.SphereGeometry(1, 9, 6);
    const capsule = new THREE.CapsuleGeometry(0.5, 1, 3, 7);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.82 });
    const batch = (g: THREE.BufferGeometry, n: number) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.name = "PromenadeCrowd";
      m.castShadow = m.receiveShadow = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 65), 47);
      scene.add(m);
      return m;
    };
    this.heads = batch(ball, count * 2);
    this.bodies = batch(capsule, count);
    this.legs = batch(capsule, count * 4);
    this.arms = batch(capsule, count * 4);
    this.shoes = batch(ball, count * 2);
    this.packs = batch(ball, count);
    this.all = [this.heads, this.bodies, this.legs, this.arms, this.shoes, this.packs];

    const paint = this.paint;
    for (let i = 0; i < count; i++) {
      const shirt = CLOTH[(i * 5) % CLOTH.length];
      this.heads.setColorAt(2 * i, paint.set(SKIN[i % 4]));
      this.heads.setColorAt(2 * i + 1, paint.set(i % 3 === 1 ? 0x784225 : 0x34231f));
      this.bodies.setColorAt(i, paint.set(shirt));
      this.packs.setColorAt(i, paint.set(CLOTH[(i + 1) % 7]));
      for (let j = 0; j < 4; j++) {
        this.legs.setColorAt(4 * i + j, paint.set(i % 3 ? 0x26374c : 0x824d32));
        this.arms.setColorAt(4 * i + j, paint.set(j % 2 ? SKIN[i % 4] : shirt));
        this.shoes.setColorAt(2 * i + (j % 2), paint.set(i % 2 ? 0x322419 : 0xf2e8ce));
      }
    }
  }

  /** 设置当前行人的世界坐标与朝向（后续 put/limb 均乘以此矩阵） */
  setFrame(x: number, z: number, rotY: number): void {
    this.frame.makeRotationY(rotY).setPosition(x, 0, z);
  }

  put(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, d: number, angle = 0): void {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.x = angle;
    this.dummy.scale.set(w, h, d);
    this.dummy.updateMatrix();
    m.setMatrixAt(i, this.dummy.matrix.premultiply(this.frame));
  }

  limb(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, y1: number, z1: number, w: number): void {
    this.put(m, i, x, (y + y1) * 0.5, (z + z1) * 0.5, w, Math.hypot(y - y1, z - z1) * 0.65, w, Math.atan2(z - z1, y - y1));
  }

  commit(): void {
    for (const m of this.all) m.instanceMatrix.needsUpdate = true;
  }
}