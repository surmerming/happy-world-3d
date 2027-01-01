import { treasureShip } from "./treasure-ship";
import * as T from "three";
import {
  Model,
  cos,
  sin,
  v,
  PI,
  gold,
  ivory,
  mint,
  rose,
  teal,
  ink,
  seeded,
} from "./kit";
import { tr } from "../../locale";
import { whale } from "./districts";

export const stops = [
  tr("海底玻璃隧道", "Glass tunnel"),
  tr("水晶冰洞", "Crystal cavern"),
  tr("星空天文馆", "Planetarium"),
  tr("海盗港湾", "Pirate harbour"),
  tr("恐龙失落山谷", "Dinosaur valley"),
];
export function voyage(scene: T.Scene, camera: T.PerspectiveCamera) {
  const hub = new T.Group();
  hub.name = "Hidden railway";
  hub.position.y = -102;
  scene.add(hub);
  let room = new T.Group();
  const rooms = new Map<
    number,
    { room: T.Group; animate: Array<(t: number) => void> }
  >();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const from = new T.Vector3(),
    rotation = new T.Quaternion();
  let passage: T.Group | undefined,
    travel = 0;
  function dispose(group: T.Group) {
    group.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    group.removeFromParent();
  }
  function connect(start: number, end: number) {
    const tunnel = new T.Group();
    const length = Math.abs(end - start) - 66;
    const walls = new T.Mesh(
      new T.CylinderGeometry(5, 5, length, 32, 1, true).rotateZ(PI / 2),
      new T.MeshBasicMaterial({ color: 0x173759, side: T.BackSide }),
    );
    tunnel.add(walls);
    const bands = new Model();
    bands.box(0x294970, 0, -3.2, 0, length, 0.27, 7.6);
    for (let x = -length / 2; x <= length / 2; x += 5) {
      bands.add(
        new T.TorusGeometry(4.9, 0.09, 5, 32).rotateY(PI / 2),
        x % 2 ? mint : gold,
        x,
        0,
        0,
      );
      for (const s of [-1, 1]) bands.oval(ivory, x, -2, s * 4, 0.19);
    }
    for (const s of [-1, 1]) bands.box(gold, 0, -3, s * 2, length, 0.1, 0.13);
    bands.finish(tunnel, "Way lights", true);
    tunnel.position.set((start + end) * 0.5, 24, 14);
    hub.add(tunnel);
    return tunnel;
  }
  let index = 0,
    time = 0,
    yaw = 0,
    active = false,
    trigger = -100;
  const random = seeded(127);
  let animated: Array<(t: number) => void> = [];
  function clear() {
    if (passage) dispose(passage);
    passage = undefined;
    travel = 0;
    for (const entry of rooms.values()) dispose(entry.room);
    rooms.clear();
    active = false;
  }
  function enter(i: number) {
    if (passage) dispose(passage);
    passage = undefined;
    const x = (i - 2) * 124;
    if (active && i !== index && !reduced.matches) {
      from.copy(camera.position);
      rotation.copy(camera.quaternion);
      passage = connect(room.position.x, x);
      travel = 1;
    }
    index = i;
    active = true;
    time = yaw = 0;
    trigger = -100;
    const visited = rooms.get(i);
    if (visited) {
      room = visited.room;
      animated = visited.animate;
      return;
    }
    room = new T.Group();
    room.position.x = x;
    room.name = "Vault " + i;
    hub.add(room);
    animated = [];
    rooms.set(i, { room, animate: animated });
    const a = new Model(),
      l = new Model();
    const shell = new T.Mesh(
      new T.SphereGeometry(56, 36, 16),
      new T.MeshBasicMaterial({
        color: [0x085487, 0x204066, 0x111934, 0x93ddf9, 0xc4e6d1][i],
        side: T.BackSide,
      }),
    );
    // Apertures align with the two ends of the connecting gallery.
    shell.material.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 chamber;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nchamber=position;",
        );
      s.fragmentShader =
        "varying vec3 chamber;\n" +
        s.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          "#include <clipping_planes_fragment>\nif(distance(chamber.yz,vec2(24.,14.))<5.0)discard;",
        );
    };
    room.add(shell);
    a.drum(
      [0x076786, 0x91c9e2, ink, 0x218db2, 0x90b057][i],
      0,
      -1,
      0,
      52,
      52,
      2,
      64,
    );
    // Ground contact, shore planting and a ring of distant islets.
    if (i === 3 || i === 4) {
      for (let j = 0; j < 32; j++) {
        const x = 36 * cos(j * 2.4),
          z = 36 * sin(j * 2.4),
          r = 5 + random() * 7;
        a.oval(i === 3 ? 0x65afb5 : 0x739c70, x, 0, z, r, r * 1.36, r, 1);
        for (let k = 0; k < 3; k++)
          a.oval(ivory, x + k * 3, 16 + r * 0.35, z, 5, 2.4, 4, 1);
      }
    }
    if (i === 4) {
      a.oval(0x689349, 0, -0.1, 0, 8, 0.22, 3, 2);
      for (let j = 0; j < 200; j++) {
        const x = (random() - 0.5) * 39,
          z = (random() - 0.5) * 39;
        if (Math.abs(x) < 8 && Math.abs(z) < 4) continue;
        a.oval(j % 3 ? 0x558643 : 0x91bb4a, x, 0.1, z, 0.36, 0.33, 0.36, 1);
        if (j % 2) a.oval(j % 5 ? ivory : gold, x, 0.51, z, 0.16);
        if (j % 6 === 0)
          for (const h of [-1, 1])
            a.line(
              0x2d7053,
              0.13,
              [x, 0.1, z],
              [x + h * 0.62, 1, z],
              [x + h * 1.34, 1.26, z + 0.14],
            );
        if (j % 10 === 0) a.oval(0xa58a61, x, 0.22, z, 1.42, 0.82, 1, 1);
      }
    }
    if (i < 2) {
      for (let k = -33; k < 34; k++) {
        a.box(i ? 0xb2d4de : 0x96775c, 0, 0.51, k, 3.3, 0.06, 0.3);
        for (const side of [-1, 1]) {
          const x = side * (4 + random() * 9),
            h = random() * 1.8;
          a.oval(i ? 0xb8effc : 0x226772, x, h * 0.36, k, 1.58, h, 1, 1);
          if (!i)
            for (let n = 0; n < 3; n++)
              a.line(
                n ? mint : 0x3eb487,
                0.09,
                [x, 0, k],
                [x + 0.3 * n, 1 + h, k - 0.2],
                [x + 0.4 * n, 1 + h * 2, k + 0.2],
              );
          if (k % 4 === 0)
            l.oval(i ? 0x99ffff : gold, 2.6 * side, 0.67, k, 0.16);
        }
      }
      a.box(i ? 0xc2edff : 0x59677c, 0, 0.24, 0, 6, 0.5, 70);
      for (const s of [-1, 1]) {
        l.box(i ? mint : gold, 2.61 * s, 0.52, 0, 0.14, 0.04, 70);
        a.box(0x4b5b64, s, 0.53, 0, 0.14, 0.17, 70);
      }
      for (let j = -8; j <= 8; j++) {
        const z = j * 4;
        if (!i)
          l.add(new T.TorusGeometry(4.3, 0.09, 6, 28, PI), 0x9dffff, 0, 0.5, z);
        for (const s of [-1, 1]) {
          const x = s * (6 + random() * 3);
          for (let k = 0; k < 4; k++) {
            const h = 1 + random() * (i ? 13 : 3),
              color = i
                ? [0x65cdff, 0x577ed8, 0xb1eafa][k % 3]
                : [rose, mint, gold][k % 3];
            a.add(
              new T.CylinderGeometry(
                i ? 1 : 0.09,
                i ? 1.46 : 0.21,
                h,
                5,
              ).rotateZ(0.17 * s),
              color,
              x + s * k,
              h / 2,
              z + k,
            );
            if (i) {
              l.drum(
                0xbafcff,
                x + s * k - 0.085 * s * h,
                h + 1,
                z + k,
                0,
                1,
                2,
                5,
              );
              a.oval(0x559bcc, x, 11, z, 7, 4, 5, 1);
            } else
              a.oval(
                color,
                x + s * k - 0.085 * s * h,
                h,
                z + k,
                0.43,
                0.52,
                0.32,
                1,
              );
          }
        }
      }
      if (!i) {
        const glass = new T.Mesh(
          new T.CylinderGeometry(4.3, 4.3, 69, 32, 1, true, PI / 2, PI),
          new T.MeshStandardMaterial({
            color: 0xacf6ff,
            side: T.DoubleSide,
            transparent: true,
            opacity: 0.12,
            depthWrite: false,
          }),
        );
        glass.rotation.x = PI / 2;
        room.add(glass);
        const pod = new Model();
        whale(pod, 0x5fb9cd);
        const animal = pod.finish(room, "Tunnel whale");
        animal.scale.setScalar(0.48);
        animated.push((t) => {
          animal.position.set(
            15 * sin(t * 0.3) * (t - trigger < 4 ? 0.28 : 1),
            7.6 + sin(t),
            -9,
          );
          animal.rotation.y = cos(t * 0.3) < 0 ? PI : 0;
        });
        for (let j = 0; j < 180; j++) {
          const x = random() * 46 - 23,
            y = 5 + random() * 14,
            z = 16 - random() * 40;
          l.oval(j % 3 ? gold : mint, x, y, z, 0.49, 0.18, 0.18, 1);
          l.drum(ivory, x - 0.46, y, z, 0.18, 0.05, 0.33, 4);
        }
      } else {
        a.box(0x844931, 0, 1.3, -19, 3, 1.5, 1.8);
        for (const x of [-1.2, 0, 1.2])
          l.box(gold, x, 1.32, -19, 0.21, 1.68, 1.93);
        const jewel = new Model();
        jewel.oval(mint, 0, 0, 0, 0.8, 1.2, 0.8);
        const gem = jewel.finish(room, "Cave jewel", true);
        animated.push((t) => {
          gem.position.set(
            0,
            3 + 0.33 * sin(t) + 2 * Math.max(0, 1 - (t - trigger) / 3),
            -19,
          );
          gem.rotation.y = t;
        });
        for (let k = 0; k < 140; k++)
          l.oval(
            ivory,
            random() * 13 - 6.5,
            random() * 8,
            random() * 53 - 25,
            0.042,
          );
      }
    } else if (i === 2) {
      for (let k = 0; k < 900; k++) {
        const p = v(random() - 0.5, random(), random() - 0.5)
          .normalize()
          .multiplyScalar(46);
        l.oval(k % 3 ? ivory : mint, p.x, p.y, p.z, 0.04 + random() * 0.11);
      }
      l.oval(0xffad3b, 0, 5, 0, 2.4, 2.4, 2.4, 2);
      for (let k = 0; k < 8; k++) {
        const r = 4 + 2 * k,
          b = new Model(),
          size = [0.32, 0.53, 0.59, 0.39, 1.41, 1.12, 0.82, 0.76][k];
        l.ring(0x436688, 0, 5, 0, r, 0.028);
        b.oval(
          [
            0xad8991, 0xffc277, 0x4999ef, 0xce5846, 0xe29b6d, 0xfec675,
            0x61dcd9, 0x505ad9,
          ][k],
          0,
          0,
          0,
          size,
          size,
          size,
          2,
        );
        if (k === 5) b.ring(gold, 0, 0, 0, 1.7, 0.18);
        const planet = b.finish(room, "Orbit " + k);
        animated.push((t) =>
          planet.position.set(
            r * cos(k * 2.4 + t / r),
            5,
            r * sin(k * 2.4 + t / r),
          ),
        );
      }
    } else if (i === 3) {
      const ship = treasureShip();
      const water = new Model();
      for (let k = 0; k < 36; k++)
        water.oval(
          0xdfffff,
          random() * 2 - 1,
          random() * 3,
          random() * 2 - 1,
          0.19,
        );
      const spray = water.finish(room, "Water cannon", true);
      animated.push((t) => {
        const f = (t - trigger) / 1.35;
        spray.visible = f < 1;
        spray.position.set(0, 3 + 12 * f * (1 - f), 18 - 16 * f);
        spray.scale.setScalar(0.32 + f * f);
      });
      const boat = ship.finish(room, "Treasure ship");
      animated.push((t) => {
        boat.position.y = sin(t * 1.3) * 0.35;
        boat.rotation.z = 0.042 * sin(t);
      });
      for (let k = 0; k < 42; k++)
        l.oval(
          ivory,
          random() * 43 - 21,
          0.1,
          random() * 41 - 21,
          1,
          0.04,
          0.1,
        );
    } else {
      for (let k = 0; k < 24; k++) {
        const x = 24 * cos(k * 0.27),
          z = 24 * sin(k * 0.27);
        a.oval(0x948265, x, 3, z, 6, 4 + random() * 9, 6, 1);
        a.drum(0x317958, x, 11, z, 0.1, 4, 11, 6);
      }
      const dino = new Model();
      dino.oval(0x4aa783, 0, 4, 0, 4.5, 2.5, 2.5, 2);
      dino.line(0x4aa783, 1.05, [2, 4, 0], [4, 7, 0], [5, 10, 0], [7, 11, 0]);
      dino.oval(0x7bc575, 7, 11, 0, 1.9, 1.16, 1.17, 2);
      for (const s of [-1, 1]) {
        dino.oval(ink, 7.6, 11.46, s, 0.18);
        for (const x of [-2, 2])
          dino.drum(0x389a7a, x, 1.65, s, 1, 0.76, 3.3, 10);
      }
      dino.line(
        0x409f76,
        0.54,
        [-2, 4, 0],
        [-6, 3, 0],
        [-9, 3.2, 1.2],
        [-11, 4, 1.4],
      );
      for (let j = 0; j < 10; j++)
        dino.oval(
          0x9ac975,
          random() * 5 - 2,
          4 + random(),
          2.18,
          0.34,
          0.32,
          0.13,
          1,
        );
      for (let j = -2; j <= 2; j++)
        dino.drum(0xea9547, j, 6.31 - 0.06 * j * j, 0, 0, 0.56, 1.36, 5);
      const animal = dino.finish(room, "Fern valley");
      animated.push((t) => {
        animal.position.y = 0.04 * sin(t * 2);
        animal.rotation.y = 0.04 * cos(t * 0.5);
        animal.rotation.z =
          0.05 * sin(4 * t) * Math.max(0, 1 - (t - trigger) / 4);
      });
      l.oval(ivory, 0, 31, 7, 3);
    }
    a.finish(room, "Landscape");
    l.finish(room, "Luminescence", true);
  }
  return {
    enter,
    clear,
    trigger() {
      trigger = time;
    },
    get travelling() {
      return !!passage;
    },
    get active() {
      return active;
    },
    turn(d: number) {
      yaw += d;
    },
    update(dt: number) {
      time += dt * (index === 2 && time - trigger < 4 ? 6 : 1);
      animated.forEach((f) => f(time));
      const radius =
        (index === 2 ? 26 : 22) *
        Math.max(1, Math.min(1.85, 0.86 / camera.aspect));
      if (index < 2) {
        camera.position.set(0, 2.5, 14 * cos(time * 0.17));
      } else {
        const angle = yaw + 0.21 * sin(time * 0.38);
        camera.position.set(
          radius * sin(angle),
          index === 2 ? 16 : 7,
          radius * cos(angle),
        );
      }
      camera.position.add(room.position).add(hub.position);
      if (index < 2)
        camera.lookAt(
          camera.position.x + 12 * sin(yaw),
          camera.position.y + 1,
          camera.position.z - 12 * cos(yaw),
        );
      else
        camera.lookAt(
          v(0, index === 2 ? 5 : 6, 0)
            .add(room.position)
            .add(hub.position),
        );
      if (!passage) return;
      travel = Math.max(0, travel - dt / 3);
      const f = 1 - travel;
      const start = 2 * passage.position.x - room.position.x,
        end = room.position.x;
      const sign = Math.sign(end - start);
      const dest = camera.position.clone(),
        destQ = camera.quaternion.clone();
      const heading = new T.Quaternion().setFromAxisAngle(
        v(0, 1, 0),
        (-sign * PI) / 2,
      );
      const a = v(start + sign * 36, -78, 14),
        b = v(end - sign * 36, -78, 14);
      if (f < 0.3) {
        const u = T.MathUtils.smoothstep(f, 0, 0.3);
        camera.position.lerpVectors(from, a, u);
        camera.quaternion.slerpQuaternions(rotation, heading, u);
      } else if (f < 0.7) {
        camera.position.lerpVectors(a, b, (f - 0.3) / 0.4);
        camera.quaternion.copy(heading);
      } else {
        const u = T.MathUtils.smoothstep(f, 0.7, 1);
        camera.position.lerpVectors(b, dest, u);
        camera.quaternion.slerpQuaternions(heading, destQ, u);
      }
      rooms.forEach(
        ({ room: r }) => (r.visible = r.position.x === start || r === room),
      );
      if (!travel) {
        dispose(passage);
        passage = undefined;
        rooms.forEach(({ room: r }) => (r.visible = true));
      }
    },
  };
}
