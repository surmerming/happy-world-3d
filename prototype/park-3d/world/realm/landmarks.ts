import * as T from "three";
import { regions } from "./districts";
import { tr } from "../../locale";

// Separate hit volumes keep large merged scenery batches out of pointer raycasts.
const volumes: [string, number, number, number, number][] = [
  ["jungle_coaster", 118, 21, -67, 16],
  ["jungle_coaster", 126, 42, -67, 9],
  ["treehouse", 172, 39, -3, 13],
  ["cheer_playland", 124, 8, 13, 8],
  ["cheer_playland", 124, 17, 13, 4],
  ["aquarium", -148, 18, -37, 6],
  ["ridge_garden", 45, 72, -152, 10],
  ["ridge_garden", 75, 81, -154, 13],
  ["ridge_garden", 99, 72, -155, 7],
  ["gate", 23, 9, 129, 4],
  ["gate", -23, 9, 129, 4],
  ["kitty", -112, 4, 75, 4],
  ["kitty", -122, 4, 82, 4],
  ["kitty", -105, 4, 92, 4],
  ["polar_world", -133, 13, -108, 9],
  ["polar_world", -107, 15, -131, 11],
  ["tide_eye", -5, 58, -86, 20],
  ["polar_world", -34, 28, -91, 24],
];
const objects = volumes.map(([id, x, y, z, r]) => ({
  id,
  sphere: new T.Sphere(new T.Vector3(x, y, z), r),
}));
const hit = new T.Vector3(),
  sight = new T.Ray();
export function landmark(ray: T.Ray, limit: number, exclude?: string) {
  let result: string | null = null;
  for (const { id, sphere } of objects) {
    if (exclude === id || !ray.intersectSphere(sphere, hit)) continue;
    const d = ray.origin.distanceTo(hit);
    if (d < limit) {
      result = id;
      limit = d;
    }
  }
  return result;
}
export function obscured(eye: T.Vector3, point: T.Vector3, id: string) {
  sight.origin.copy(eye);
  sight.direction.subVectors(point, eye).normalize();
  return !!landmark(sight, eye.distanceTo(point) - 1.5, id);
}
const groups = [
  "gate center_lake ocean_wonder tide_eye",
  "lighthouse aquarium underwater_restaurant wetlands dolphin_theater sea_lion_theater river_rafting",
  "polar_world beluga_theater",
  "cable_east cable_west ridge_view ridge_bridge ridge_garden zipline alpine_slide",
  "jungle_coaster drop_tower fossil_dig",
  "treehouse forest petting_zoo savanna",
  "cheer_playland kids_driving_school splash_pad cinema_5d carousel polar_teacups balloon family_service",
  "kitty flower_wheel",
];
export const districtIndex = new Map(
  groups.flatMap((members, i) =>
    members.split(" ").map((id) => [id, i] as const),
  ),
);
export const regionById = new Map(
  groups.flatMap((members, i) => {
    const [, zh, en] = regions[i];
    return members.split(" ").map((id) => [id, tr(zh, en)] as const);
  }),
);
