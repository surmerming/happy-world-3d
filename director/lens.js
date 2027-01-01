import * as T from "three";
function title() {
  const el = document.createElement("canvas");
  el.width = 3840;
  el.height = 2160;
  const g = el.getContext("2d");
  g.translate(1920, 985);
  g.textAlign = "center";
  g.lineJoin = "round";
  g.font = '1000 355px "PingFang SC", sans-serif';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate((i - 1.5) * 382, 43 * (i - 1.5) ** 2);
    g.rotate((i - 1.5) * 0.12);
    const ch = "欢乐天地"[i];
    for (const [offset, col, size] of [
      [16, "#164553", 80],
      [0, "#fffae7", 68],
      [0, "#17495b", 27],
      [0, ["#ff8059", "#ffc44a", "#36c6bb", "#ff9261"][i], 13],
    ]) {
      g.strokeStyle = col;
      g.lineWidth = size;
      g.strokeText(ch, 0, offset);
    }
    g.fillStyle = ["#ff8059", "#ffc44a", "#36c6bb", "#ff9261"][i];
    g.fillText(ch, 0, 0);
    g.restore();
  }
  g.fillStyle = "#17495b";
  g.beginPath();
  g.roundRect(-550, 140, 1100, 167, 84);
  g.fill();
  g.strokeStyle = "#fff6dc";
  g.lineWidth = 12;
  g.stroke();
  g.font = "900 98px Arial";
  g.letterSpacing = "14px";
  g.fillStyle = "#fff9dc";
  g.fillText("HAPPY WORLD", 7, 257);
  for (const x of [-485, 485]) {
    g.beginPath();
    g.arc(x, 222, 15, 0, Math.PI * 2);
    g.fillStyle = "#ffc44a";
    g.fill();
  }
  for (const [x, y, b] of [
    [-844, -154, 67],
    [795, -242, 78],
    [902, -112, 32],
    [-709, -335, 31],
  ]) {
    g.beginPath();
    g.moveTo(x, y - b);
    for (let i = 1; i <= 8; i++) {
      let a = (i * Math.PI) / 4,
        d = i % 2 ? b * 0.37 : b;
      g.lineTo(x + Math.sin(a) * d, y - Math.cos(a) * d);
    }
    g.stroke();
    g.fill();
  }
  return new T.CanvasTexture(el);
}
export function lens(renderer, w) {
  const h = (w * 9) / 16;
  const rt = new T.WebGLRenderTarget(w, h, {
    type: T.HalfFloatType,
    depthTexture: new T.DepthTexture(w, h),
    samples: 2,
  });
  const u = {
    frame: { value: rt.texture },
    depth: { value: rt.depthTexture },
    logo: { value: title() },
    time: { value: 0 },
    focus: { value: 1 },
    sharp: { value: false },
    planes: { value: new T.Vector2() },
    reproject: { value: new T.Matrix4() },
  };
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      vertexShader: `
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
 varying vec2 v;
 uniform sampler2D frame,depth,logo;
 uniform float time,focus;
 uniform bool sharp;
 uniform vec2 planes;
 uniform mat4 reproject;
 void main(){
 float z=texture2D(depth,v).r;
 float dist=planes.x*planes.y/mix(planes.y,planes.x,z);
 vec4 old=reproject*vec4(v*2.-1.,z*2.-1.,1.);
 vec2 flow=clamp(v-.5-.5*old.xy/old.w,vec2(-.028),vec2(.028));
 float end=smoothstep(85.,86.5,time);
 float coc=min(.005,abs(1.-focus/dist)*.00095)+end*.00045;
 vec3 col=texture2D(frame,v).rgb;
 if(!sharp){
 col*=2.;
 vec2 spiral=vec2(1.,0.);
 for(int i=0;i<12;i++){
 float q=(float(i)+.5)/12.;
 spiral=mat2(-.737,.676,-.676,-.737)*spiral;
 col+=texture2D(frame,v+spiral*vec2(.5625,1.)*sqrt(q)*coc+flow*(q-.5)*.39).rgb;
 }
 col/=14.;
 }
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 vec3 rgb=gl_FragColor.rgb;
 rgb=(rgb-.45)*1.065+.45;
 rgb*=1.-.36*dot(v-.5,v-.5);
 rgb*=1.-end*.19;
 vec4 ink=texture2D(logo,(v-.5)*(1.+.1*(1.-end))+.5);
 gl_FragColor=vec4(mix(rgb,ink.rgb,ink.a*end)*smoothstep(0.,.85,time),1.);
 }`,
    }),
  );
  const cam = new T.Camera(),
    last = new T.Matrix4();
  return (scene, c, t, f, cut, sharp) => {
    u.sharp.value = sharp;
    renderer.setRenderTarget(rt);
    renderer.render(scene, c);
    renderer.setRenderTarget(null);
    u.time.value = t;
    u.focus.value = f;
    u.planes.value.set(c.near, c.far);
    const now = new T.Matrix4().multiplyMatrices(
      c.projectionMatrix,
      c.matrixWorldInverse,
    );
    if (cut) last.copy(now);
    u.reproject.value.copy(last).multiply(now.clone().invert());
    last.copy(now);
    renderer.render(quad, cam);
  };
}
