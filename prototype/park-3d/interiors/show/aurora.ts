import * as THREE from "three";

// Curved projection wall between the two glacier wings.
export function addAurora(root: THREE.Group) {
  const clock = { value: 0 };
  const wall = new THREE.PlaneGeometry(30, 13, 48, 1);
  const pos = wall.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setXYZ(i, x, pos.getY(i) + 6.5, -17.5 + 0.026 * x * x);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `
      varying vec2 v;
      void main() {
        v = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform float clock;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453);
      }
      void main() {
        float t = clock * .32;
        vec3 sky = mix(vec3(.08,.22,.55), vec3(.003,.008,.06),smoothstep(.0,.78,v.y));
        vec2 cell = v * vec2(108.,47.);
        float star = hash(floor(cell));
        float d = length(fract(cell)-.5);
        sky += step(.925,star)*(1.-smoothstep(.01,.17,d))*(.72+.26*sin(t*5.+star*180.));
        for (int i=0; i<2; ++i) {
          float x = v.x*12. + float(i)*3.6;
          float y = v.y-.38-.13*float(i)-.105*sin(x+t)-.05*sin(2.4*x-t)-.02*sin(5.*x+t);
          float rays = .78+.12*sin(53.*x+t)+.1*sin(104.*x-2.*t);
          vec3 tint = mix(vec3(.04,.93,.73),vec3(.36,.11,.87),float(i));
          sky += tint*rays*exp(-abs(y)*mix(28.,7.,smoothstep(-.01,.01,y)))*(.45+.3*sin(x*.6-t));
        }
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  });
  root.add(new THREE.Mesh(wall, material));
  const hoops = root.getObjectByName("HOOP__set");
  return (seconds: number) => {
    clock.value = seconds;
    if (!hoops) return;
    const lower = THREE.MathUtils.smootherstep(seconds, 15.8, 17.8);
    const lift = THREE.MathUtils.smootherstep(seconds, 22.6, 24.6);
    hoops.position.y = 12 * (1 - lower + lift);
    hoops.visible = lower > lift;
  };
}
