import { quality } from "../../core/quality";
import { soapBubbles } from "./bubbles";
import * as THREE from "three";
import { FountainFx, type FountainJet } from "../../interiors/common/fountain";

// Match garden_detail.lagoon's local fixture coordinates (Blender Y maps to -Z).
export function createSplashPadWater(parent: THREE.Object3D) {
  const pad = new THREE.Group();
  pad.name = "SplashPadWater";
  pad.position.set(99, 0.62, 60);
  pad.scale.setScalar(1.08);
  parent.add(pad);

  const whale = new FountainFx(pad, [
    { base: [0, 3.5, 0], count: 140, vy: 9.8, spread: 0.78, radius: 0.16 },
  ]);
  const floor: FountainJet[] = [];
  for (const x of [-3.7, 3.7])
    for (const z of [-5.55, 5.55])
      floor.push({
        base: [x, 0.115, z],
        count: 52,
        vy: 6.9,
        spread: 0.34,
        radius: 0.135,
      });
  const ground = new FountainFx(pad, floor);

  // The continuous streams are part of garden.glb. One batch of moving beads
  // traces all six arcs and the nine nozzles on each arch.
  const drops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xe2fcff }),
    6 * 15 + 18 * 7,
  );
  drops.name = "SplashPadDrops";
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pad.add(drops);
  const matrix = new THREE.Matrix4();
  function bead(x: number, y: number, z: number, r: number, h: number) {
    matrix.makeScale(r, h, r).setPosition(x, y, z);
    drops.setMatrixAt(drops.count++, matrix);
  }

  const foam = soapBubbles({ high: 30, medium: 20, low: 10 }[quality]);
  foam.name = "Whale bubbles";
  foam.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5.5, 0), 5);
  pad.add(foam);
  let previous = -1;
  return (time: number) => {
    if (previous === time) return;
    previous = time;
    for (let i = 0; i < foam.count; i++) {
      const age = (i / foam.count + time / (4 + 0.64 * Math.cos(i * 13))) % 1;
      const angle = i * 2.4 + 0.28 * Math.sin(time + i);
      const radius = 0.28 + age * (2.65 + 0.76 * Math.sin(i * 19));
      const size =
        (0.15 + 0.18 * Math.cos(i * 5) ** 2) *
        THREE.MathUtils.smoothstep(age, 0, 0.2) *
        (1 - THREE.MathUtils.smoothstep(age, 0.76, 0.99));
      matrix
        .makeScale(size, size, size)
        .setPosition(
          radius * Math.cos(angle),
          3.65 + age * (4.2 + Math.sin(i * 3)),
          radius * Math.sin(angle),
        );
      foam.setMatrixAt(i, matrix);
    }
    foam.instanceMatrix.needsUpdate = true;
    whale.power = 0.85 + 0.23 * Math.sin(time * 2.6);
    whale.update(time, 3.5 - 0.884);
    ground.power = 0.82 + 0.27 * Math.cos(time * 3.4);
    ground.update(time);
    drops.count = 0;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      for (let j = 0; j < 15; j++) {
        const t = (time * 0.76 + j * 0.618 + k * 0.17) % 1;
        const r = 0.34 + 2.04 * t;
        const y = 3.65 + 5.7 * t - 8.45 * t * t;
        const drift = 0.14 * t * Math.sin(j * 5 + k);
        bead(r * Math.cos(a) + drift, y, r * Math.sin(a) - drift, 0.078, 0.115);
      }
    }
    for (const cx of [-7.3, 7.3]) {
      for (let k = 0; k < 9; k++) {
        const angle = Math.PI * (0.14 + 0.09 * k);
        const x = cx + 2.68 * Math.cos(angle);
        const y = 0.33 + 2.68 * Math.sin(angle);
        for (let j = 0; j < 7; j++) {
          const t = (time * Math.sqrt(4.9 / (y - 0.15)) + j / 7 + 0.23 * k) % 1;
          bead(
            x,
            y - (y - 0.15) * t * t,
            -2.4 + 0.08 * t * Math.cos(j * 7),
            0.055,
            0.096,
          );
        }
      }
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}
