import { Vector3 } from "three";
import type { RidePath } from "../ride/path";

// Half extents of the slicks and bumpers in metres.
const width = 0.75,
  length = 1.06;
const restitution = 0.23;

export class KartBody {
  speed = 0;
  lateral = 0;
  yaw = 0;
  private stretch = 1;
  private forward = new Vector3();
  private right = new Vector3();
  private center = new Vector3();
  private axes = [new Vector3(), new Vector3()];

  constructor(
    public distance: number,
    public lane: number,
  ) {}

  // A metre along the centre line covers less ground on the inside of a turn.
  pose(path: RidePath) {
    const u = this.distance / path.length;
    path.sample(u, this.center);
    path.tangentAt(u, this.forward);
    const { x, z } = this.forward;
    this.right.set(-z, 0, x);
    this.center.addScaledVector(this.right, this.lane);
    const ahead = path.tangentAt(u + 0.1 / path.length, this.axes[0]);
    const curvature = -ahead.dot(this.right) / 0.1;
    this.stretch = Math.max(0.35, 1 + this.lane * curvature);
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    this.axes[0]
      .copy(this.forward)
      .multiplyScalar(c)
      .addScaledVector(this.right, -s);
    this.axes[1]
      .copy(this.right)
      .multiplyScalar(c)
      .addScaledVector(this.forward, s);
  }

  advance(path: RidePath, dt: number) {
    this.pose(path);
    this.distance += (this.speed * dt) / this.stretch;
    this.lane += this.lateral * dt;
    this.pose(path);
  }

  private radius(axis: Vector3) {
    return (
      length * Math.abs(this.axes[0].dot(axis)) +
      width * Math.abs(this.axes[1].dot(axis))
    );
  }

  private velocity(axis: Vector3) {
    return (
      this.speed * this.forward.dot(axis) + this.lateral * this.right.dot(axis)
    );
  }

  private respond(
    path: RidePath,
    normal: Vector3,
    shift: number,
    impulse: number,
  ) {
    const f = normal.dot(this.forward),
      r = normal.dot(this.right);
    this.distance += (shift * f) / this.stretch;
    this.lane += shift * r;
    this.speed += impulse * f;
    this.lateral += impulse * r;
    this.pose(path);
  }

  // Separating-axis test in world space, including drift angle and lap seams.
  contact(other: KartBody, path: RidePath) {
    delta.subVectors(other.center, this.center);
    if (delta.lengthSq() > 4 * (width * width + length * length)) return;
    let depth = Infinity;
    for (const body of [this, other]) {
      for (const axis of body.axes) {
        const separation = delta.dot(axis);
        const overlap =
          this.radius(axis) + other.radius(axis) - Math.abs(separation);
        if (overlap <= 0) return;
        if (overlap < depth) {
          depth = overlap;
          normal.copy(axis).multiplyScalar(separation < 0 ? -1 : 1);
        }
      }
    }
    // Equal masses. Separate existing overlap without adding kinetic energy.
    const closing = this.velocity(normal) - other.velocity(normal);
    const impulse = (Math.max(0, closing) * (1 + restitution)) / 2;
    this.respond(path, normal, -depth / 2, -impulse);
    other.respond(path, normal, depth / 2, impulse);
  }

  constrain(path: RidePath) {
    const limit = 3.84 - this.radius(this.right);
    if (Math.abs(this.lane) <= limit) return;
    const side = Math.sign(this.lane);
    this.lane = side * limit;
    if (this.lateral * side > 0) this.lateral *= -0.18;
    this.pose(path);
  }
}

const delta = new Vector3(),
  normal = new Vector3();

export function solveContacts(bodies: KartBody[], path: RidePath) {
  // Revisit shared contacts so a pile-up or a wall cannot push cars through one another.
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++)
        bodies[i].contact(bodies[j], path);
    }
    for (const body of bodies) body.constrain(path);
  }
}
