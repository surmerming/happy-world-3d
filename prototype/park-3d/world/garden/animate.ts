import { teaArch } from "./tea-arch";
import { upperCarousel } from "./upper-carousel";
import { rescueCoaster, patrolGates } from "../props/rescue";
import { glacier } from "../water/glacier";
/* garden 园区外围游乐设施动画：转木马、咖啡杯、漂流艇与过山车列车。 */
import * as THREE from "three";
import { raftLift, engagement, liftSpeed } from "../water/raft-lift";
import { promenade } from "../promenade";

// The track and car share the Blender centreline. Use arc length for fixed coupler spacing.
export function animateGardenRides(root: THREE.Group, picks: THREE.Object3D[]) {
  const walk = promenade(root);
  const roundabout = root.getObjectByName("RIDE__roundabout");
  const ponies = root.children.filter((o) => o.name.startsWith("PONY__"));
  const gallery = roundabout && upperCarousel(roundabout, ponies);
  if (roundabout) {
    roundabout.position.set(52, 0, 24);
    roundabout.add(...ponies);
    roundabout.traverse((o) => {
      o.userData.poiId = "carousel";
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    picks.push(roundabout);
  }
  const cups = root.children.filter((o) => o.name.startsWith("CUP__"));
  if(cups.length) teaArch(root);
  picks.push(...cups);
  const rafts = root.children.filter((o) => o.name.startsWith("RAFT__"));
  const river = root.getObjectByName("ENV__rapids") as THREE.Mesh | undefined;
  const channel = river?.userData.path ? new THREE.CatmullRomCurve3(
    (JSON.parse(river.userData.path) as number[][]).map(v=>new THREE.Vector3().fromArray(v)), true) : null;
  if(channel) channel.arcLengthDivisions=2000;
  const conveyor = channel && raftLift(root,channel);
  if (channel) glacier(root, channel);
  let travel = 0;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const raftProgress = rafts.map((_, i) => i / rafts.length);
  const car = root.getObjectByName("RIDE__car");
  const track = root.getObjectByName("POI__jungle_coaster");
  if (!car || !track?.userData.route) return;
  const points: number[][] = JSON.parse(track.userData.route);
  const curve = new THREE.CatmullRomCurve3(
    points.map((v) => new THREE.Vector3().fromArray(v)),
    true,
  );
  curve.arcLengthDivisions = 1500;
  const length = curve.getLength();
  const cars = [car, ...Array.from({ length: 5 }, () => car.clone())];
  root.add(...cars.slice(1));
  cars.forEach((c,i) => rescueCoaster(c,i,true));
  patrolGates(root,curve);
  picks.push(...cars, ...rafts);
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const orientation = new THREE.Matrix4();
  let distance = length * 0.16;
  return (time: number, dt: number) => {
    walk(time);
    const spin = reduced.matches ? 0 : time;
    if (roundabout) {
      roundabout.rotation.y = -spin * 0.37;
      ponies.forEach((pony, i) => (pony.position.y = 0.74 * Math.sin(2 * spin + i * Math.PI)));
    }
    gallery?.();
    cups.forEach((cup, i) => {
      const a = spin * 0.43 + (i * Math.PI) / 3;
      cup.position.set(78 + 6.05 * Math.cos(a), 0, 16 + 6.05 * Math.sin(a));
      cup.rotation.y = a * 1.45 + i * 1.43;
    });
    if (channel && river) {
      travel = (travel + dt * liftSpeed) % 60;
      conveyor?.(travel);
      const mat = river.material as THREE.ShaderMaterial;
      rafts.forEach((boat,i)=>{
        channel.getTangentAt(raftProgress[i], direction);
        const grip = engagement((1-raftProgress[i])*channel.getLength());
        const speed = THREE.MathUtils.lerp(5.6 + 10 * THREE.MathUtils.smoothstep(-direction.y, .04, .54), liftSpeed, grip);
        const t = raftProgress[i] = (raftProgress[i] + speed * dt / channel.getLength()) % 1;
        if (mat.uniforms?.boats) {
          mat.uniforms.boats.value[i] = t;
          mat.uniforms.wakeSpeeds.value[i] = reduced.matches ? 0 : speed * (1 - grip);
        }
        channel.getPointAt(t,boat.position);
        channel.getTangentAt(t,direction);
        boat.position.y+=.76*grip+(1-grip)*.06*Math.sin(time*2+i);
        boat.rotation.set(Math.asin(direction.y)+(1-grip)*.035*Math.sin(time*1.7+i),Math.atan2(-direction.x,-direction.z),(1-grip)*.035*Math.cos(time*2+i),"YXZ");
      });
    }
    // Potential energy at the crest, with a minimum lift speed on the ascent.
    const speed = Math.sqrt(49 + 2 * 9.81 * Math.max(0, 52 - cars[0].position.y));
    distance = (distance + Math.min(speed, 31) * dt) % length;
    for (const [i, c] of cars.entries()) {
      const u = ((distance - i * 3.25 + length) % length) / length;
      curve.getPointAt(u, c.position);
      curve.getTangentAt(u, direction);
      axis.crossVectors(up, direction).normalize();
      orientation.makeBasis(axis, normal.crossVectors(direction, axis), direction);
      c.quaternion.setFromRotationMatrix(orientation);
    }
  };
}