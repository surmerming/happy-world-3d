import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Pose =
  "coaster" | "coasterCheer" | "saddle" | "cup" | "lap" | "swing" | "cheer" | "raft";
type Point = [number, number, number];
const outfits = [
  ["#ffbe22", "#352034", "#ffbb8a", "#ef395d"],
  ["#13bcae", "#713422", "#ffd0ae", "#ffad20"],
  ["#f34752", "#281929", "#b86542", "#39d2de"],
  ["#8760ed", "#bc5128", "#ffc296", "#ffd632"],
  ["#258bfa", "#21182a", "#df8e59", "#fd6033"],
  ["#ff6488", "#492132", "#ffc09b", "#61ecdb"],
  ["#82ce31", "#47211b", "#ec956b", "#325bd6"],
  ["#ff7728", "#291e38", "#f9aa79", "#feec85"],
];

// Local +Z faces forward. Bake the small sculpted details into one draw per rigid part.
function sculpt(id: number, pose: Pose, material: T.Material) {
  const [shirt, hair, skin, trim] = outfits[id % outfits.length];
  const cream = "#fff9eb",
    denim = "#233663",
    ink = "#201325";
  const parts: T.BufferGeometry[] = [];
  function oval(
    color: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    segments = 12,
  ) {
    const g = new T.SphereGeometry(1, segments, Math.ceil(segments * 0.7));
    g.scale(w, h, d).rotateZ(tilt).translate(x, y, z);
    const c = new T.Color(color);
    const rgb = new T.BufferAttribute(
      new Float32Array(g.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < rgb.count; i++) rgb.setXYZ(i, c.r, c.g, c.b);
    g.setAttribute("color", rgb);
    parts.push(g);
    return g;
  }
  function limb(color: string, a: Point, b: Point, r: number) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b);
    const center = start.clone().lerp(end, 0.5);
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      end.clone().sub(start).normalize(),
    );
    oval(color, 0, 0, 0, r, start.distanceTo(end) / 2 + r * 0.7, r)
      .applyQuaternion(q)
      .translate(...center.toArray());
  }
  function bake() {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    parts.length = 0;
    return mesh;
  }
  const swing = pose === "swing";
  const saddle = pose === "saddle";
  const coaster = pose === "coaster" || pose === "coasterCheer";
  oval(denim, 0, 0.095, 0, 0.208, 0.112, 0.16);
  oval(shirt, 0, 0.315, 0, 0.218, 0.259, 0.164);
  oval(trim, 0, 0.5, 0, 0.198, 0.079, 0.176);
  oval(skin, 0, 0.56, 0, 0.107, 0.112, 0.1);
  oval(cream, 0, 0.35, 0.158, 0.075, 0.075, 0.015);
  oval(trim, 0, 0.35, 0.17, 0.044, 0.044, 0.01);
  if (pose === "raft") {
    oval("#ff7319", 0, 0.32, 0, 0.258, 0.265, 0.19);
    oval(denim, 0, 0.31, 0, 0.265, 0.043, 0.196);
  }
  // Keep the torso out of the rider camera while retaining visible arms and feet.
  const torso = swing ? bake() : undefined;
  for (const s of [-1, 1]) {
    const knee: Point = saddle
      ? [s * 0.36, -0.04, 0.2]
      : [s * 0.132, coaster ? 0.15 : 0.09, 0.354];
    const foot: Point = saddle
      ? [s * 0.405, -0.38, 0.11]
      : [s * 0.14, coaster ? -0.06 : -0.23, coaster ? 0.43 : 0.4];
    limb(denim, [s * 0.105, 0.107, 0], knee, 0.106);
    if (swing) {
      limb(shirt, [s * 0.16, 0.45, 0], [s * 0.35, 0.32, 0.1], 0.087);
      limb(skin, [s * 0.35, 0.32, 0.1], [s * 0.415, 0.55, 0], 0.067);
      oval(skin, s * 0.415, 0.55, 0, 0.087, 0.096, 0.084);
      continue;
    }
    limb(denim, knee, foot, 0.087);
    oval(trim, foot[0], foot[1], foot[2] + 0.045, 0.108, 0.09, 0.16);
    oval(cream, foot[0], foot[1] - 0.05, foot[2] + 0.045, 0.109, 0.044, 0.163);
    const up =
      pose === "cheer" ||
      pose === "coasterCheer" ||
      (pose === "cup" && s === 1 && id % 3 !== 0);
    const elbow: Point = up
      ? [s * 0.357, 0.625, 0.06]
      : [s * 0.273, 0.268, 0.145];
    const hand: Point = up
      ? [s * 0.442, 0.855, 0.13]
      : saddle
        ? [s * 0.078, 0.38, 0.412]
        : [s * 0.196, 0.204, 0.255];
    limb(shirt, [s * 0.157, 0.446, 0], elbow, 0.092);
    limb(skin, elbow, hand, 0.067);
    oval(skin, ...hand, 0.082, 0.093, 0.079);
    oval(
      skin,
      hand[0] - s * 0.065,
      hand[1] + 0.027,
      hand[2] + 0.032,
      0.04,
      0.052,
      0.043,
    );
  }
  const body = bake();
  if (torso) body.add(torso);
  let legs: T.Mesh | undefined;
  if (swing) {
    // Both shins pivot together at the knees.
    for (const side of [-1, 1]) {
      const x = side * 0.132;
      limb(denim, [x, 0, 0], [x, -0.32, 0], 0.087);
      oval(trim, x, -0.32, 0.045, 0.108, 0.09, 0.16);
      oval(cream, x, -0.37, 0.045, 0.109, 0.044, 0.163);
    }
    legs = bake();
    legs.position.set(0, 0.09, 0.354);
    body.add(legs);
  }
  // Head pivots at the collar.
  oval(skin, 0, 0.278, 0, 0.32, 0.33, 0.298, 0, 26);
  oval(hair, 0, 0.368, -0.074, 0.347, 0.331, 0.307, 0, 20);
  for (const s of [-1, 1]) {
    oval(skin, s * 0.305, 0.228, 0, 0.07, 0.09, 0.063);
    oval("#d36a54", s * 0.326, 0.228, 0.05, 0.027, 0.046, 0.012);
    if (id % 4 === 2) {
      // 笑弯的眼睛贴合脸颊曲面。
      for (let k = -2; k < 2; k++) {
        const lid = (j: number): Point => [
          s * (0.125 + j * 0.034),
          0.275 - 0.011 * j * j,
          0.275 - 0.015 * j - 0.003 * j * j,
        ];
        limb(ink, lid(k), lid(k + 1), 0.014);
      }
    } else {
      oval(cream, s * 0.128, 0.245, 0.26, 0.093, 0.112, 0.052, 0, 18);
      oval("#683327", s * 0.119, 0.243, 0.295, 0.065, 0.086, 0.034);
      oval(ink, s * 0.117, 0.252, 0.313, 0.05, 0.069, 0.024);
      oval("#ffffff", s * 0.117 - 0.019, 0.283, 0.336, 0.021, 0.022, 0.009);
    }
    oval(hair, s * 0.14, 0.386, 0.249, 0.079, 0.021, 0.02, -s * 0.18);
    oval("#f08469", 0, 0, 0, 0.049, 0.024, 0.015)
      .rotateY(s * 0.8)
      .translate(s * 0.206, 0.15, 0.197);
    oval(hair, s * 0.282, 0.372, 0.065, 0.057, 0.144, 0.091, s * 0.18);
  }
  oval(skin, 0, 0.172, 0.293, 0.043, 0.034, 0.036);
  oval("#651c32", 0, 0.092, 0.242, 0.089, 0.055, 0.026);
  oval("#ff6779", 0, 0.068, 0.259, 0.052, 0.021, 0.011);
  oval(cream, 0, 0.12, 0.262, 0.074, 0.015, 0.009);
  oval(hair, -0.09, 0.522, 0.185, 0.235, 0.117, 0.128, 0.32, 18);
  oval(hair, 0.18, 0.51, 0.155, 0.148, 0.11, 0.122, -0.55);
  if (id % 3 === 0 && !swing) {
    for (const s of [-1, 1]) {
      oval(trim, s * 0.25, 0.54, -0.09, 0.112, 0.11, 0.12);
      oval(hair, s * 0.323, 0.627, -0.12, 0.154, 0.158, 0.16);
    }
  } else if (id % 3 === 1) {
    oval(trim, 0, 0.548, -0.038, 0.366, 0.225, 0.35, 0, 20);
    oval(shirt, 0, 0.536, 0.24, 0.33, 0.038, 0.245, 0, 20);
    oval(cream, 0, 0.636, 0.277, 0.068, 0.062, 0.02);
    oval(shirt, 0, 0.77, -0.037, 0.043, 0.03, 0.043);
  } else {
    for (let i = -2; i <= 2; i++)
      oval(
        hair,
        i * 0.112,
        0.614 - i * i * 0.02,
        0.042,
        0.111,
        0.154,
        0.153,
        -0.48,
      );
  }
  const head = bake();
  head.position.y = 0.545;
  body.add(head);
  body.name = "Passenger";
  return { body, head, legs, torso };
}

export class Passengers {
  private readonly guests: ReturnType<typeof sculpt>[] = [];
  private readonly material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
  });
  private player?: T.Mesh;

  add(
    parent: T.Object3D,
    pose: Pose,
    at: Point,
    yaw: number,
    scale: number,
    player = false,
  ) {
    const guest = sculpt(this.guests.length, pose, this.material);
    guest.body.position.set(...at);
    guest.body.rotation.y = yaw;
    guest.body.scale.setScalar(scale);
    parent.add(guest.body);
    this.guests.push(guest);
    if (player) this.player = guest.body;
    return guest;
  }

  update(time: number, showPlayer: boolean) {
    if (this.player) this.player.visible = showPlayer;
    this.guests.forEach(({ head }, i) => {
      const t = time * 1.7 + i * 2.4;
      head.rotation.set(
        0.05 * Math.sin(1.8 * t),
        0.23 * Math.sin(0.72 * t),
        0.085 * Math.cos(t),
      );
    });
  }
}
