import * as THREE from "three";
import { audio } from "../../../core/audio";
import { Passengers } from "../../ride/passengers";

// The seat cushion sits 1.53 m below the suspension point in cheer_playland.glb.
const length = 1.53;
const gravity = 9.81 / length;

export class SwingRide {
  active = false;
  onboard = false;
  high = false;
  private angle = 0.18;
  private velocity = 0;
  private readonly rider;
  private readonly offset = new THREE.Vector3(1.55, 0, 2.25);
  private readonly target = new THREE.Vector3();

  constructor(private readonly pivot: THREE.Object3D) {
    this.rider = new Passengers().add(pivot, "swing", [0, -length, 0], 0, 0.82);
  }

  setActive(active: boolean) {
    this.active = active;
    this.high = false;
    this.onboard = false;
    this.rider.head.visible = true;
    if (!active) audio.wind(0);
  }

  update(dt: number) {
    // Add energy on the downswing and coast through the turning points.
    const amplitude = this.active ? (this.high ? 0.94 : 0.64) : 0.24;
    const targetEnergy = gravity * (1 - Math.cos(amplitude));
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const step = Math.min(left, 1 / 120);
      const energy =
        gravity * (1 - Math.cos(this.angle)) + this.velocity ** 2 / 2;
      const pump = THREE.MathUtils.clamp(
        2 * (targetEnergy - energy),
        -1.6,
        1.6,
      );
      this.velocity +=
        (pump * this.velocity - gravity * Math.sin(this.angle)) * step;
      this.angle += this.velocity * step;
    }
    this.pivot.rotation.x = this.angle;
    const { head, legs, torso } = this.rider;
    if (torso) torso.visible = !this.onboard;
    head.visible = !this.onboard;
    head.rotation.x = -0.46 * this.angle;
    if (legs)
      legs.rotation.x = THREE.MathUtils.clamp(
        this.angle * 0.72 + this.velocity * 0.18 - 0.45,
        -1.32,
        0.08,
      );
    if (this.active) audio.wind(Math.abs(this.velocity) * 0.18, 0.35);
  }

  applyCamera(camera: THREE.PerspectiveCamera) {
    const fov = this.onboard ? 88 : 72;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (this.onboard) {
      // Lean forward on the upswing so the near shoulder and hip stay below frame.
      const lean = THREE.MathUtils.smoothstep(-this.angle, 0, 0.94);
      this.pivot.localToWorld(camera.position.set(0, -length + 0.7, -0.19 + 0.27 * lean));
      camera.rotation.set(-0.26 - this.angle * 0.47, Math.PI, 0, "YXZ");
    } else {
      this.pivot.localToWorld(this.target.set(0, -length + 0.38, 0));
      this.pivot.getWorldPosition(camera.position);
      const distance = Math.max(1, 0.72 / camera.aspect);
      camera.position.z += (this.target.z - camera.position.z) * 0.45;
      camera.position.y -= 0.75;
      camera.position.addScaledVector(this.offset, distance);
      camera.lookAt(this.target);
    }
  }
}
