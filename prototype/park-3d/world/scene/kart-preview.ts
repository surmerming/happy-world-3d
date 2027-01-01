import * as THREE from "three";
import { buildCircuit } from "../../interiors/kart/circuit";
import { createKart, kartColors } from "../../interiors/kart/models";

// Replace both generations of the baked driving school before POI picking is registered.
export function installKartPreview(root: THREE.Group, garden: boolean) {
  const id = "kids_driving_school";
  const anchor = root.getObjectByName("anchor_" + id);
  const old = root.getObjectByName("POI__" + id);
  if (!anchor || !old) return;
  old.removeFromParent();
  for (const child of [...root.children]) {
    if (child.name.startsWith("MINI__")) child.removeFromParent();
  }
  const venue = new THREE.Group();
  venue.name = old.name;
  venue.position.copy(
    root.worldToLocal(anchor.getWorldPosition(new THREE.Vector3())),
  );
  venue.position.y = garden ? 0.43 : 0.31;
  venue.scale.setScalar(garden ? 0.59 : 0.43);
  root.add(venue);
  const path = buildCircuit(venue, true);
  const cars = kartColors.map((color) => {
    const { car } = createKart(color);
    venue.add(car);
    return car;
  });
  function animate(time: number) {
    cars.forEach((car, i) => {
      path.sample(
        (time * 10.5) / path.length + i / cars.length,
        car.position,
        car.quaternion,
      );
      car.translateY(0.005);
    });
  }
  animate(0);
  venue.updateMatrixWorld(true);
  return animate;
}
