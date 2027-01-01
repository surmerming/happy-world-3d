import * as T from "three";
import { Model, cos, sin, PI, seeded } from "../realm/kit";

// Keep pads outside the duck circuit and away from the island edges.
export function plantLilies(parent: T.Object3D, clock: { value: number }) {
  const plants = new Model(),
    random = seeded(715);
  for (const [x, z, angle] of [
    [-22.5, -22, 4.5],
    [23, -3, 4.8],
    [-17.5, 3.5, 1.2],
    [17.5, 3.5, -1.2],
  ]) {
    for (const [i, [along, across, r]] of [
      [0, 0, 0.88],
      [-1.57, 0.36, 0.66],
      [1.4, -0.72, 0.62],
      [0.93, 1.12, 0.5],
      [-0.63, -1.22, 0.44],
      [2.52, -0.16, 0.44],
      [-2.52, -0.46, 0.37],
    ].entries()) {
      const px = x + along * cos(angle) - across * sin(angle);
      const pz = z + along * sin(angle) + across * cos(angle);
      const turn = random() * PI * 2;
      plants.add(
        new T.CylinderGeometry(
          r,
          r * 0.96,
          0.07,
          18,
          1,
          false,
          turn,
          PI * 1.88,
        ),
        [0x50a65e, 0x76b048, 0x379776][i % 3],
        px,
        -0.27,
        pz,
      );
      if (i !== 0 && i !== 2) continue;
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 4 + turn;
        const inner = j >= 8;
        const petal = new T.IcosahedronGeometry(1, 0)
          .scale(0.13 * r, 0.085 * r, 0.34 * r)
          .rotateX(inner ? -1 : -0.42)
          .rotateY(a);
        const offset = (inner ? 0.16 : 0.32) * r;
        plants.add(
          petal,
          inner ? 0xffeced : i ? 0xffaeb6 : 0xff609c,
          px + sin(a) * offset,
          -0.23 + (inner ? 0.25 : 0.15) * r,
          pz + cos(a) * offset,
        );
      }
      plants.oval(
        0xffbc32,
        px,
        -0.23 + 0.3 * r,
        pz,
        0.13 * r,
        0.15 * r,
        0.13 * r,
        1,
      );
    }
  }
  const mesh = plants.finish(parent, "Lake lilies");
  mesh.castShadow = false;
  mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.lakeClock = clock;
    shader.vertexShader =
      "uniform float lakeClock;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      transformed.y+=.047*sin(position.x*.36+lakeClock*1.5)+.035*cos(position.z*.44-lakeClock*1.15);
    `,
      );
  };
}
