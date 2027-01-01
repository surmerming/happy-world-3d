/* 中心演艺湖水面着色器：流动波光、岸边浪花与花园园区配色变体。 */
import * as THREE from "three";
import { garden } from "../garden";

export interface LakeInfo {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
}

export function createLakeMaterial(lake: LakeInfo) {
  const uniforms = {
    uProbe: { value: null as THREE.CubeTexture | null },
    uReflect: { value: 0 },
    uNight: { value: 0 },
    uPressure: { value: 0 },
    uDucks: {
      value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)),
    },
    uRain: { value: 0 },
    uWarm: { value: 0 },
    uTide: { value: -1 },
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector2(lake.cx, lake.cz) },
    uRadii: { value: new THREE.Vector2(lake.rx * 0.985, lake.rz * 0.985) },
    uShallow: { value: new THREE.Color("#8fe9f3") },
    uDeep: { value: new THREE.Color("#2e9bd4") },
    uFoam: { value: new THREE.Color("#f4fdff") },
    uSun: { value: new THREE.Color("#fff6d8") },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: garden ? { GARDEN: 1 } : {},
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCenter;
      uniform vec2 uRadii;
      varying vec2 vWorld;
      varying float vRad;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xz;
        vRad = length((wp.xz - uCenter) / uRadii);
        wp.y += sin(wp.x * 0.36 + uTime * 1.5) * 0.07 + cos(wp.z * 0.44 - uTime * 1.15) * 0.055;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uCenter;
      uniform vec2 uRadii;
      uniform float uTide;
      uniform vec3 uShallow;
      uniform vec3 uDeep;
      uniform vec3 uFoam;
      uniform vec3 uSun;
      uniform vec4 uDucks[4];
      uniform samplerCube uProbe;
      uniform float uReflect,uNight,uWarm,uRain,uPressure;
      varying vec2 vWorld;
      varying float vRad;
      void main() {
        float r = clamp(vRad, 0.0, 1.0);
        #ifdef GARDEN
        // Use the original local axes and the same shoreline as the terrain lip.
        vec2 uv = (vWorld-uCenter)/uRadii;
        uv*=vec2(1.16,1.13);
        float theta=atan(uv.y,uv.x+.000001);
        float scale=1.+(.2+.048*sin(5.*theta)+.045*cos(3.*theta))*smoothstep(-1.,-.48,sin(theta));
        r=length(uv)/scale;
        float shore = r + .009*sin(vWorld.x*1.4+uTime) + .012*sin(vWorld.y*.84-uTime);
        vec3 col = mix(vec3(.025,.225,.435),vec3(.065,.56,.64),smoothstep(.3,.88,shore));
        col = mix(col,vec3(.56,.85,.76),smoothstep(.83,1.,shore));
        float ripple = 1.-smoothstep(.005,.032,abs(shore-.94-.018*sin(uTime*1.7)));
        col += vec3(.15,.19,.18)*ripple;
        float pulse = 1.-smoothstep(.02,.15,abs(shore-(10.9-uTide)*.65));
        col += vec3(.25,.42,.4)*pulse*smoothstep(9.,9.5,uTide);
        #else
        vec3 col = mix(uShallow, uDeep, smoothstep(0.12, 0.96, r));
        #endif
        // 流动波光
        float w1 = sin(vWorld.x * 0.52 + uTime * 1.15 + sin(vWorld.y * 0.38 - uTime * 0.7) * 2.3);
        float w2 = sin(vWorld.y * 0.62 - uTime * 1.4 + sin(vWorld.x * 0.31 + uTime * 0.6) * 2.1);
        float glint = smoothstep(0.5, 1.0, w1 * w2 * 0.5 + 0.5);
        #ifdef GARDEN
        col += uSun * pow(glint,7.) * .066;
        col = mix(col,uShallow,(1.-smoothstep(.08,.46,r))*.12);
        const float strength=.23;
        #else
        const float strength=.78;
        col += uSun * glint * 0.24;
        // 湖心舞台周围浅色水环
        col = mix(col, uShallow * 1.1, smoothstep(0.46, 0.08, r) * 0.45);
        #endif
        // 岸边浪花
        float ang = atan(vWorld.y - uCenter.y, vWorld.x - uCenter.x);
        float foam = smoothstep(0.84, 0.95, r) * (0.55 + 0.45 * sin(ang * 30.0 + uTime * 2.4));
        col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * strength);
        #ifdef GARDEN
        vec3 eye=normalize(vec3(vWorld.x,-.38,vWorld.y)-cameraPosition);
        // Short wavelets break up reflected light without twisting the skyline.
        vec2 p=vWorld-uCenter;
        float chop=sin(p.y*3.7+uTime*2.3+w1*2.)*cos(p.x*.82+w2+uTime*.7);
        vec3 ray=reflect(eye,normalize(vec3(w1*.022+chop*.012,1.,w2*.018+chop*.026)));
        if(uReflect>0.)col=mix(col,textureCube(uProbe,ray).rgb,uReflect*(.38+.62*pow(1.-abs(eye.y),2.)));
        // Continue the wooden bridge channel into the lake along (1, .3).
        if(vWorld.x < -14. && vWorld.y < -20.){
          vec2 mouth=vWorld-vec2(-28.,-29.8);
          float run=dot(mouth,vec2(.958,.287));
          float crossFlow=dot(mouth,vec2(-.287,.958));
          float spread=3.1+.18*max(run,0.);
          float plume=(1.-smoothstep(1.,13.,run))*
            (1.-smoothstep(.55,1.1,abs(crossFlow+.24*chop)/spread));
          float swift=sin(3.2*run-5.*uTime+.38*crossFlow*crossFlow+w2);
          col=mix(col,vec3(.27,.69,.71)+.035*swift+.04*chop,plume);
          col+=vec3(.23,.27,.27)*plume*smoothstep(.95,1.85,swift+chop);
        }
        // Refracted light on the shallows, strongest inside the foam line.
        float shallows=smoothstep(.45,.79,r)*(1.-smoothstep(.87,1.,r));
        float focus=abs(sin(p.x*1.26+w2*1.6)+cos(p.y*1.45+w1*1.8));
        col+=vec3(.13,.21,.17)*shallows*(1.-smoothstep(.0,.27,focus))*(1.-.8*uRain);
        if(uRain>0.){
          // One staggered impact per cell. Keep the growing circle inside its cell.
          vec2 grid=p*.36;
          grid.x+=sin(floor(grid.y)*7.9)*.47;
          vec2 cell=floor(grid);
          vec2 seed=fract(sin(vec2(dot(cell,vec2(17.1,51.7)),dot(cell,vec2(93.4,7.5))))*4137.3);
          float cycle=uTime*(1.05+.45*seed.y)+seed.x;
          float age=fract(cycle);
          seed=fract(seed+floor(cycle)*vec2(.617,.397));
          float dist=length(fract(grid)-.5-(seed-.5)*.50);
          float ring=1.-smoothstep(.004,.034,abs(dist-.21*age));
          float weight=smoothstep(.0,.12,age)*(1.-smoothstep(.22,.97,age));
          col=mix(col,vec3(.26,.44,.53),.23)+vec3(.29,.39,.44)*ring*weight;
        }
        if(uWarm!=0.){
          // Match the two sun positions used in setupLights.
          vec3 sun=normalize(uWarm>0.?vec3(-218.,106.,84.):vec3(192.,89.,105.));
          vec3 glow=uWarm>0.?vec3(1.,.53,.21):vec3(1.,.78,.57);
          float facing=max(dot(ray,sun),0.);
          float bank=dot(p/uRadii,sun.xz);
          float sky=smoothstep(-.64,.89,bank+.11*w1+.06*chop);
          float path=exp(-12.*pow(abs(bank-.49+chop*.09+w1*.05),2.));
          float sparkle=smoothstep(.32,.88,chop+.27*w2);
          float warm=(uWarm>0.?1.:.68)*(1.-.8*uRain);
          col=mix(col,glow,(.08+.44*sky+.18*facing)*warm);
          col+=glow*warm*(path*(.09+.58*sparkle)+pow(facing,42.)*.85);
        }
        if(uNight>0.){
          col*=vec3(.24,.40,.65);
          // Intersect the reflected sight line with the 69-lamp promenade ellipse.
          vec2 q=p/vec2(44.,26.);
          vec2 dir=ray.xz/vec2(44.,26.);
          float aa=max(dot(dir,dir),.000001), bb=dot(q,dir);
          float travel=(sqrt(max(0.,bb*bb+aa*(1.-dot(q,q))))-bb)/aa;
          vec2 rim=q+dir*max(travel,0.);
          float lamp=atan(rim.y,rim.x+.00001)*69./6.283185;
          float band=abs(fract(lamp+.5+.13*chop)-.5);
          float trail=exp(-abs(travel*ray.y-2.88)*.19)*step(0.,travel);
          float flakes=.22+.78*smoothstep(-.42,.68,chop+.28*w1);
          vec3 gold=mix(vec3(1.,.54,.16),vec3(1.,.86,.52),mod(floor(lamp+.5),2.));
          col+=gold*(.11+.88*exp(-band*band*48.))*trail*flakes;
          // The round stage has a gold trim at (0, .5, -29).
          float stage=length(vWorld-vec2(0.,-29.))+.28*chop;
          col+=vec3(1.,.53,.18)*exp(-abs(stage-5.6)*.7)*(.27+.53*flakes);
        }
        if(uPressure>.05 && (uNight>0. || uTide>=0.)){
          // Same 16 and 28 nozzles, ellipse and colour phase as FountainFx.
          vec2 jet=p/(uRadii/.985);
          float radius=length(jet);
          float count=radius<.585?16.:28.;
          float fraction=radius<.585?.42:.75;
          float angle=floor(atan(jet.y,jet.x+.00001)*count/6.283185+.5)*6.283185/count;
          vec2 nozzle=vec2(cos(angle),sin(angle))*fraction;
          vec2 offset=p-nozzle*(uRadii/.985);
          float pool=exp(-dot(offset,offset)*.16);
          float finale=smoothstep(0.,2.,uTide);
          vec3 tint=.53+.44*cos(vec3(0.,2.1,4.2)+atan(nozzle.y*uRadii.y,nozzle.x*uRadii.x)*2.+uTime*.93);
          vec3 light=mix(vec3(.16,.68,1.),tint,finale);
          float centre=exp(-dot(p,p)*.045);
          col+=(light*pool+centre*vec3(1.,.72,.41))*(.39+.46*finale)*uPressure*(.85+.15*chop);
        }
        // Live xz and heading for the family swimming west of the stage.
        if(abs(vWorld.x+15.)<10. && abs(vWorld.y+7.)<8.){
          float wake=0.;
          for(int i=0;i<4;i++){
            vec2 d=vWorld-uDucks[i].xy;
            vec2 forward=uDucks[i].zw;
            float size=i==0?1.:.57;
            float back=-dot(d,forward)/size;
            float side=abs(dot(d,vec2(forward.y,-forward.x)))/size;
            float crest=side-.29-.38*back+.06*sin(back*5.-uTime*4.);
            float fade=smoothstep(.02,.48,back)*(1.-smoothstep(.6,2.7,back));
            wake+=fade*(1.-smoothstep(.012,.13,abs(crest)));
          }
          col+=vec3(.55,.77,.82)*min(wake,1.)*(1.-uNight*.46);
        }
        #endif
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  return { material, uniforms };
}
