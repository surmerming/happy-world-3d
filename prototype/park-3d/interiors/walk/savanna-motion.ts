import * as T from "three";
import { bout } from "./behavior";

// Rotate the neck about its base in the native model coordinates, fading at the shoulders.
function forage(mesh: T.Mesh, id: string) {
  const g = mesh.geometry,
    p = g.attributes.position;
  const delta = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  const pivot =
    id === "zebra"
      ? new T.Vector3(-0.12, 0.11, 0.04)
      : id === "giraffe"
        ? new T.Vector3(-0.06, 0.08, 0.03)
        : new T.Vector3(-0.25, 0.12, 0.1);
  const axis = id === "giraffe" ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 0, 1);
  const point = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i);
    const weight =
      id === "zebra"
        ? T.MathUtils.smoothstep(-point.x, 0.09, 0.32) * T.MathUtils.smoothstep(point.y, -0.04, 0.11)
        : T.MathUtils.smoothstep(point.y, 0.09, 0.27);
    point
      .sub(pivot)
      .applyAxisAngle(axis, weight * (id === "zebra" ? 0.76 : 0.35))
      .add(pivot);
    delta.setXYZ(i, point.x - p.getX(i), point.y - p.getY(i), point.z - p.getZ(i));
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [delta];
  mesh.updateMorphTargets();
}

export function savannaMotion(scene: T.Object3D, anchor: T.Group, model: T.Group, id: string, clips: T.AnimationClip[]) {
  const idle = clips.find((c) => c.name === "Idle");
  if (idle) {
    const mixer = new T.AnimationMixer(model);
    mixer.clipAction(idle).play();
    return (t: number) => mixer.setTime(t % idle.duration);
  }
  const mesh = model.children[0];
  if (mesh instanceof T.Mesh && ["giraffe", "zebra", "ostrich"].includes(id)) {
    forage(mesh, id);
    const herd = [mesh];
    if (id === "zebra") {
      for (const [x, z, size, yaw] of [
        [-15.9, -11.6, 0.92, 1.1],
        [-12, -13.1, 0.69, -0.65],
      ]) {
        const companion = anchor.clone();
        companion.position.set(x, anchor.position.y * size, z);
        companion.scale.setScalar(size);
        companion.rotation.y = yaw;
        scene.add(companion);
        herd.push(companion.children[0].children[0] as T.Mesh);
      }
    }
    return (t: number) =>
      herd.forEach((m, i) => {
        m.morphTargetInfluences![0] = bout((t + i * 3.3) % 9, 1, 6, 1.65);
      });
  }
  if (id === "asian-elephant") {
    // The trunk tip is measured in the unscaled elephant mesh.
    const source = scene.worldToLocal(model.localToWorld(new T.Vector3(-0.045, 0.095, 0.395)));
    const drops = new T.InstancedMesh(
      new T.SphereGeometry(1, 5, 4),
      new T.MeshStandardMaterial({ color: 0x98e7fc }),
      90,
    );
    drops.frustumCulled = false;
    scene.add(drops);
    const pose = new T.Object3D();
    return (t: number) => {
      const phase = t % 7;
      drops.count = 0;
      for (let i = 0; i < 90; i++) {
        const age = phase - i * 0.018;
        if (age < 0 || age > 1.15) continue;
        const y = source.y + (4 + 0.35 * Math.sin(i * 7)) * age - 4.905 * age * age;
        if (y < 0.05) continue;
        pose.position.set(
          source.x + age * (2.3 + 0.28 * Math.cos(i * 11)),
          y,
          source.z - age * (1.8 + 0.5 * Math.sin(i * 3)),
        );
        pose.scale.setScalar(0.025 + 0.024 * Math.cos(i) ** 2);
        pose.updateMatrix();
        drops.setMatrixAt(drops.count++, pose.matrix);
      }
      drops.instanceMatrix.needsUpdate = true;
    };
  }
  const y = anchor.position.y;
  return (t: number) => {
    if (id === "hippopotamus") anchor.position.y = y - 0.14 + 0.15 * Math.sin(t * 1.22);
    else {
      const breath = 0.009 * Math.sin(t * 2 + anchor.position.x);
      anchor.scale.y = 1 + breath;
      anchor.position.y = y * (1 + breath);
    }
  };
}
