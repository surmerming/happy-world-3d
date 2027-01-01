import * as THREE from "three";

export interface FountainJet {
  base: [number, number, number];
  count: number;
  vy: number;
  vx?: number;
  vz?: number;
  spread?: number;
  radius?: number;
  /** A timed impact instead of a continuous nozzle. */
  at?: number;
}

const common = `
  attribute vec3 source, velocity;
  attribute vec4 params;
  uniform float clock, power, fall;
  #ifdef DREAM_LAKE
    uniform vec2 lakeCentre;
    varying vec3 tint;
  #endif
  varying vec2 v;
  varying float alpha, seed;
  vec2 dir(float a) { return vec2(cos(a),sin(a)); }
  void main(){
    v=uv*2.-1.;
    float age=clock-params.w;
    float width=params.x;
    seed=params.z;
    float pressure=power;
    #ifndef IMPACT
      pressure*=1.+.036*sin(clock*2.7+source.x+source.z);
    #endif
    vec3 speed=velocity*pressure;
    #ifdef DREAM_LAKE
      vec2 radial=source.xz-lakeCentre;
      if(length(radial)>1.){
        float a=atan(radial.y,radial.x);
        float fan=.5+.5*sin(clock*.38);
        float wave=.5+.5*sin(a*4.-clock*2.);
        speed.y*=.64+.42*wave;
        speed.xz+=vec2(-sin(a),cos(a))*mix(1.9,3.7*cos(a*3.),fan);
        tint=.53+.44*cos(vec3(0.,2.1,4.2)+a*2.+clock*.93);
      }else tint=vec3(1.,.72,.41);
    #endif
    float duration=(speed.y+sqrt(speed.y*speed.y+19.6*fall))/9.8;
    alpha=1.;
    vec3 p=source;
    #ifdef IMPACT
      if(age<0. || age>1.65){gl_Position=vec4(2.,2.,2.,1.);return;}
    #endif
`;

// A camera-facing strip follows the jet up to the point where it breaks into spray.
const stream = `
    float u=uv.y;
    float t=speed.y*u/9.8;
    p+=speed*t;
    p.y-=4.9*t*t;
    float wave=sin(38.*u-clock*15.+seed)+.5*sin(73.*u-clock*23.);
    p.xz+=dir(seed+u*9.)*wave*width*u*.52;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec2 tangent=(modelViewMatrix*vec4(speed-vec3(0.,9.8*t,0.),0.)).xy;
    vec2 side=normalize(vec2(tangent.y,-tangent.x)+vec2(.0001));
    // Keep distant jets at least a couple of pixels wide in the park overview.
    float visibleWidth=max(width,.0036*abs((projectionMatrix*eye).w)/projectionMatrix[1][1]);
    eye.xy+=side*v.x*visibleWidth*(.84+u*u*1.7+.12*wave);
    alpha=(1.-smoothstep(.48,1.,u))*(.91+.08*wave);
    gl_Position=projectionMatrix*eye;
  }`;

const droplets = `
    float a=seed*6.283185;
    float rnd=fract(seed*137.53);
    float size=width*(.18+.57*rnd);
    #ifdef IMPACT
      float t=max(0.,age-.09*fract(seed*31.));
      speed.xz=dir(a)*(.6+1.9*fract(seed*43.))*params.y;
      speed.y*=.32+.76*fract(seed*81.);
      p.xz+=dir(a)*.24;
      alpha=smoothstep(0.,.04,t)*(1.-smoothstep(.65,1.,t*4.9/speed.y));
    #else
      // Phase is independent of pressure so changing the height does not rewind droplets.
      float phase=fract(clock*4.9/velocity.y+seed*61.);
      speed.y*=.86+.24*fract(seed*73.);
      speed.xz+=dir(a)*params.y*(.2+.8*fract(seed*17.));
      float t=phase*(speed.y+sqrt(speed.y*speed.y+19.6*fall))/9.8;
      alpha=smoothstep(.03,.35,phase);
    #endif
    p+=speed*t;
    p.y-=4.9*t*t;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    vec2 vel=(modelViewMatrix*vec4(speed-vec3(0.,9.8*t,0.),0.)).xy;
    vec2 axis=normalize(vel+vec2(.0001));
    float mist=step(.85,rnd);
    size*=1.+mist*2.8;
    eye.xy+=size*(v.x*vec2(axis.y,-axis.x)+v.y*axis*(1.+min(2.,length(vel)*.18)*(1.-mist)));
    gl_Position=projectionMatrix*eye;
  }`;

// The first half-second forms a broken crown, then the foam travels out in rings.
const foam = `
    #ifdef IMPACT
      float life=age/1.65;
      float radius=(.29+2.1*sqrt(life))*params.y;
      alpha=1.-smoothstep(.22,1.,life);
    #else
      p+=speed*duration;
      p.y=source.y-fall;
      float radius=width*7.+duration*params.y*.75;
    #endif
    p.xz+=v*radius;
    p.y+=.068;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

const crown = `
    float a=uv.x*6.283185;
    float t=min(1.,age/.64);
    float crest=.62+.22*sin(9.*a+seed)+.14*sin(17.*a)+.1*sin(27.*a+seed);
    p.xz+=dir(a)*(.24+params.y*(t+.28*uv.y*crest));
    p.y+=uv.y*crest*params.y*4.*t*(1.-t);
    alpha=1.-smoothstep(.24,.64,age);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;

const fragments = {
  stream: `
    float edge=abs(v.x);
    float shine=exp(-90.*pow(abs(v.x+.48),2.))+.5*smoothstep(.52,.94,edge);
    col=mix(vec3(.24,.78,.99),vec3(1.),.38+.55*shine);
    opacity*=1.-smoothstep(.74,1.,edge);`,
  droplets: `
    float d=length(v);
    float mist=step(.85,fract(seed*137.53));
    opacity*=mix(.94*(1.-smoothstep(.5,1.,d)),.18*max(0.,1.-d),mist);
    col=mix(vec3(.55,.88,1.),vec3(1.),smoothstep(-.6,.6,v.y));`,
  foam: `
    float r=length(v);
    float a=atan(v.y,v.x);
    float noise=.026*sin(a*11.+clock*4.)+.014*sin(a*19.-clock*5.);
    float d=r+noise;
    #ifdef IMPACT
      float front=.89;
      float strength=1.;
    #else
      float cycle=fract(clock*.87+seed);
      float front=.51+.43*cycle;
      float strength=.74*smoothstep(0.,.17,cycle)*(1.-smoothstep(.55,1.,cycle));
    #endif
    float wave=abs(d-front);
    float inner=abs(d-front*.73);
    opacity*=strength*(.76*(1.-smoothstep(.012,.052,wave))+.4*(1.-smoothstep(.01,.043,inner)))
        +(.34+.18*sin(38.*d+clock*9.))*(1.-smoothstep(.18,.71,r));
    col=vec3(.68,.95,1.);`,
  crown: `
    col=mix(vec3(.25,.81,1.),vec3(1.),smoothstep(-.3,.87,v.y));
    opacity*=.43+.5*smoothstep(.54,.95,v.y);`,
};

export class FountainFx {
  readonly root = new THREE.Group();
  power = 1;
  private readonly intervals: [number, number][];
  private readonly uniforms = {
    clock: { value: 0 },
    power: { value: 1 },
    fall: { value: 0 },
    lakeCentre: { value: new THREE.Vector2() },
    showLight: { value: 0 },
  };

  constructor(
    parent: THREE.Object3D,
    jets: FountainJet[],
    opts: { size?: number; impact?: boolean; centre?: THREE.Vector2 } = {},
  ) {
    if (opts.centre) this.uniforms.lakeCentre.value.copy(opts.centre);
    this.intervals = opts.impact
      ? jets.map((j) => [j.at ?? 0, (j.at ?? 0) + 1.65])
      : [];
    this.root.name = opts.impact ? "WaterImpacts" : "FountainStreams";
    const layer = (
      kind: keyof typeof fragments,
      vertex: string,
      nx = 1,
      ny = 1,
    ) => {
      const plane = new THREE.PlaneGeometry(2, 2, nx, ny);
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.index = plane.index;
      geometry.setAttribute("position", plane.attributes.position);
      geometry.setAttribute("uv", plane.attributes.uv);
      const sources: number[] = [],
        velocities: number[] = [],
        params: number[] = [];
      for (const [i, j] of jets.entries()) {
        const count = kind === "droplets" ? j.count : 1;
        for (let k = 0; k < count; k++) {
          sources.push(...j.base);
          velocities.push(j.vx ?? 0, j.vy, j.vz ?? 0);
          params.push(
            j.radius ?? (opts.size ?? 0.5) * 0.19,
            j.spread ?? 0.42,
            ((k + 1) * 0.618034 + i * 0.38129) % 1,
            j.at ?? 0,
          );
        }
      }
      geometry.instanceCount = params.length / 4;
      for (const [key, data, n] of [
        ["source", sources, 3],
        ["velocity", velocities, 3],
        ["params", params, 4],
      ] as const)
        geometry.setAttribute(
          key,
          new THREE.InstancedBufferAttribute(new Float32Array(data), n),
        );
      const material = new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        defines: opts.impact
          ? { IMPACT: 1 }
          : opts.centre
            ? { DREAM_LAKE: 1 }
            : {},
        vertexShader: common + vertex,
        fragmentShader: `
          uniform float clock;
          #ifdef DREAM_LAKE
            uniform float showLight;
            varying vec3 tint;
          #endif
          varying vec2 v;
          varying float alpha, seed;
          void main(){
            vec3 col;
            float opacity=alpha;
            ${fragments[kind]}
            #ifdef DREAM_LAKE
              col=mix(col,tint,showLight*.86);
            #endif
            gl_FragColor=vec4(col,opacity);
            #include <colorspace_fragment>
          }`,
      });
      material.forceSinglePass = true;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = kind === "foam" ? 4 : kind === "droplets" ? 6 : 5;
      this.root.add(mesh);
    };
    layer("foam", foam);
    if (opts.impact) layer("crown", crown, 72);
    else layer("stream", stream, 1, 38);
    layer("droplets", droplets);
    parent.add(this.root);
  }

  update(time: number, fall = 0, light = 0) {
    this.uniforms.showLight.value = light;
    this.uniforms.clock.value = time;
    this.uniforms.power.value = this.power;
    this.uniforms.fall.value = fall;
    this.root.visible =
      this.power > 0.05 &&
      (!this.intervals.length ||
        this.intervals.some(([from, to]) => time >= from && time <= to));
  }

  dispose() {
    this.root.removeFromParent();
    for (const obj of this.root.children)
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
  }
}
