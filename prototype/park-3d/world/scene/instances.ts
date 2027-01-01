/* 植被、灌木、路灯、长椅与景观石的 InstancedMesh 批量渲染。 */
import * as THREE from "three";
import { quality } from "../../core/quality";
import { garden } from "../garden";
import { buildPropGeometries, buildTreeGeometries } from "../props";

export function buildInstances(scene: THREE.Scene, treeItems: number[][], propItems: number[][]) {
  const detailed = buildTreeGeometries();
  const treeGeos = garden && quality !== "low" ? buildTreeGeometries(true) : detailed;
  const trees: [THREE.InstancedMesh, number][] = [];
  let far = true;
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const dummy = new THREE.Object3D();
  for (let kind = 0; kind < treeGeos.length; kind++) {
    const list = treeItems.filter((it) => it[0] === kind);
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(treeGeos[kind], treeMat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it[1], it[2] - 0.1, it[3]);
      dummy.rotation.set(0, it[5], 0);
      dummy.scale.setScalar(it[4]);
      if (garden) {
        const tilt = Math.sin(it[1] * 7 + it[3]);
        dummy.scale.y *= 1 + 0.19 * tilt;
        dummy.scale.x *= 1 - 0.14 * tilt;
        inst.setColorAt(i, new THREE.Color(1 + 0.14 * tilt, 1 + 0.09 * tilt, 1 - 0.14 * tilt));
        if (kind === 2 && Math.cos(it[1] * 0.11 + it[3] * 0.04) > 0.16) inst.setColorAt(i, new THREE.Color(1.85, 0.94, 0.64));
      }
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    trees.push([inst, kind]);
    inst.receiveShadow = garden;
    scene.add(inst);
  }

  const { solid, lampBulb } = buildPropGeometries();
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  for (let kind = 0; kind < solid.length; kind++) {
    const list = propItems.filter((it) => it[0] === kind);
    if (!list.length) continue;
    const inst = new THREE.InstancedMesh(solid[kind], propMat, list.length);
    list.forEach((it, i) => {
      dummy.position.set(it[1], it[2], it[3]);
      dummy.rotation.set(0, it[4], 0);
      dummy.scale.setScalar(it[5]);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    scene.add(inst);
  }
  const lamps = propItems.filter((it) => it[0] === 0);
  if (lamps.length) {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd98a,
      emissiveIntensity: 1.8,
      roughness: 0.4,
    });
    const inst = new THREE.InstancedMesh(lampBulb, bulbMat, lamps.length);
    lamps.forEach((it, i) => {
      dummy.position.set(it[1], it[2], it[3]);
      dummy.rotation.set(0, it[4], 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    scene.add(inst);
  }
  return {
    treeMeshes: trees,
    update(distance: number) {
      if (treeGeos === detailed || (far ? distance >= 360 : distance <= 430)) return;
      far = !far;
      for (const [tree, kind] of trees) tree.geometry = (far ? treeGeos : detailed)[kind];
    },
    dispose() {
      for (const geo of new Set([...treeGeos, ...detailed])) geo.dispose();
    },
  };
}
