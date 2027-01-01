import * as T from "three";
import { buildShops } from "../prototype/park-3d/interiors/walk/shop-scene";
import { shops } from "../prototype/park-3d/interiors/walk/shops";

// Mount the gate walk's storefronts in the live park, retaining the moving crowd.
export function mountAvenue(park) {
  const market = park.getObjectByName("ENV__market");
  if (!market) throw Error("Missing avenue buildings");
  const street = new T.Group();
  street.position.set(0, 0.22, 132);
  const backdrop = new T.Group();
  backdrop.name = "GardenBackdrop";
  street.add(backdrop);
  park.add(street);
  backdrop.attach(market);
  const update = buildShops(street);
  if (
    !update ||
    !shops.every(({ name }) => street.getObjectByName("Shop__" + name))
  )
    throw Error("Incomplete avenue shops");
  const local = new T.PerspectiveCamera();
  return (camera) => {
    local.position.copy(camera.position).sub(street.position);
    update(local);
  };
}
