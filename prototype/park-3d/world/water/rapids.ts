import * as T from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { quality } from "../../core/quality";

// Periodic height field and its two derivatives. Mip levels keep the glints
// stable at glancing angles and in the much smaller park overview.
function waveMap() {
  const n = 256, field = new Float32Array(n*n);
  let seed = 721;
  for (let k=4; k<=128; k*=2) {
    const grid = Float32Array.from({length:k*k},()=> (seed=seed*16807%2147483647)/2147483647-.5);
    const at=(x:number,y:number)=>grid[(y%k)*k+x%k];
    for(let i=0;i<field.length;i++) {
      const x=(i%n)*k/n,y=Math.floor(i/n)*k/n;
      const a=Math.floor(x),b=Math.floor(y);
      const u=T.MathUtils.smoothstep(x-a,0,1), v=T.MathUtils.smoothstep(y-b,0,1);
      field[i]+=T.MathUtils.lerp(T.MathUtils.lerp(at(a,b),at(a+1,b),u),T.MathUtils.lerp(at(a,b+1),at(a+1,b+1),u),v)*Math.pow(4/k,.63);
    }
  }
  const pixels=new Uint8ClampedArray(n*n*4);
  const f=(x:number,y:number)=>field[((y+n)%n)*n+(x+n)%n];
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    pixels.set([128+880*(f(x+1,y)-f(x-1,y)),128+880*(f(x,y+1)-f(x,y-1)),128+184*f(x,y),255],(y*n+x)*4);
  }
  const tex = new T.DataTexture(new Uint8Array(pixels.buffer),n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}

const vertexShader = `
uniform float time, lengthM;
uniform mat4 textureMatrix;
varying vec2 flow;
varying vec3 world;
varying vec4 mirror;
void main(){
  flow=vec2((uv.x-.5)*12.72,uv.y*16.);
  float phase=6.2831853*flow.y/lengthM;
  vec3 p=position;
  float h=.045*sin(phase*57.-time*3.2+flow.x*.68)+.032*sin(phase*93.-time*5.6-flow.x*1.3);
  #ifdef MIRROR
    p.z+=h;
    mirror=textureMatrix*vec4(position,1.);
  #else
    p.y+=h;
  #endif
  world=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;

// Both water meshes overlap in the runout. Sample the same world-space
// ripples there even when their different wave heights swap depth order.
const poolBlend = `
vec3 joinPool(vec3 color, vec2 xz){
  if(xz.x < -77. || xz.x > -61. || abs(xz.y+25.)>11.)return color;
  float weight=smoothstep(-77.,-73.,xz.x)*(1.-smoothstep(-67.,-61.,xz.x))
    *(1.-smoothstep(5.,11.,abs(xz.y+25.)));
  vec2 p=xz*.15-vec2(.09,.15)*time;
  vec3 n=texture2D(waves,p).rgb-.5;
  float froth=texture2D(waves,p*2.6+n.xy*.23).b;
  vec3 water=vec3(.35,.68,.69)+.16*n.b+.045*n.r;
  water+=vec3(.36,.31,.31)*smoothstep(.61,.91,froth+n.b*.41);
  return mix(color,water,weight);
}`;

const fragmentShader = `
uniform sampler2D waves, tDiffuse;
uniform float time, lengthM, progress, speed, boats[5], wakeSpeeds[5];
varying vec2 flow;
varying vec3 world;
varying vec4 mirror;
#ifdef PARK
uniform float night;
${poolBlend}
#endif
void main(){
  float side=abs(flow.x);
  float s=flow.y/lengthM;
  float bank=smoothstep(3.25,6.25,side);
  vec2 uv=vec2(flow.x*.115, s*24.-time*.172);
  vec3 large=texture2D(waves,uv).xyz-.5;
  vec3 small=texture2D(waves,uv*vec2(3.5,5.)+large.xy*.065+vec2(.063,-.33)*time).xyz-.5;
  vec2 slope=large.xy*.38+small.xy*.19;
  vec3 eye=normalize(cameraPosition-world);
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  float fresnel=.115+.71*pow(1.-max(0.,dot(normal,eye)),3.);
  vec3 sky=vec3(.42,.72,.79);
  #ifdef MIRROR
    vec2 coord=mirror.xy/mirror.w;
    vec3 reflected=texture2D(tDiffuse,clamp(coord+slope*vec2(.085,.16),.002,.998)).rgb;
    sky=mix(sky,reflected,.91*(1.-smoothstep(0.,1.,world.y)));
  #endif
  float shade=.74+.23*sin(6.2831853*s*13.+large.b+flow.x*.34);
  vec3 river=mix(vec3(.008,.184,.195),vec3(.054,.48,.396),.42+large.b*.45+small.b*.2+bank*.35);
  vec3 col=mix(river*shade,sky,fresnel);
  col*=1.-.44*bank;
  vec3 light=normalize(vec3(.49,.72,.47));
  float spec=pow(max(dot(normal,normalize(eye+light)),0.),145.);
  col+=vec3(1.,.93,.68)*spec*1.45;
  #ifdef PARK
    float behind=lengthM, wakeSpeed=0.;
    for(int i=0;i<5;i++){
      float d=(fract(boats[i]-s+.5)-.5)*lengthM;
      if(abs(d)<abs(behind)){ behind=d; wakeSpeed=wakeSpeeds[i]; }
    }
  #else
    float wakeSpeed=speed;
    float behind=(fract((progress-s)*5.+.5)-.5)*lengthM/5.;
  #endif
  float rim=length(vec2(flow.x,behind))-3.02;
  float hull=1.-smoothstep(.14,.64,abs(rim+.15));
  #ifdef PARK
    float rush=smoothstep(5.6,15.6,wakeSpeed);
    float extent=mix(11.,20.,rush);
    float opening=mix(.23,.14,rush);
    float strength=min(wakeSpeed*.14,1.);
  #else
    float extent=14., opening=.2, strength=clamp(wakeSpeed*.19,0.,1.);
  #endif
  float wake=1.-smoothstep(.08,.78,abs(side-2.8-max(0.,behind)*opening+large.b*.69));
  wake*=smoothstep(-.7,1.,behind)*(1.-smoothstep(2.,extent,behind));
  float churn=texture2D(waves,vec2(flow.x*.34,s*49.-time*.55)+large.xy*.21).b;
  float foam=smoothstep(.49,.84,bank*.64+churn*.55+small.b*.23-.18);
  // Arc metres from the crest. On the first hairpin the outer bank
  // is on the negative side of Flow, then the river bends back twice.
  float reach=smoothstep(62.,78.,flow.y)*(1.-smoothstep(235.,250.,flow.y));
  if(reach>0. && side>3.25){
    float bend=flow.x<0. ? 1.-smoothstep(4.,20.,abs(flow.y-109.))
      : 1.-smoothstep(5.,23.,min(abs(flow.y-146.),abs(flow.y-207.)));
    float edge=side+.52*large.b+.26*small.b+.42*bend;
    float lace=smoothstep(3.7,5.3,edge)*smoothstep(.47,.77,churn+.42*small.b);
    float line=1.-smoothstep(.03,.26,abs(edge-5.04-.28*churn));
    foam=mix(foam,foam*.62+lace*.74+line*.54*smoothstep(.25,.68,churn),reach);
  }
  // Side cascades at rows 161, 264 and 337 of rapids.py's 528-row loop.
  float impact=0.;
  if(flow.x>2.5 && reach>0.){
    float dz=min(abs(flow.y-72.46),min(abs(flow.y-142.57),abs(flow.y-198.60)));
    float r=length(vec2((flow.x-5.15)*1.45,dz*.76))+.42*large.b;
    impact=1.-smoothstep(1.35,3.45,r);
    float surge=.5+.5*sin(8.*r-5.*time+small.b);
    foam+=impact*(.24+.66*churn+.44*surge);
  }
  float runout=1.-smoothstep(3.,13.,abs(flow.y-49.));
  foam+=runout*smoothstep(.32,.76,churn+large.b*.43);
  float toCrest=lengthM-flow.y;
  float lift=smoothstep(8.,13.,toCrest)*(1.-smoothstep(55.,62.,toCrest));
  foam+=(1.-.75*lift)*smoothstep(1.,15.,world.y)*smoothstep(.47,.78,churn+small.b*.42);
  foam+=strength*(wake+hull)*smoothstep(.15,.81,churn+small.b*.26);
  col*=1.-.56*(1.-smoothstep(-.2,.6,rim));
  col=mix(col,vec3(.79,.96,.93),clamp(foam,0.,.95));
  float intake=1.-smoothstep(1.,5.,abs(toCrest-66.));
  float release=1.-smoothstep(1.,4.,abs(toCrest-10.));
  col=mix(col,vec3(.82,.98,1.),(intake+release)*smoothstep(.42,.79,churn+.18*small.b));
  // Stagger the two banks in moving cells. The leaf stays inside its
  // cell even while turning, so there is no wrap at the cell boundary.
  if(reach>0. && side>3. && side<5.35){
    float drift=flow.y-time*.84+sign(flow.x)*23.;
    float cell=floor(drift/LEAF_SPACING);
    float seed=fract(sin(cell*32.17)*735.3);
    vec2 q=vec2(side-3.66-.94*seed-.14*sin(time+cell),
                drift-(cell+.25+.5*fract(seed*17.))*LEAF_SPACING);
    float a=cell*2.4+.74*sin(time*.82+cell);
    q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
    q/=vec2(.29,.145)*(.78+.42*fract(seed*23.));
    float width=1.-q.x*q.x;
    float blade=width-abs(q.y);
    float cover=smoothstep(-.12,.14,blade);
    vec3 leaf=mix(vec3(.39,.59,.045),vec3(.98,.32,.024),seed);
    leaf*=.79+.21*step(0.,q.y);
    leaf+=vec3(.24,.22,.06)*(1.-smoothstep(.03,.14,abs(q.y)));
    col=mix(col,leaf,cover*reach*(1.-impact)*(1.-smoothstep(26.,56.,distance(cameraPosition,world))));
  }
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef PARK
    gl_FragColor.rgb=joinPool(gl_FragColor.rgb,world.xz)*mix(vec3(1.),vec3(.24,.40,.65),night);
  #endif
}`;

export function rapidsSurface(mesh:T.Mesh, time:{value:number}, ride:boolean) {
  const uniforms={
    time, night:{value:0}, boats:{value:new Float32Array(5)}, wakeSpeeds:{value:new Float32Array(5)}, lengthM:{value:Number(mesh.userData.length)}, progress:{value:0}, speed:{value:0},
    waves:{value:null as T.Texture|null}, tDiffuse:{value:null}, color:{value:new T.Color()}, textureMatrix:{value:new T.Matrix4()},
  };
  let reflector:Reflector|undefined;
  let mat:T.ShaderMaterial;
  if(ride && quality!=="low") {
    // Reflector expects its local +Z axis to be the plane normal.
    const geometry=mesh.geometry.clone();
    geometry.computeBoundingBox();
    const y=geometry.boundingBox!.min.y;
    geometry.translate(0,-y,0).rotateX(Math.PI/2);
    const res=quality==="high"?512:320;
    reflector=new Reflector(geometry,{textureWidth:res,textureHeight:res,multisample:0,clipBias:.002,
      shader:{uniforms,vertexShader,fragmentShader}});
    reflector.rotation.x=-Math.PI/2;
    reflector.position.y=y;
    reflector.name="RapidsReflection";
    mesh.visible=false;
    mesh.parent!.add(reflector);
    mat=reflector.material as T.ShaderMaterial;
    mat.defines={MIRROR:1};
    mat.uniforms.time=time;
  } else {
    mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader});
    if (!ride) mat.defines={PARK:1};
    mesh.material=mat;
  }
  mat.defines.LEAF_SPACING=quality==="low" ? "7.0" : quality==="medium" ? "5.0" : "3.8";
  mat.side=T.DoubleSide;
  mesh.castShadow=false;
  const tex=waveMap();
  mat.uniforms.waves.value=tex;
  mat.addEventListener("dispose",()=>tex.dispose());
  return {mat,dispose:()=>{reflector?.dispose();}};
}

export function cascades(time:{value:number}, night={value:0}){
  return new T.ShaderMaterial({uniforms:{time,night},side:T.DoubleSide,
    vertexShader:`varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float time,night;
    void main(){
      float x=p.x*6.+p.z*8.;
      float y=p.y+time*7.;
      float strands=sin(x+sin(x*.43+y*.4))+sin(x*3.+y*.58)+.5*sin(4.*y+x*.76);
      float foam=(1.-smoothstep(-.3,1.6,p.y))*(.55+.21*sin(y*4.+x));
      gl_FragColor=vec4(mix(vec3(.08,.44,.56),vec3(.85,1.,1.),clamp(.54+strands*.18+foam,.0,1.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb*=mix(vec3(1.),vec3(.24,.40,.65),night);
    }`});
}

// The two open channels use distance from their own source, without boat wakes.
export function meltwater(time: { value: number }, night: { value: number }) {
  const waves = waveMap();
  const material = new T.ShaderMaterial({
    uniforms: { time, night, waves: { value: waves } },
    side: T.DoubleSide,
    vertexShader: `
      uniform float time;
      varying vec2 flow;
      varying vec2 creekXZ;
      varying float lakeRadius;
      varying float height;
      varying float confluence;
      void main() {
        flow = vec2(uv.x*2.-1.,uv.y*8.);
        vec3 p=position;
        creekXZ=p.xz;
        lakeRadius=length((p.xz-vec2(0.,-12.))/vec2(37.43,22.655));
        height=p.y;
        confluence=smoothstep(-71.,-64.,p.x)*(1.-smoothstep(-33.,-25.,p.x));
        // Dip the outfall below the animated lake instead of ending on a flat edge.
        p.y-=.24*smoothstep(-30.,-24.,p.x);
        // The glacial pool cap is at .74. Keep the first rows under it.
        p.y-=.13*smoothstep(54.,58.,-p.z);
        p.y+=.026*sin(flow.y*2.8-time*4.6+flow.x*2.)+.017*cos(flow.y*4.-time*6.-flow.x);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      uniform float time,night;
      ${poolBlend}
      varying vec2 flow;
      varying vec2 creekXZ;
      varying float lakeRadius;
      varying float height;
      varying float confluence;
      void main() {
        vec2 p=vec2(flow.x*.85,flow.y*.12-time*.19);
        p=mat2(.8,.6,-.6,.8)*p;
        p+=.095*texture2D(waves,p*1.7).rg;
        vec3 wave=texture2D(waves,p).rgb-.5;
        float streak=texture2D(waves,p*vec2(3.,1.8)+wave.xy*.15).b;
        float ripple=texture2D(waves,p*vec2(1.8,4.3)+wave.xy*.12).b;
        float bank=smoothstep(.60,1.,abs(flow.x));
        float riffle=1.-smoothstep(.06,.32,abs(height+.04));
        float ice=smoothstep(.25,.68,height);
        vec3 water=mix(vec3(.035,.32,.32),vec3(.09,.52,.64),smoothstep(-.38,.6,height));
        water*=1.+.25*wave.b-.35*bank;
        float foam=smoothstep(.54,.84,streak*.53+ripple*.47+bank*.19+riffle*.28);
        foam*=confluence*(.18+.38*bank+.56*riffle);
        water=mix(vec3(.12,.41,.42)+wave.b*.14,water,confluence);
        water=mix(water,vec3(.016,.32,.43)+wave.b*.11,ice);
        vec3 col=mix(water,vec3(.8,.99,1.),foam*.92);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float edge=smoothstep(.96,1.19,lakeRadius+wave.b*.06);
        gl_FragColor.rgb=mix(vec3(.27,.69,.71)+ripple*.055,gl_FragColor.rgb,edge);
        gl_FragColor.rgb=joinPool(gl_FragColor.rgb,creekXZ);
        gl_FragColor.rgb*=mix(vec3(1.),vec3(.24,.40,.65),night);
      }`,
  });
  material.addEventListener("dispose", () => waves.dispose());
  return material;
}
