import * as T from "three";
import { Model, v, gold, ivory, ink, seeded, cos, sin, PI } from "./kit";

// Sweep the stems in world space so adjacent flower heads catch the same gust.
export function meadow(root: T.Group) {
  const flowers = new Model(),
    rng = seeded(783);
  const plots = [
    [59, -72],
    [97, -11],
    [65, -77],
  ];
  for (const [cx, cz] of plots)
    for (let i = 0; i < 38; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i) * 0.34,
        x = cx + cos(a) * r,
        z = cz + sin(a) * r * 0.57;
      const h = 0.44 + rng() * 0.67;
      flowers.drum(0x508443, x, h * 0.5, z, 0.025, 0.045, h, 5);
      flowers.add(
        new T.OctahedronGeometry(1)
          .scale(0.12, 0.27, 0.08)
          .rotateZ(i % 2 ? 0.7 : -0.7),
        0x82bd44,
        x + 0.1,
        h * 0.52,
        z,
      );
      if (i % 3 === 0) {
        for (let k = 0; k < 6; k++)
          flowers.oval(
            gold,
            x + 0.14 * cos((k * PI) / 3),
            h + 0.14 * sin((k * PI) / 3),
            z,
            0.095,
            0.098,
            0.064,
          );
        flowers.oval(0x8a4929, x, h, z + 0.044, 0.115, 0.118, 0.068);
      } else
        for (let k = 0; k < 4; k++)
          flowers.oval(
            i % 2 ? 0x9763dd : 0xff8394,
            x,
            h + 0.07 * k,
            z,
            0.085 - k * 0.01,
            0.076,
            0.08,
          );
    }
  const bed = flowers.finish(root, "Pollinator garden");
  const wind = { value: 0 };
  bed.material.onBeforeCompile = (shader) => {
    shader.uniforms.breeze = wind;
    shader.vertexShader =
      "uniform float breeze;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x+=.14*position.y*position.y*sin(position.x*.73+position.z*.26+breeze*2.);",
      );
  };
  const bee = new Model();
  bee.oval(gold, 0, 0, 0, 0.15, 0.14, 0.23, 1);
  bee.oval(ink, 0, 0, 0.18, 0.125, 0.12, 0.1, 1);
  bee.oval(ink, 0, 0, -0.06, 0.157, 0.15, 0.045);
  for (const s of [-1, 1])
    bee.oval(ivory, s * 0.15, 0.13, 0, 0.16, 0.04, 0.105, 1);
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const swarm = new T.InstancedMesh(bee.mesh(material).geometry, material, 9);
  swarm.name = "Honeybees";
  swarm.frustumCulled = false;
  root.add(swarm);
  const pose = new T.Object3D();
  return (t: number) => {
    wind.value = t;
    for (let i = 0; i < 9; i++) {
      const [x, z] = plots[i % 3],
        a = t * (0.67 + i * 0.034) + i * 8.1;
      pose.position.set(
        x + 1.46 * cos(a),
        1.24 + 0.47 * sin(a * 3) + 0.06 * sin(13 * t),
        z + 0.9 * sin(a),
      );
      pose.rotation.set(0.18 * sin(a * 3), -a, 0.32 * sin(t * 24 + i));
      pose.updateMatrix();
      swarm.setMatrixAt(i, pose.matrix);
    }
    swarm.instanceMatrix.needsUpdate = true;
  };
}
