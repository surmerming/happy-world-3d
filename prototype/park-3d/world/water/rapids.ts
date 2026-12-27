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

const fragmentShader = `
uniform sampler2D waves, tDiffuse;
uniform float time, lengthM, progress, speed;
varying vec2 flow;
varying vec3 world;
varying vec4 mirror;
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
    sky=mix(sky,reflected,.91);
  #endif
  float shade=.74+.23*sin(6.2831853*s*13.+large.b+flow.x*.34);
  vec3 river=mix(vec3(.008,.184,.195),vec3(.054,.48,.396),.42+large.b*.45+small.b*.2+bank*.35);
  vec3 col=mix(river*shade,sky,fresnel);
  col*=1.-.44*bank;
  vec3 light=normalize(vec3(.49,.72,.47));
  float spec=pow(max(dot(normal,normalize(eye+light)),0.),145.);
  col+=vec3(1.,.93,.68)*spec*1.45;
  // Five boats use the same normalized arc-length spacing as the surface.
  float behind=(fract((progress-s)*5.+.5)-.5)*lengthM/5.;
  float rim=length(vec2(flow.x,behind))-3.02;
  float hull=1.-smoothstep(.14,.64,abs(rim+.15));
  float wake=1.-smoothstep(.08,.78,abs(side-2.8-max(0.,behind)*.2+large.b*.69));
  wake*=smoothstep(-.7,1.,behind)*(1.-smoothstep(2.,14.,behind));
  float churn=texture2D(waves,vec2(flow.x*.34,s*49.-time*.55)+large.xy*.21).b;
  float foam=smoothstep(.49,.84,bank*.64+churn*.55+small.b*.23-.18);
  foam+=clamp(speed*.19,0.,1.)*(wake+hull)*smoothstep(.15,.81,churn+small.b*.26);
  col*=1.-.56*(1.-smoothstep(-.2,.6,rim));
  col=mix(col,vec3(.79,.96,.93),clamp(foam,0.,.95));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function rapidsSurface(mesh:T.Mesh, time:{value:number}, ride:boolean) {
  const uniforms={
    time, lengthM:{value:Number(mesh.userData.length)}, progress:{value:0}, speed:{value:0},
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
    mesh.material=mat;
  }
  mat.side=T.DoubleSide;
  mesh.castShadow=false;
  const tex=waveMap();
  mat.uniforms.waves.value=tex;
  mat.addEventListener("dispose",()=>tex.dispose());
  return {mat,dispose:()=>{reflector?.dispose();}};
}

export function cascades(time:{value:number}){
  return new T.ShaderMaterial({uniforms:{time},side:T.DoubleSide,
    vertexShader:`varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 p;uniform float time;
    void main(){
      float x=p.x*6.+p.z*8.;
      float y=p.y+time*7.;
      float strands=sin(x+sin(x*.43+y*.4))+sin(x*3.+y*.58)+.5*sin(4.*y+x*.76);
      float foam=1.-smoothstep(.1,1.6,p.y);
      gl_FragColor=vec4(mix(vec3(.08,.44,.56),vec3(.85,1.,1.),clamp(.54+strands*.18+foam,.0,1.)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
}
