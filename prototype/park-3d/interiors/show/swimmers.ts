import { installSeaLions } from "./sea-lion";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// 两个海豚图鉴条目都来自 dolphin.glb，园区只需加载一份。
const sources = {
  sealion: new URL("../../assets/wildlife/south-american-sea-lion.glb", import.meta.url),
  dolphin: new URL("../../assets/wildlife/indo-pacific-bottlenose-dolphin.glb", import.meta.url),
  beluga: new URL("../../assets/wildlife/beluga-whale.glb", import.meta.url),
};

export async function installSwimmers(root: THREE.Group, type?: string) {
  if (type !== "beluga" && type !== "dolphin" && type !== "sealion") return;
  const url = sources[type];
  const asset = await new GLTFLoader().loadAsync(url.href).catch((error) => {
    console.warn("Keeping original swimmers", type, error);
    return null;
  });
  const body = asset?.scene.children[0];
  if (!(body instanceof THREE.Mesh)) return;
  if (type === "sealion") return installSeaLions(root, body);

  // 表演轨迹以 -Z 为前方。海豚原模型朝 +X，白鲸朝 -X。
  const whale = type === "beluga";
  const geometry = body.geometry as THREE.BufferGeometry;
  geometry.rotateY(whale ? -Math.PI / 2 : Math.PI / 2);
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const center = box.getCenter(new THREE.Vector3());
  const scale = (whale ? 3.35 : 3.44) / (box.max.z - box.min.z);
  geometry.translate(-center.x, -(whale ? 0.16 : 0.32), -center.z);
  geometry.scale(scale, scale, scale);
  const rostrum = new THREE.Vector3(0, 0, Infinity);
  const positions = geometry.attributes.position;
  if (!whale)
    for (let i = 0; i < positions.count; i++) {
      if (positions.getZ(i) < rostrum.z) rostrum.fromBufferAttribute(positions, i);
    }
  body.material.roughness = whale ? 0.42 : 0.36;
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    const statue = node.name === "ENV__beluga_sculpture";
    if (!statue && !node.name.startsWith("ACTOR__" + type + "_")) return;
    // 雕像不参与摆尾，避免与水池演员共享变形数据。
    node.geometry = statue ? geometry.clone().scale(2.95, 2.95, 2.95) : geometry;
    node.material = body.material;
    node.userData.animalModel = type;
    if (!whale) node.userData.rostrum = rostrum;
  });
}
