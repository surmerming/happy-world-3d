import * as T from "three";
import { quality } from "../../core/quality";

export function soapBubbles(count: number) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec3 N=normalize(n);
        float rim=pow(1.-max(0.,dot(N,normalize(eye))),1.6);
        float shine=smoothstep(.964,.991,dot(N,normalize(vec3(-.46,.65,.62))));
        vec3 tint=mix(vec3(.25,.91,1.),vec3(1.,.38,.66),.5+.5*N.y);
        gl_FragColor=vec4(mix(tint,vec3(1.),shine),.09+.76*rim+.85*shine);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(
      1,
      quality === "low" ? 8 : 14,
      quality === "low" ? 6 : 10,
    ),
    material,
    count,
  );
  bubbles.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return bubbles;
}
