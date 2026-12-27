import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { disposeObject, rootNodes } from "../common";

// The source points along -X. Align with the park's -Z heading before
// measuring distance along the spine. Share two quadrature poses across whales.
function prepareBody(body: THREE.Mesh) {
  const geometry = body.geometry;
  geometry.rotateY(-Math.PI / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const length = box.max.z - box.min.z;
  geometry.translate(0.01, 0, -box.getCenter(new THREE.Vector3()).z);
  const positions = geometry.getAttribute("position");
  const poses = [0, Math.PI / 2].map((phase) => {
    const pose = positions.clone();
    for (let i = 0; i < positions.count; i++) {
      const u = positions.getZ(i) / length + 0.5;
      const tail = THREE.MathUtils.smoothstep(u, 0.34, 1);
      pose.setY(i, positions.getY(i) + length * 0.095 * tail * Math.sin(phase - 4.2 * u));
    }
    return pose;
  });
  geometry.morphAttributes.position = poses;
  geometry.computeBoundingSphere();
  body.updateMorphTargets();
  body.castShadow = body.receiveShadow = true;
  return length;
}

// Surface ripples stay on the water plane as the head rises and sinks.
function createWake() {
  const geometry = new THREE.RingGeometry(0.977, 1, 64, 1, 0.35, Math.PI * 1.78);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: 0xd5ffff, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geometry, material);
}

export class Belugas {
  private closed = false;
  private bodies: THREE.Mesh[] = [];
  private readonly wakes: ReturnType<typeof createWake>[];
  private readonly anchors: THREE.Object3D[];

  constructor(glb: THREE.Group) {
    this.anchors = rootNodes(glb, /^ACTOR__beluga_\d+$/);
    this.wakes = this.anchors.map(() => {
      const wake = createWake();
      glb.add(wake);
      return wake;
    });
    if (this.anchors.length) void this.install();
  }

  private async install() {
    const url = new URL("../../../../src/models/beluga-whale-web.glb", import.meta.url);
    const asset = await new GLTFLoader().loadAsync(url.href).catch(() => null);
    if (!asset) return;
    const body = asset.scene.children[0];
    if (this.closed || !(body instanceof THREE.Mesh)) {
      disposeObject(asset.scene);
      return;
    }
    const length = prepareBody(body);
    this.bodies = this.anchors.map((anchor, i) => {
      const model = body.clone();
      model.scale.setScalar((i ? 2.95 : 3.35) / length);
      // Retain the original mesh for normal scene disposal, without hiding children.
      anchor.traverse((child) => {
        if (child instanceof THREE.Mesh) child.geometry.setDrawRange(0, 0);
      });
      anchor.add(model);
      return model;
    });
  }

  update(time: number) {
    // Swim in formation, along the open diagonal between the two ice shelves.
    this.anchors.forEach((anchor, i) => {
      const angle = time * 0.32 + i * Math.PI;
      const x = 2.8 * Math.cos(angle),
        z = 1.38 * Math.sin(angle);
      const dx = -2.8 * Math.sin(angle),
        dz = 1.38 * Math.cos(angle);
      const cycle = time * 0.66 + i * Math.PI;
      const surface = ((1 + Math.sin(cycle)) / 2) ** 3;
      anchor.position.set(8 + 0.8 * x - 0.6 * z, -0.12 + surface * 0.28 - .33*Math.max(0,-Math.sin(cycle))**2, -1 + 0.6 * x + 0.8 * z);
      anchor.rotation.set(
        0.09 * Math.cos(cycle),
        Math.atan2(-dx, -dz) - Math.atan2(0.6, 0.8),
        -0.09 * Math.cos(angle) ** 2,
        "YXZ",
      );
      const wake = this.wakes[i];
      const spread = (time * 0.83 + i * 0.5) % 1;
      wake.position.set(anchor.position.x, 0.119, anchor.position.z);
      wake.rotation.y = anchor.rotation.y;
      wake.scale.set(0.48 + spread * 0.36, 1, 1.23 + spread * 0.55);
      wake.material.opacity = Math.sin(Math.PI * spread) * (0.12 + surface * 0.38);
      const weights = this.bodies[i]?.morphTargetInfluences;
      if (weights) {
        const beat = time * 2.6 + i * 1.7 + .65*Math.sin(time*.85);
        weights[0] = Math.cos(beat);
        weights[1] = Math.sin(beat);
      }
    });
  }

  dispose() {
    this.closed = true;
    this.bodies = [];
  }
}
