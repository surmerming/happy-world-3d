import { visits } from "./visits";
import { storefronts } from "./storefronts";
/* 中心大街游客人流：家庭结伴游览、排队、消费和观看演出。 */
import * as THREE from "three";
import { CrowdFigures } from "./figure";

// Two streams of families walk between the crossing and the lake. Store each
// body part in a batch so crowd size does not multiply the number of draws.
export function promenade(scene: THREE.Group) {
  storefronts(scene);
  const count = 32;
  const figures = new CrowdFigures(scene, count);
  const { heads, bodies, legs, arms, shoes, packs } = figures;
  const simulate = visits(scene, count);
  const umbrellas = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.85, 0.44, 9),
    new THREE.MeshStandardMaterial(),
    count,
  );
  umbrellas.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 65), 56);
  const matrix = new THREE.Matrix4();
  Array.from({ length: count }).forEach((_, i) =>
    umbrellas.setColorAt(
      i,
      new THREE.Color([0xff6c75, 0xfbb849, 0x3787af][i % 3]),
    ),
  );
  scene.add(umbrellas);
  let last = 0;
  return (time: number) => {
    const status = scene.parent!.userData,
      dt = Math.max(0, time - last);
    last = time;
    const watch = +!!status.parade;
    umbrellas.visible = !!status.rain;
    simulate(dt, status).forEach(
      ({ x: xw, z: zw, yaw, phase, floor, waiting }, i) => {
        const h = i % 2 ? 0.78 : 1.04;
        figures.setFrame(xw, zw, yaw);
        if (umbrellas.visible)
          umbrellas.setMatrixAt(
            i,
            matrix.makeTranslation(xw, 2.86 * h + floor, zw),
          );
        const x = 0,
          z = 0;
        const hip = floor + h * (0.94 + 0.037 * Math.cos(2 * phase));
        figures.put(
          bodies,
          i,
          x,
          hip + 0.39 * h,
          z,
          0.64 * h,
          0.58 * h,
          0.44 * h,
        );
        figures.put(
          heads,
          2 * i,
          x,
          hip + 1.12 * h,
          z,
          0.29 * h,
          0.32 * h,
          0.29 * h,
        );
        figures.put(
          heads,
          2 * i + 1,
          x,
          hip + 1.27 * h,
          z - 0.05 * h,
          0.308 * h,
          0.216 * h,
          0.31 * h,
        );
        figures.put(
          packs,
          i,
          x,
          hip + 0.51 * h,
          z - 0.246 * h,
          0.248 * h,
          0.318 * h,
          0.14 * h,
        );
        for (let k = 0; k < 2; k++) {
          const s = k * 2 - 1,
            stride = Math.sin(phase) * s * (1 - waiting);
          const footZ = z + 0.365 * h * stride;
          const footY =
            floor +
            h *
              (0.13 + 0.23 * (1 - waiting) * Math.max(0, s * Math.cos(phase)));
          const kneeZ =
            (footZ + z) * 0.5 +
            0.5 *
              Math.sqrt(
                Math.max(
                  0,
                  (0.902 * h) ** 2 - (hip - footY) ** 2 - (footZ - z) ** 2,
                ),
              );
          const kneeY = (hip + footY) * 0.5;
          const lx = x + s * 0.15 * h,
            ax = x + s * 0.35 * h,
            index = 4 * i + k * 2;
          figures.limb(legs, index, lx, hip, z, kneeY, kneeZ, 0.217 * h);
          figures.limb(
            legs,
            index + 1,
            lx,
            kneeY,
            kneeZ,
            footY,
            footZ,
            0.184 * h,
          );
          figures.put(
            shoes,
            2 * i + k,
            lx,
            footY - 0.038 * h,
            footZ + 0.07 * h,
            0.125 * h,
            0.094 * h,
            0.186 * h,
          );
          const elbow = z - 0.155 * h * stride;
          figures.limb(
            arms,
            index,
            ax,
            hip + 0.71 * h,
            z,
            hip + 0.34 * h,
            elbow,
            0.19 * h,
          );
          figures.limb(
            arms,
            index + 1,
            ax,
            hip + 0.34 * h,
            elbow,
            hip +
              (umbrellas.visible || watch > 0.6 || waiting > 0.9
                ? 0.68 + 0.12 * Math.sin(time * 4 + i)
                : 0.055) *
                h,
            elbow + 0.14 * h - 0.15 * h * stride,
            0.151 * h,
          );
        }
      },
    );
    if (umbrellas.visible) umbrellas.instanceMatrix.needsUpdate = true;
    figures.commit();
  };
}
