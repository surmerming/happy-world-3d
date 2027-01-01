import * as T from "three";
import { fadeTexture } from "../garden/mountain-air";
import { cos, sin } from "./kit";

// World-space joints stay continuous through turns and intersections.
export function pavement(mat: T.MeshStandardMaterial) {
  mat.customProgramCacheKey = () => "realm-paving";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec2 street;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nstreet=(modelMatrix*vec4(position,1.)).xz;",
      );
    shader.fragmentShader =
      "varying vec2 street;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
 vec2 tile=street*vec2(.85,1.4);
 vec3 pigment=vec3(.87,.48,.29);
 if(street.y < -96.){pigment=vec3(.58,.85,1.);tile=mat2(.7,.7,-.7,.7)*street;}
 else if(street.x < -67.){
   if(street.y>52.)pigment=vec3(1.,.59,.67);
   else if(street.y< -12.){pigment=vec3(.28,.76,.94);tile=street*2.;}
   else {pigment=vec3(.48,.27,.13);tile*=vec2(.35,1.6);}
 } else if(street.x>71.){
   if(street.y< -32.)pigment=vec3(.23,.15,.17);
   else if(street.y<6.)pigment=vec3(.28,.52,.19);
   else {tile=street; pigment=mix(vec3(.28,.88,.68),vec3(1.,.4,.5),step(1.,mod(floor(tile.x)+floor(tile.y),2.)));}
 }
 vec2 edges=abs(fract(tile)-.5);
 float joint=smoothstep(.44,.5,max(edges.x,edges.y))*(1.-smoothstep(.12,.42,length(fwidth(tile))));
 diffuseColor.rgb=mix(diffuseColor.rgb,pigment,.44)*(1.-.22*joint);
 `,
      );
  };
}

export function seasonal(root: T.Group) {
  const season = { value: 1 };
  root.getObjectByName("ENV__terrain")?.traverse((o) => {
    if (
      !(o instanceof T.Mesh) ||
      !(o.material instanceof T.MeshStandardMaterial)
    )
      return;
    o.material.customProgramCacheKey = () => "seasons";
    o.material.onBeforeCompile = (shader) => {
      shader.uniforms.season = season;
      // Compute the irregular edge per vertex. Only terrain grass changes
      // colour, so the path, rail bed and cutaway remain independent.
      shader.vertexShader = "varying float frost;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 groundPoint=(modelMatrix*vec4(position,1.)).xyz;
        vec2 slope=groundPoint.xz;
        float edge=-slope.y+3.*sin(.22*slope.x+.12*slope.y)+2.*sin(.57*slope.x-.42*slope.y);
        frost=smoothstep(71.,108.,edge)*smoothstep(-149.,-107.,slope.x)
          *(1.-smoothstep(-60.,-38.,slope.x))*smoothstep(-.4,.0,groundPoint.y);`,
      );
      shader.fragmentShader =
        "uniform float season; varying float frost;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
 float grass=smoothstep(.01,.095,diffuseColor.g-diffuseColor.r*.87);
 if(season>2.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.91,1.),grass*.95);
 else if(season>1.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.32,.048),grass*.59);
 else if(season<.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.78,.25),grass*.29);
 if(frost>.001 && season<2.5){
   float patches=frost+.13*(sampledDiffuseColor.g-.84);
   vec3 meadow=mix(diffuseColor.rgb,vec3(.085,.29,.225),smoothstep(.03,.42,patches)*.76);
   vec3 powder=mix(meadow,vec3(.71,.89,1.)*(.79+.18*sampledDiffuseColor.g),smoothstep(.22,.86,patches));
   diffuseColor.rgb=mix(diffuseColor.rgb,powder,smoothstep(.0,.53,grass)*smoothstep(.0,.12,frost));
 }
 `,
        );
    };
  });
  return season;
}

export function lanterns(scene: T.Scene, track: number[][]) {
  const vertices: number[] = [],
    colors: number[] = [];
  const lamp = (x: number, y: number, z: number, c: number) => {
    vertices.push(x, y, z);
    new T.Color(c).toArray(colors, colors.length);
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < 24; i++) lamp(side * 13, 5.2, 28 + i * 3.25, 0xffb253);
    for (let i = 0; i < 15; i++)
      lamp(side * (12 + i * 0.35), 33 - i * 0.61, -80, 0x78deff);
  }
  for (let i = 0; i < 69; i++) {
    const t = (i * 6.283) / 69;
    lamp(44 * cos(t), 2.5, -12 + 26 * sin(t), i % 2 ? 0xffba50 : 0xffec90);
    lamp(174 + 13 * cos(t), 38 + 4 * sin(5 * t), -4 + 11 * sin(t), 0xb7ff70);
    lamp(-96 + 14 * cos(t), 6 + 2 * sin(5 * t), 78 + 11 * sin(t), 0xff6394);
  }
  for (const [x, y, z] of track) lamp(x, y, z, 0xff6d3c);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const glow = new T.Points(
    g,
    new T.PointsMaterial({
      vertexColors: true,
      map: fadeTexture(true),
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      size: 13,
      opacity: 0.85,
      toneMapped: false,
    }),
  );
  scene.add(glow);
  return glow;
}
