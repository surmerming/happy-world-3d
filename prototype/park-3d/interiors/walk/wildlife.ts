import { ASSET_BASE } from "../../app/dom";
import { bout, variation } from "./behavior";
import { alignFins, finPoses, stroke } from "./fins";
import { bindJoints, bearRig, penguinRig } from "./rig";
import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { disposeObject, rootNodes } from "../common";

const smooth = T.MathUtils.smoothstep;
type Pose = (x: number, y: number, z: number) => number[];
function poses(mesh: T.Mesh, ...moves: Pose[]) {
  const g = mesh.geometry,
    p = g.getAttribute("position");
  g.morphTargetsRelative = true;
  g.morphAttributes.position = moves.map((move) => {
    const delta = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = move(p.getX(i), p.getY(i), p.getZ(i));
      delta.setXYZ(i, x, y, z);
    }
    return delta;
  });
  g.computeBoundingSphere();
  mesh.updateMorphTargets();
}

export class Wildlife {
  private closed = false;
  readonly models: T.Mesh[] = [];
  constructor(private glb: T.Group) {}
  async install(pattern: RegExp, name: string, angle: number, size: number, rig: (m: T.Mesh) => void) {
    const nodes = rootNodes(this.glb, pattern);
    if (!nodes.length) return;
    const url = new URL(`wildlife/${name}.glb`, ASSET_BASE);
    const asset = await new GLTFLoader().loadAsync(url.href).catch(() => null);
    if (!asset) return;
    const m = asset.scene.children[0];
    if (this.closed || !(m instanceof T.Mesh)) {
      disposeObject(asset.scene);
      return;
    }
    const g = m.geometry;
    if (name === "reef-manta-ray" || name === "green-sea-turtle") {
      alignFins(g, name === "reef-manta-ray");
    } else {
      g.rotateY(angle);
      g.computeBoundingBox();
      const box = g.boundingBox!, center = box.getCenter(new T.Vector3());
      const k = size / (name === "emperor-penguin" ? box.max.y - box.min.y : box.max.z - box.min.z);
      g.translate(-center.x, -box.min.y, -center.z);
      g.scale(k, k, k);
    }
    rig(m);
    m.castShadow = m.receiveShadow = true;
    for (const node of nodes) {
      node.traverse((child) => {
        if (child instanceof T.Mesh && !(child.material instanceof T.MeshBasicMaterial)) child.geometry.setDrawRange(0, 0);
      });
      const model =
        name === "polar-bear" ? bindJoints(m, bearRig) : name === "emperor-penguin" ? bindJoints(m, penguinRig) : m.clone();
      model.userData.home = node.position.clone();
      model.userData.yaw = node.rotation.y;
      node.add(model);
      this.models.push(model);
    }
  }
  penguins() {
    void this.install(/^ANIMAL__penguin_(swim_)?\d+$/, "emperor-penguin", 2.22, 1.16, (m) =>
      poses(
        m,
        (x, y, z) => [0.056 * smooth(y, 0.06, 0.83), 0, Math.sign(x) * 0.043 * (1 - smooth(y, 0.05, 0.2))],
        ...[-1, 1].map((side) => (x: number, y: number) => [
          0,
          0.046 * (1 - smooth(y, 0.045, 0.16)) * smooth(side * x, 0, 0.04),
          0,
        ]),
        (x, y, z) => [
          Math.sign(x) * 0.1 * smooth(Math.abs(x), 0.17, 0.27),
          0,
          0.16 * smooth(Math.abs(x), 0.16, 0.27) * (1 - smooth(y, 0.52, 0.84)),
        ],
        (x, y) => [0.074 * smooth(y, 0.83, 1.14), 0, 0],
      ),
    );
  }
  bears() {
    // Two level snow ledges on the uneven mound.
    for (const [x, y, z, r] of [
      [-0.4, 2.67, -14.4, 1.75],
      [3.6, 1.87, -11.6, 1.35],
    ]) {
      const shelf = new T.Mesh(new T.SphereGeometry(1, 36, 18), new T.MeshStandardMaterial({ color: 0xeaf6ff }));
      shelf.geometry.scale(r, 0.65, r * 0.85);
      const p = shelf.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = Math.atan2(p.getZ(i), p.getX(i));
        const scale = 1.18 + 0.09 * Math.sin(5 * a) + 0.058 * Math.cos(9 * a);
        p.setXYZ(i, scale * p.getX(i), Math.min(0.29, p.getY(i) * 1.24), scale * p.getZ(i));
      }
      shelf.geometry.computeVertexNormals();
      shelf.position.set(x, y - 0.29, z);
      shelf.receiveShadow = true;
      this.glb.add(shelf);
    }
    void this.install(/^ANIMAL__bear_\d+$/, "polar-bear", Math.PI, 2.45, (m) =>
      poses(
        m,
        (x, y, z) => [0.16 * smooth(-z, 0.48, 1.15) * smooth(y, 0.78, 1.32), 0.035 * smooth(y, 0.7, 1.25), 0],
        ...[-1, 1].map((side) => (x: number, y: number, z: number) => {
          const leg = (1 - smooth(y, 0.38, 1.04)) * smooth(side * x * Math.sign(z), 0, 0.11);
          return [0, 0.098 * leg, 0.104 * leg];
        }),
      ),
    );
  }
  seals() {
    void this.install(/^ANIMAL__seal_\d+$/, "spotted-seal", Math.PI, 1.56, (m) =>
      poses(
        m,
        (x, y, z) => [0.078 * smooth(-z, 0.28, 0.74), 0.095 * smooth(-z, 0.33, 0.75) * smooth(y, 0.04, 0.34), 0],
        (x, y, z) => [0.06 * smooth(z, 0.39, 0.72), 0.14 * smooth(z, 0.39, 0.76), 0],
        (x, y) => [0, 0.019 * smooth(y, 0.03, 0.35), 0],
        // Phocids propel themselves with lateral strokes of the hindquarters.
        (x, y, z) => [0.175 * smooth(z, 0.02, 0.76), 0, -0.028 * smooth(z, 0.16, 0.76)],
        (x, y, z) => {
          const back = 1 - smooth(Math.abs(z), 0.02, 0.58);
          const flipper = smooth(Math.abs(x), 0.13, 0.32) * (1 - smooth(y, 0.06, 0.29));
          return [0, 0.056 * back * smooth(y, 0.02, 0.34), 0.088 * flipper - 0.076 * z];
        },
      ),
    );
  }
  swimmers() {
    void this.install(/^ACTOR__manta_\d+$/, "reef-manta-ray", 0, 1, m => poses(m, ...finPoses(true)));
    void this.install(/^ACTOR__turtle_\d+$/, "green-sea-turtle", 0, 1, m => poses(m, ...finPoses(false)));
  }
  shark() {
    void this.install(/^ACTOR__whale_shark$/, "whale-shark", Math.PI, 7.6, (m) => {
      m.geometry.center();
      const food = new T.BufferGeometry(),
        points = new Float32Array(180 * 3);
      food.setAttribute("position", new T.BufferAttribute(points, 3));
      const cloud = new T.Points(
        food,
        new T.PointsMaterial({ color: 0xffe5a4, size: 0.032, transparent: true, opacity: 0.78, depthWrite: false }),
      );
      cloud.name = "plankton";
      cloud.frustumCulled = false;
      m.add(cloud);
      poses(
        m,
        ...[0, Math.PI / 2].map((phase) => (x: number, y: number, z: number) => {
          const u = z / 7.6 + 0.5;
          return [0.84 * smooth(u, 0.27, 1) * Math.sin(phase - 4.6 * u), 0, 0];
        }),
        (_, y, z) => [0, -0.105 * smooth(-z, 3.1, 3.72) * (1 - smooth(y, -0.22, 0.04)), 0],
      );
    });
  }
  update(t: number) {
    for (const model of this.models) {
      const node = model.parent!,
        w = model.morphTargetInfluences!,
        i = Number(node.name.slice(-1)) || 0;
      const phase = t + i * 1.7;
      const bones = model instanceof T.SkinnedMesh ? model.skeleton.bones : null;
      if (node.name.startsWith("ACTOR__manta_") || node.name.startsWith("ACTOR__turtle_")) {
        stroke(w, t, i, node.name.startsWith("ACTOR__manta_"));
      } else if (node.name === "ACTOR__whale_shark") {
        const feeding = bout(t % 11, 1.3, 6.1 + 2.7 * variation(4, Math.floor(t / 11)), 1.55);
        const beat = 2.18 * t + 0.44 * Math.cos(t * 0.82);
        w[0] = Math.cos(beat) * (1 - 0.26 * feeding);
        w[1] = Math.sin(beat) * (1 - 0.26 * feeding);
        w[2] = feeding;
        const cloud = model.getObjectByName("plankton") as T.Points;
        const p = cloud.geometry.attributes.position;
        for (let j = 0; j < p.count; j++) {
          const u = (t * 0.56 + j * 0.618) % 1,
            r = (1 - u) * 0.93 + 0.085;
          p.setXYZ(j, Math.sin(j * 4.23) * r, -0.15 + Math.cos(j * 3.94) * r * 0.7, -5.57 + 1.87 * u);
        }
        p.needsUpdate = true;
        (cloud.material as T.PointsMaterial).opacity = 0.7 * feeding;
      } else if (node.name.includes("seal")) {
        node.position.set(i ? 11.04 : 12.32, 0.26, i ? -3.12 : -3.72);
        node.rotation.set(0, i ? 2.53 : -2.9, 0);
        // The second seal stays available for the spot lesson while the other slides off.
        if (!i) {
          const u = t % 23;
          const slide = smooth(u, 4, 11) - smooth(u, 13, 20);
          const pull = bout(u, 14.6, 20, 0.8);
          const stroke = (u - 14.6) * 4.8;
          // Advance during the pull, slow down while reaching for the next grip.
          const travel = slide + 0.014 * Math.sin(stroke) * pull;
          const wet = smooth(travel, 0.47, 0.75);
          const crossing = bout(travel, 0.30, 0.78, 0.22);
          const heading = -Math.PI + Math.atan2(0.54, 3.12);
          node.position.set(
            12.32 + 0.54 * travel,
            0.26 - wet * (0.43 + 0.17 * Math.sin(u * 1.5) ** 2) + crossing * 0.058,
            -3.72 + 3.12 * travel,
          );
          // Three short foreflipper pushes reorient the seal on the ice.
          const turn = Math.max(0, u - 20);
          const part = turn % 1;
          const pivot = (Math.floor(turn) + smooth(part, 0.12, 0.86)) / 3;
          node.rotation.set(
            (u < 12 ? -1 : 1) * crossing * 0.24 + 0.12 * Math.sin(u * 2) * wet,
            heading + Math.PI * (smooth(u, 11, 13) - pivot),
            0.04 * wet * Math.sin(u * 4),
            "YXZ",
          );
          w[3] = wet * Math.sin(u * 5.8);
          w[4] = pull * (1 - wet) * (0.5 + 0.5 * Math.cos(stroke)) + bout(part, 0, 1, 0.46);
          const shade = node.children.find((c) => c instanceof T.Mesh && c.material instanceof T.MeshBasicMaterial);
          if (shade) shade.visible = travel < 0.27;
        }
        // On the ice the companion looks up as the swimmer returns.
        const watch = bout(t % 23, 13, 21.6, 1.8);
        const alert = i ? watch : bout(t % 23, 3, 21, 1.25);
        w[0] = 0.12 + 0.52 * alert + 0.19 * Math.sin(phase * 1.25) * (0.28 + alert);
        w[1] = Math.max(0, Math.sin(phase * 0.95)) ** 4 * (0.12 + 0.88 * alert);
        w[2] = Math.sin(phase * (i ? 1.44 : 1.83));
      } else if (node.name.includes("bear")) {
        // The cub pauses to sniff. Its parent tracks its actual position,
        // independently of asynchronous mesh installation order.
        const lap = Math.floor(t / 14);
        const local = t % 14;
        const begin = 2.3 + 1.9 * variation(3, lap);
        const end = 12.6;
        const f = T.MathUtils.clamp((local - begin) / (end - begin), 0, 1);
        const a = 2 * Math.PI * smooth(f, 0, 1);
        const walk = bout(local, begin, end, 1.4);
        const cubX = 3.6 + 0.56 * Math.cos(a), cubZ = -11.6 + 0.46 * Math.sin(a);
        const watch = bout(local, begin - 0.7, end + 0.6, 1.4);
        const gaze = Math.atan2(cubX + 0.4, cubZ + 14.4) - Math.PI + 2.7;
        const neck = bones![1];
        w[0] = 0.16 * Math.sin(phase * 0.92) * (1 - 0.78 * watch);
        neck.rotation.y = T.MathUtils.lerp(0.29 * Math.sin(phase * 0.71), i ? 0.1 * Math.sin(2 * a) : gaze, watch);
        neck.rotation.x = i ? -0.19 * (1 - walk) * (0.8 + 0.2 * Math.sin(t * 5.5)) : -0.15 * watch;
        if (i) {
          model.scale.set(0.46, 0.395, 0.405);
          neck.scale.setScalar(1.16);
          // Stagger the hind paws by a quarter stride. The stance phase travels back.
          for (let j = 0; j < 4; j++) {
            const paw = bones![j + 2],
              cycle = 6 * a + [0, Math.PI, Math.PI / 2, 1.5 * Math.PI][j];
            paw.rotation.x = walk * 0.19 * Math.sin(cycle);
            paw.position.y = 0.92 + 0.086 * walk * Math.max(0, Math.cos(cycle));
          }
          node.position.set(cubX, 1.86, cubZ);
          node.rotation.set(0, Math.atan2(0.56 * Math.sin(a), -0.46 * Math.cos(a)), 0);
          w[1] = 0;
          w[2] = 0;
        } else {
          node.position.set(-0.4, 2.65, -14.4);
          node.rotation.set(0, -2.7, 0);
        }
      } else if (node.name.includes("swim")) {
        const a = t * 0.64 + i * Math.PI;
        node.position.set(
          -7.55 + 1.55 * Math.cos(a),
          0.038 + 0.058 * Math.sin(phase * 3) - 0.27 * Math.max(0, Math.sin(phase * 0.78)) ** 3,
          0.32 + 0.44 * Math.sin(a),
        );
        node.rotation.set(-Math.PI / 2, Math.atan2(1.55 * Math.sin(a), -0.44 * Math.cos(a)), 0.12 * Math.cos(a), "YXZ");
        model.position.y = -0.58;
        w[3] = 0.24 * Math.sin(phase * 5.2);

        bones![1].rotation.y = 0.15 * Math.sin(phase);
        bones![1].rotation.x = 0.75;
        bones![2].rotation.z = -(0.82 + 0.42 * Math.sin(phase * 5.2));
        bones![3].rotation.z = -bones![2].rotation.z;
      } else if (node.name.includes("penguin")) {
        const home = model.userData.home as T.Vector3;
        const u = phase / (6.1 + 2.1 * variation(i, 5)) % 2,
          leg = Math.floor(u),
          f = u - leg;
        const travel = smooth(f, 0.045 + 0.12 * variation(i, leg), 0.66);
        const turn = smooth(f, 0.72, 0.99);
        const axis = model.userData.yaw;
        const stride = i < 2 ? 0.46 : i === 3 ? 1.05 : 0.81;
        const distance = stride * (travel - 0.5) * (leg ? -1 : 1);
        node.position.set(home.x - distance * Math.sin(axis), home.y, home.z - distance * Math.cos(axis));
        node.rotation.set(0, axis + (leg + turn) * Math.PI, 0, "YXZ");
        const step = (travel * (i === 3 ? 6 : 4) + turn * 2) * Math.PI * 2;
        const walk = Math.sin(Math.PI * travel) + 0.46 * Math.sin(Math.PI * turn);
        bones![1].rotation.y = 0.34 * Math.sin(phase * 1.42) * (1 - 0.74 * walk);
        bones![1].rotation.x = -0.18 * Math.max(0, Math.sin(phase * 1.73));
        bones![2].rotation.z = -0.1 - 0.09 * walk;
        bones![3].rotation.z = -bones![2].rotation.z;
        bones![4].rotation.x = 0.19 * walk * Math.sin(step);
        bones![5].rotation.x = -bones![4].rotation.x;
        w[0] = Math.sin(step) * walk;
        w[1] = Math.max(0, Math.cos(step)) * walk;
        w[2] = Math.max(0, -Math.cos(step)) * walk;
        w[3] = 0.12 + 0.12 * walk;
        w[4] = Math.sin(phase * 1.5) * (1 - walk);
        if (i === 4) {
          // 从冰沿入水，向左绕过浅滩，再从另一侧上岸。身体朝向取自泳道切线。
          const u = t % 18;
          const approach = smooth(u, 1, 3.9);
          const homeward = smooth(u, 13.1, 16);
          const swim = smooth(u, 4, 5) - smooth(u, 12, 13);
          const jump = Math.max(0, 1 - ((u - 4.45) / 0.55) ** 2) + Math.max(0, 1 - ((u - 12.45) / 0.55) ** 2);
          const turnAngle = Math.PI * smooth(u, 5.1, 11.9);
          const x = -11 + 0.18 * approach - 0.4 * (1 - Math.cos(turnAngle)) + 0.62 * homeward;
          const z = 1.55 - 0.73 * (approach - homeward)
            - 1.13 * (smooth(u, 3.9, 5.1) - smooth(u, 11.9, 13.1)) - 0.39 * Math.sin(turnAngle);
          node.position.set(x, 0.26 * (1 - swim) + 0.38 * jump - 0.08 * swim, z);
          const enterYaw = -Math.atan2(0.18, 0.73);
          const exitYaw = Math.atan2(0.62, 0.73);
          const yaw = Math.atan2(0.4 * Math.sin(turnAngle), 0.39 * Math.cos(turnAngle))
            + enterYaw * (1 - smooth(u, 3.9, 4.45)) + exitYaw * smooth(u, 12.55, 13.1)
            + (Math.PI + enterYaw - exitYaw) * smooth(u, 16, 18);
          node.rotation.set((-Math.PI / 2) * swim, yaw, 0, "YXZ");
          model.position.y = -0.58 * swim;
          bones![1].rotation.x = 0.72 * swim;
          const stroke = swim * (0.8 + 0.4 * Math.sin(phase * 5.2));
          bones![2].rotation.z -= stroke;
          bones![3].rotation.z += stroke;
          for (const j of [4, 5]) bones![j].rotation.x *= 1 - swim;
          for (const j of [0, 1, 2]) w[j] *= 1 - swim;
          const shade = node.children.find((c) => c instanceof T.Mesh && c.material instanceof T.MeshBasicMaterial);
          if (shade) shade.visible = swim === 0 && jump === 0;
        }
      }
    }
  }
  dispose() {
    this.closed = true;
    for (const m of this.models) if (m instanceof T.SkinnedMesh) m.skeleton.dispose();
    this.models.length = 0;
  }
}
