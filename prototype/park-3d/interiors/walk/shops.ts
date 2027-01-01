import { tr } from "../../locale";
import * as T from "three";

// Shop coordinates are relative to the gate. Offset entrances to miss lamps and trees.
const fronts = [-36, -46, -65, -76, -86, -104];
const rows = [
  [
    [tr("小熊玩具屋", "Teddy Toys"), "bear"],
    [tr("草莓糖果屋", "Strawberry Candy"), "candy"],
    [tr("森林绘本馆", "Forest Books"), "book"],
    [tr("向日葵花店", "Sunflowers"), "flower"],
    [tr("企鹅邮局", "Penguin Post"), "post"],
    [tr("蜜桃冰淇淋", "Peach Gelato"), "ice"],
  ],
  [
    [tr("蓝莓蛋糕房", "Blueberry Cakes"), "cake"],
    [tr("鲸尾纪念品", "Whale Gifts"), "gift"],
    [tr("彩虹气球屋", "Rainbow Balloons"), "balloon"],
    [tr("兔兔面包房", "Bunny Bakery"), "bread"],
    [tr("柠檬咖啡馆", "Lemon Café"), "coffee"],
    [tr("星空书店", "Star Books"), "book"],
  ],
] as const;
export const shops = rows.flatMap((row, i) =>
  row.map(([name, kind], j) => ({
    name,
    stamp: i * 6 + j,
    kind,
    side: i ? 1 : -1,
    center: -36 - 13 * j,
    door: fronts[j],
    color: [0x167975, 0xc15947, 0x375b8b, 0x478253, 0x994661, 0xb46626][
      (j + i * 2) % 6
    ],
  })),
);
export type Shop = (typeof shops)[number];
export const front = 14;

export function closestShop(x: number, z: number) {
  const index = T.MathUtils.clamp(Math.round((-36 - z) / 13), 0, 5);
  return shops[index + (x > 0 ? 6 : 0)];
}

// A narrow passage through the shopfront joins two larger walkable areas.
// Resolve the room from the previous position so strafing cannot cross a wall.
export function constrainShop(
  pos: T.Vector3,
  oldX: number,
  oldZ: number,
  streetWidth: number,
) {
  const depth = Math.abs(oldX);
  const shop = closestShop(
    depth > streetWidth ? oldX : pos.x,
    depth > streetWidth ? oldZ : pos.z,
  );
  const x = pos.x * shop.side;
  const aligned = Math.abs(pos.z - shop.door) <= 1.1;
  if (depth <= streetWidth && !aligned) {
    pos.x = T.MathUtils.clamp(pos.x, -streetWidth, streetWidth);
  } else if (x >= front + 1.6 || (depth >= front + 1.6 && !aligned)) {
    pos.x = shop.side * T.MathUtils.clamp(x, front + 1.6, 20.6);
    pos.z = T.MathUtils.clamp(pos.z, shop.center - 4.9, shop.center + 4.9);
  } else if (x > streetWidth) {
    pos.z = T.MathUtils.clamp(pos.z, shop.door - 1.1, shop.door + 1.1);
  }
}
