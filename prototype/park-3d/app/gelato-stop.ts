import * as T from "three";
import { tr } from "../locale";
import { Model, gold, mint, rose } from "../world/realm/kit";

export function gelatoStop(arm: T.Object3D) {
  const cone = new Model();
  cone.drum(0xda833b, 0, 0, 0, 0.185, 0.036, 0.49, 10);
  cone.drum(gold, 0, 0.19, 0, 0.192, 0.177, 0.082, 10);
  const treat = cone.finish(arm, "Explorer cone");
  treat.visible = false;
  const grip = new T.Quaternion().setFromEuler(new T.Euler(1.1, 0, 0.52));
  treat.quaternion.copy(grip).invert();
  treat.position
    .set(0, -0.43, 0)
    .add(new T.Vector3(0, 0.09, 0).applyQuaternion(treat.quaternion));
  const scoop = new T.Mesh(
    new T.IcosahedronGeometry(0.23, 1),
    new T.MeshStandardMaterial(),
  );
  scoop.position.y = 0.32;
  treat.add(scoop);
  const menu = document.createElement("section");
  menu.className = "gelato-menu";
  menu.setAttribute("aria-label", tr("冰淇淋口味", "Ice cream flavours"));
  menu.hidden = true;
  const choices = [
    [tr("草莓", "Berry"), rose],
    [tr("芒果", "Mango"), 0xffb42d],
    [tr("薄荷", "Mint"), mint],
  ] as const;
  let selected = -1;
  function select(i: number) {
    selected = i;
    treat.visible = i >= 0;
    if (treat.visible) {
      arm.quaternion.copy(grip);
      scoop.material.color.setHex(choices[i][1]);
    } else arm.rotation.set(0, 0, 0);
    Array.from(menu.children).forEach((button, j) =>
      button.setAttribute("aria-pressed", String(j === i)),
    );
  }
  choices.forEach(([name, color], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = name;
    b.style.setProperty("--scoop", "#" + color.toString(16).padStart(6, "0"));
    b.onclick = () => select(selected === i ? -1 : i);
    menu.append(b);
  });
  return {
    menu,
    update(point: T.Vector3) {
      if (treat.visible) arm.quaternion.copy(grip);
      const inReach =
        Math.abs(point.x + 139) < 3 && point.z >= -10.5 && point.z <= -6;
      if (menu.hidden === inReach) menu.hidden = !inReach;
    },
    reset() {
      menu.hidden = true;
      select(-1);
    },
  };
}

// Clip the boom in plan view before the camera enters the counter, side
// walls or parasol. The fixed boxes also cover the original baked awning.
const obstacles = [
  new T.Box3(
    new T.Vector3(-143.96, -1, -18.5),
    new T.Vector3(-134.04, 5, -10.51),
  ),
  new T.Box3(
    new T.Vector3(-136.05, -1, -9.42),
    new T.Vector3(-132.15, 5, -5.5),
  ),
];
const boom = new T.Ray(),
  hit = new T.Vector3();
export function gelatoCamera(
  camera: T.PerspectiveCamera,
  player: T.Vector3,
  forward: T.Vector3,
  ground: number,
) {
  if (player.x < -151 || player.x > -125 || player.z < -26 || player.z > 2)
    return false;
  const windowView =
    (1 - T.MathUtils.smoothstep(camera.aspect, 0.46, 0.9)) *
    (1 - T.MathUtils.smoothstep(Math.abs(player.x + 139), 1, 3)) *
    (1 - T.MathUtils.smoothstep(Math.abs(player.z + 8), 2.5, 4)) *
    T.MathUtils.smoothstep(-forward.z, 0.85, 1);
  let distance = 4.7 + 2.4 * windowView;
  boom.origin.copy(player);
  boom.direction.copy(forward).negate();
  for (const box of obstacles) {
    if (boom.intersectBox(box, hit))
      distance = Math.min(distance, player.distanceTo(hit));
  }
  const room = T.MathUtils.smoothstep(distance, 0, 4.7);
  camera.position.copy(boom.at(distance, hit));
  camera.position.y = 3.6 + ground;
  camera.lookAt(
    hit
      .copy(player)
      .addScaledVector(forward, 5 * room)
      .setY(1.25),
  );
  return true;
}
