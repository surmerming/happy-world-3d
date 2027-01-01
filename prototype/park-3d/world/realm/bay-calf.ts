import * as T from "three";
import { quality } from "../../core/quality";
import { whale } from "./districts";
import { Model } from "./kit";

export const calfCenter = new T.Vector2(-234, 36);
export const calfHeading = -1.28;

export function bayCalf(root: T.Group) {
  const shape = new Model();
  whale(shape, 0x4098c4);
  const calf = shape.finish(root, "Bay calf");
  calf.scale.setScalar(0.34);
  calf.rotation.order = "YXZ";
  calf.rotation.y = calfHeading;
  calf.position.set(calfCenter.x, -11.48, calfCenter.y);
  const count = { high: 48, medium: 28, low: 14 }[quality];
  const spray = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xb7efff }),
    count,
  );
  spray.name = "Calf spray";
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spray.boundingSphere = new T.Sphere(new T.Vector3(0, 5, 0), 16);
  spray.position.set(2.4, 4.84, 0);
  calf.add(spray);
  const drop = new T.Object3D();
  return (time: number, still: boolean) => {
    calf.position.y = -11.48 + 0.15 * Math.sin(time * 1.7);
    calf.rotation.z = 0.045 * Math.sin(time * 1.7);
    const phase = time % 8;
    spray.visible = !still && phase > 1 && phase < 4.5;
    if (!spray.visible) return;
    for (let i = 0; i < count; i++) {
      const age = phase - 1 - (1.92 * i) / count;
      const a = i * 2.4;
      const speed = 6.4 + 1.2 * Math.sin(i * 5);
      const y = age * (speed - 4.9 * age);
      const r = age * (1 + 0.38 * Math.cos(i));
      drop.position.set(Math.cos(a) * r, y, Math.sin(a) * r).divideScalar(0.34);
      const size = y > 0 ? 0.34 - 0.135 * age : 0;
      drop.scale.set(size, size * 1.6, size);
      drop.updateMatrix();
      spray.setMatrixAt(i, drop.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  };
}
