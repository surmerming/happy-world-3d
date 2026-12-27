/* garden 园区外围游乐设施动画：转木马、咖啡杯、迷你车道、漂流艇与过山车列车。 */
import * as THREE from "three";
import { promenade } from "../promenade";

// The track and car share the Blender centreline. Use arc length for fixed coupler spacing.
export function animateGardenRides(root: THREE.Group, picks: THREE.Object3D[]) {
  const walk = promenade(root);
  const roundabout = root.getObjectByName("RIDE__roundabout");
  const ponies = root.children.filter((o) => o.name.startsWith("PONY__"));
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
  const minis = root.children.filter((o) => o.name.startsWith("MINI__"));
  const road = root.getObjectByName("POI__kids_driving_school")?.userData.circuit;
  const circuit = road
    ? new THREE.CatmullRomCurve3(
        (JSON.parse(road) as number[][]).map((v) => new THREE.Vector3().fromArray(v)),
        true,
      )
    : null;
  picks.push(...cups, ...minis);
  const rafts = root.children.filter((o) => o.name.startsWith("RAFT__"));
  const river = root.getObjectByName("ENV__rapids") as THREE.Mesh | undefined;
  const channel = river?.userData.path ? new THREE.CatmullRomCurve3(
    (JSON.parse(river.userData.path) as number[][]).map(v=>new THREE.Vector3().fromArray(v)), true) : null;
  if(channel) channel.arcLengthDivisions=2000;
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
  picks.push(...cars, ...rafts);
  const direction = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const orientation = new THREE.Matrix4();
  let distance = length * 0.16;
  return (time: number, dt: number) => {
    walk(time);
    if (roundabout) {
      roundabout.rotation.y = -time * 0.37;
      ponies.forEach((pony, i) => (pony.position.y = 0.74 * Math.sin(2 * time + i * Math.PI)));
    }
    cups.forEach((cup, i) => {
      const a = time * 0.43 + (i * Math.PI) / 3;
      cup.position.set(78 + 6.05 * Math.cos(a), 0, 16 + 6.05 * Math.sin(a));
      cup.rotation.y = a * 1.45 + i * 1.43;
    });
    if (circuit)
      minis.forEach((mini, i) => {
        const u = (time * 0.067 + i / minis.length) % 1;
        circuit.getPointAt(u, mini.position);
        circuit.getTangentAt(u, direction);
        mini.rotation.y = Math.atan2(direction.x, direction.z);
      });
    if (channel && river) {
      const u = (time * 5.6 / channel.getLength()) % 1;
      const mat = river.material as THREE.ShaderMaterial;
      if (mat.uniforms?.progress) {
        mat.uniforms.progress.value = u;
        mat.uniforms.speed.value = 5.6;
      }
      rafts.forEach((boat,i)=>{
        const t=(u+i/rafts.length)%1;
        channel.getPointAt(t,boat.position);
        channel.getTangentAt(t,direction);
        boat.position.y+=.06*Math.sin(time*2+i);
        boat.rotation.set(.035*Math.sin(time*1.7+i),Math.atan2(-direction.x,-direction.z),.035*Math.cos(time*2+i),"YXZ");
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