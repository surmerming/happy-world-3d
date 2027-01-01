import { savannaMotion } from "./savanna-motion";
import { animatePolar } from "./polar-motion";
import { ASSET_BASE } from "../../app/dom";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { disposeObject } from "../common";
import { residents } from "./residents";
import type { WalkConfig } from "../../core/types";

// The source scan has only a few large spines. Fill the gaps on its upper dome.
function urchinSpines(size: number) {
  const count = 460;
  const spikes = new T.InstancedMesh(
    new T.ConeGeometry(size * 0.017, size * 0.31, 5),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }),
    count,
  );
  const pose = new T.Object3D();
  const color = new T.Color();
  for (let i = 0; i < count; i++) {
    const y = ((i + 0.5) / count) * 1.65 - 0.65;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    pose.position.set(r * Math.cos(a), y, r * Math.sin(a));
    pose.quaternion.setFromUnitVectors(pose.up, pose.position);
    pose.position.multiplyScalar(size * 0.32);
    pose.scale.y = 0.72 + 0.28 * Math.sin(i * 12.1);
    pose.updateMatrix();
    spikes.setMatrixAt(i, pose.matrix);
    spikes.setColorAt(i, color.setHex([0x202242, 0x30365c, 0x494275][i % 3]));
  }
  return spikes;
}

export class ResidentModels {
  private closed = false;
  private skeletons: T.Skeleton[] = [];
  private motions: ((time: number) => void)[] = [];
  mount(scene: T.Object3D, theme: WalkConfig["theme"]) {
    const loader = new GLTFLoader();
    for (const { id, theme: room, position, size } of residents) {
      if (theme !== room) continue;
      const anchor = new T.Group();
      anchor.name = "resident-" + id;
      anchor.position.fromArray(position);
      anchor.position.y += size * 0.4;
      scene.add(anchor);
      const url = new URL(`wildlife/${id}.glb`, ASSET_BASE);
      loader.load(url.href, ({ scene: model, animations }) => {
        if (this.closed) {
          disposeObject(model);
          return;
        }
        if (id === "horned-sea-star") model.rotateX(-Math.PI / 2);
        if (id === "golden-snub-nosed-monkey") model.rotateY(0.44);
        if (id === "emu") model.rotateY(-0.7);
        if (id === "capybara") model.rotateY(-0.48);
        if (id === "walrus") model.rotateY(0.55);
        const box = new T.Box3().setFromObject(model, true);
        const extent = box.getSize(new T.Vector3());
        const scale = size / Math.max(extent.x, extent.y, extent.z);
        model.scale.setScalar(scale);
        model.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale);
        model.traverse((m) => {
          if (m instanceof T.Mesh) m.castShadow = m.receiveShadow = true;
        });
        anchor.position.y = position[1] + (extent.y * scale) / 2;
        anchor.add(model);
        if (id === "sea-urchin") {
          anchor.add(urchinSpines(size));
          anchor.position.y -= size * 0.09;
        }
        if (id === "golden-snub-nosed-monkey") {
          const stump = new T.Mesh(new T.CylinderGeometry(0.37, 0.46, 0.58, 13), [
            new T.MeshStandardMaterial({ color: 0x885333 }),
            new T.MeshStandardMaterial({ color: 0xe5b77e }),
            new T.MeshStandardMaterial({ color: 0x654323 }),
          ]);
          stump.position.set(position[0], 0.29, position[2] - 0.11);
          stump.castShadow = stump.receiveShadow = true;
          scene.add(stump);
        }
        const y = anchor.position.y;
        if (theme === "savanna") {
          if (id === "asian-elephant") anchor.rotation.y = 2.05;
          if (id === "african-lion") anchor.rotation.y = 1.97;
          model.traverse(node => {
            if (node instanceof T.SkinnedMesh) this.skeletons.push(node.skeleton);
          });
          this.motions.push(savannaMotion(scene, anchor, model, id, animations));
        } else if (id === "arctic-fox" || id === "walrus") {
          this.motions.push(animatePolar(model, anchor, id === "arctic-fox"));
          const animal = model.children[0];
          if (animal instanceof T.SkinnedMesh) this.skeletons.push(animal.skeleton);
        } else if (theme === "aquarium") {
          this.motions.push((t) => {
            const a = t * 0.21;
            anchor.position.set(8 + 3 * Math.cos(a), y + 0.28 * Math.sin(2 * a), 5 + 4 * Math.sin(a));
            anchor.rotation.y = Math.atan2(4 * Math.cos(a), 3 * Math.sin(a)) - 0.2;
          });
        } else if (id === "black-necked-swan") {
          this.motions.push((t) => {
            anchor.position.y = y + 0.025 * Math.sin(t * 2);
            anchor.rotation.y = 0.24 * Math.sin(t * 0.6);
          });
        } else if (theme !== "ocean") {
          this.motions.push((t) => {
            const breath = 0.008 * Math.sin(t * 2 + position[0]);
            anchor.scale.y = 1 + breath;
            anchor.position.y = y + breath * (y - position[1]);
          });
        }
      });
    }
  }
  update(time: number) {
    for (const move of this.motions) move(time);
  }
  dispose() {
    this.closed = true;
    for (const skeleton of this.skeletons) skeleton.dispose();
    this.skeletons.length = 0;
    this.motions.length = 0;
  }
}
