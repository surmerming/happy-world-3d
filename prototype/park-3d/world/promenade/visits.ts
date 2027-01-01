import * as T from "three";
import {
  Model,
  teal,
  gold,
  mint,
  ivory,
  rose,
  cos,
  sin,
  PI,
  seeded,
} from "../realm/kit";

// A family stays together from reservation until both visitors leave.
export function visits(root: T.Group, count: number) {
  const shop = new Model(),
    spinner = new Model(),
    random = seeded(7231);
  shop.box(teal, -9, 1, 51, 3, 1.7, 2.3);
  for (let i = 0; i < 9; i++)
    shop.box(i % 2 ? rose : ivory, -10.6 + i * 0.4, 3.2, 51, 0.41, 0.43, 3);
  for (const x of [-10.35, -7.65]) shop.drum(gold, x, 2.4, 50, 0.07, 0.07, 1.5);
  shop.drum(gold, -9, 3.94, 51, 0.52, 0.03, 1.14, 8);
  shop.oval(rose, -9, 4.59, 51, 0.57, 0.55, 0.57, 1);
  shop.oval(ivory, -9, 5, 51, 0.39, 0.41, 0.39, 1);
  shop.finish(root, "Gelato");
  spinner.drum(teal, 0, 0.16, 0, 2.64, 2.7, 0.29, 32);
  spinner.drum(gold, 0, 2, 0, 0.13, 0.18, 4);
  spinner.drum(rose, 0, 4, 0, 0.15, 2.8, 1.16, 16);
  spinner.oval(gold, 0, 4.72, 0, 0.27);
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6;
    spinner.oval(
      i % 2 ? gold : ivory,
      2.59 * cos(a),
      3.43,
      2.59 * sin(a),
      0.35,
    );
    if (i % 3 === 0)
      spinner.drum(
        i ? mint : rose,
        1.87 * cos(a),
        0.49,
        1.87 * sin(a),
        0.54,
        0.44,
        0.49,
        12,
      );
  }
  const ride = spinner.finish(root, "Avenue cups");
  ride.position.set(8, 0, 78);
  const queues = [[] as number[], [] as number[]];
  const stats = {
    sales: 0,
    rides: 0,
    coins: 0,
    waiting: [0, 0],
    onboard: 0,
    photos: 0,
    departures: 0,
  };
  root.parent!.userData.visits = stats;
  const families = Array.from({ length: count / 2 }, (_, i) => ({
    x: i % 2 ? 4 : -4,
    z: 31 + i * 4,
    yaw: 0,
    walk: 0,
    wallet: 18,
    activity: -1,
    timer: i * 0.59,
    cone: 0,
    stopped: false,
  }));
  const treats = new T.InstancedMesh(
    new T.SphereGeometry(0.16, 7, 5),
    new T.MeshStandardMaterial({ color: rose }),
    count,
  );
  treats.name = "Gelato scoops";
  treats.frustumCulled = false;
  root.add(treats);
  const matrix = new T.Matrix4();
  return (dt: number, status: T.Object3D["userData"]) => {
    const show = status.parade || status.lightMode === "night";
    treats.count = 0;
    stats.onboard = 0;
    families.forEach((f, i) => {
      f.cone -= dt;
      const night = status.lightMode === "night";
      if (f.activity < 0 && (f.timer -= dt) <= 0) {
        const prefer = random() < (status.rain ? 0.8 : 0.42) ? 0 : 1;
        const choice =
          queues[prefer].length > queues[1 - prefer].length + 1
            ? 1 - prefer
            : prefer;
        if (
          !show &&
          f.wallet >= 2 + choice * 2 &&
          queues[choice].length < 4 &&
          random() < 0.82
        ) {
          f.activity = choice;
          queues[choice].push(i);
          f.timer = choice ? 14 : 3;
        } else {
          f.activity = 2;
          f.timer = 5 + random() * 6;
        }
      }
      if (f.wallet < 2) f.activity = 3;
      const k = f.activity,
        q = queues[k],
        index = q?.indexOf(i);
      let x = (i % 2 ? 1 : -1) * (3 + (i % 3)),
        z = 31 + ((i * 17 + Math.floor(f.walk / 66) * 31) % 67);
      if (k === 0) {
        x = -8;
        z = 53.4 + index * 2.1;
      }
      if (k === 1) {
        x = 6;
        z = 81.6 + index * 2.1;
      }
      if (k === 2 || (show && k < 0)) {
        x = night || !status.parade ? ((i % 8) - 3.5) * 2.2 : i % 2 ? 5 : -5;
        z = night || !status.parade ? 25 + Math.floor(i / 8) * 2 : 33 + i * 4;
      }
      if (k === 3) {
        x = i % 2 ? 3 : -3;
        z = 106;
      }
      const d = Math.hypot(x - f.x, z - f.z),
        step = Math.min(d, dt * (1.9 + (i % 3) * 0.21));
      f.stopped = d <= 0.01;
      if (d > 0.01) {
        f.yaw = Math.atan2(x - f.x, z - f.z);
        f.x += ((x - f.x) * step) / d;
        f.z += ((z - f.z) * step) / d;
        f.walk += step;
      } else if (k === 3) {
        stats.departures++;
        f.wallet = 18;
        f.activity = -1;
        f.timer = 6;
      } else if (k >= 0 && (index === 0 || k === 2)) {
        f.yaw = PI;
        if ((f.timer -= dt) <= 0) {
          if (k < 2) {
            q.shift();
            const cost = 2 + k * 2;
            stats.coins += cost;
            f.wallet -= cost;
            if (k === 0) {
              stats.sales++;
              f.cone = 18;
            } else stats.rides++;
          } else stats.photos++;
          f.activity = -1;
          f.timer = 4 + random() * 6;
        }
      }
    });
    stats.waiting = queues.map((q) => q.length * 2);
    const lead = families[queues[1][0]];
    const u = lead ? T.MathUtils.clamp((14 - lead.timer) / 14, 0, 1) : 0;
    ride.rotation.y = 4 * PI * smoothRide(u);
    function smoothRide(t: number) {
      return t * t * (3 - 2 * t);
    }
    const frames = families.flatMap((f, i) =>
      [0, 1].map((child) => {
        const riding = i === queues[1][0] && u > 0;
        const a = child * PI - ride.rotation.y;
        const board = riding ? Math.min(1, u * 14, (1 - u) * 14) : 0;
        if (riding) stats.onboard++;
        const x = T.MathUtils.lerp(f.x + child - 0.5, 8 + 1.87 * cos(a), board),
          z = T.MathUtils.lerp(f.z, 78 + 1.87 * sin(a), board);
        if (f.cone > 0 && !riding)
          treats.setMatrixAt(
            treats.count++,
            matrix.makeTranslation(x + 0.35, child ? 1.52 : 1.98, z + 0.2),
          );
        return {
          x,
          z,
          yaw: riding ? -a : f.yaw,
          phase: f.walk * 3.6,
          floor: 0.19 + 0.55 * board,
          waiting: riding || f.stopped ? 1 : 0,
        };
      }),
    );
    treats.instanceMatrix.needsUpdate = true;
    return frames;
  };
}
