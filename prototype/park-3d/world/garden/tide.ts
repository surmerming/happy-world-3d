import * as THREE from "three";

// Shared by the two buildings, waterfall shader and lake jets. Use elapsed
// wall time so low frame rates don't stretch the twelve-second sequence.
export class TideShow {
  readonly phase = { value: -1 };
  readonly night = { value: 0 };
  private start = -Infinity;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)");

  play() {
    this.start = performance.now();
  }

  update(night: boolean) {
    this.night.value = night ? 1 : 0;
    const now = new Date();
    const hourly =
      now.getMinutes() * 60 + now.getSeconds() + now.getMilliseconds() / 1000;
    const manual = (performance.now() - this.start) / 1000;
    const t = manual < 12 ? manual : hourly;
    this.phase.value = this.reduced.matches || t < 0 || t >= 12 ? -1 : t;
  }

  halo(mesh: THREE.Mesh) {
    const geo = mesh.geometry;
    geo.computeBoundingSphere();
    const sphere = geo.boundingSphere!;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "#fff9d9");
    gradient.addColorStop(0.38, "#ffa353a0");
    gradient.addColorStop(1, "#ff804000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    const material = new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(material);
    halo.position.copy(sphere.center);
    halo.scale.setScalar(5.6 * sphere.radius);
    halo.raycast = () => {};
    const peak = mesh.name.endsWith("Pearl") ? 2.75 : 10.65;
    halo.onBeforeRender = () => {
      const light = Math.max(0, 1 - Math.abs(this.phase.value - peak) / 1.25);
      material.opacity = 0.075 + 0.19 * this.night.value + 0.56 * light;
    };
    mesh.add(halo);
  }

  style(name: string, mat: THREE.MeshStandardMaterial) {
    const pearl = /Pearl|Gem/.test(name);
    if (pearl) mat.color.setHex(0x764159);
    if (name === "Sea") mat.color.setHex(0x434764);
    mat.side = THREE.DoubleSide;
    mat.roughness = pearl ? 0.18 : 0.32;
    mat.metalness = pearl ? 0.12 : 0.055;
    mat.customProgramCacheKey = () => name;
    const effects: Record<string, string> = {
      Scroll: `
        float angle=atan(p.y-51.,p.x+4.);
        float path=mod(6.283185+angle+0.44,6.283185)/6.283185;
        glow+=vec3(.08,.77,1.)*pulse(2.6*(1.-path),.55)*2.;
      `,
      Sea: `
        float ripple=sin(p.x*1.4+p.y*.75+sin(p.x*2.)*.24);
        float shade=.4+.25*cos(1.25664*(p.y-40.))+.14*ripple;
        float gleam=pow(max(0.,ripple),8.)*.18;
        vec3 sea=mix(vec3(.005,.56,.58),vec3(.0,.055,.24),smoothstep(43.,68.,p.y));
        sea=mix(vec3(.72,.31,.074),sea,smoothstep(36.,44.,p.y));
        glow=sea*(.42+shade+night*.18)+vec3(.05,.52,.71)*gleam;
        glow+=vec3(.02,.62,.95)*pulse(1.6+(p.y-52.)*.04,1.);
      `,
      Frame: `glow+=vColor.rgb*(.23+.28*night);`,
      Waves: `
        float u=1.-clamp(abs(p.x)/29.,0.,1.);
        glow+=vec3(.0,.62,1.)*pulse(6.+3.35*u,.86)*1.55;
        glow+=vec3(1.,.48,.09)*pulse(7.+3.35*u,.6);
      `,
      Gate: `glow+=vColor.rgb*(.83+night*.45)+vec3(1.,.5,.09)*pulse(10.45,1.35)*2.;`,
    };
    const fx = pearl
      ? `
      float rim=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),1.7);
      float flash=pulse(${name === "Pearl" ? "2.75" : "10.65"},1.25);
      glow+=mix(vec3(.95,.39,.125),vec3(.31,.39,.98),rim)*(.54+flash*1.8);
      glow+=vec3(.12,.46,.56)*pulse(10.9,.84)*rim;
      glow+=vec3(.17,.085,.34)*(.55+.45*sin(8.*normal.y+normal.x*3.));
      glow+=vec3(1.,.86,.67)*pow(max(0.,dot(normal,normalize(vec3(.39,.47,.8)))),19.)*3.;
    `
      : (effects[name] ?? "");
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.tide = this.phase;
      shader.uniforms.night = this.night;
      shader.vertexShader =
        "varying vec3 tidePos;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntidePos=position;",
        );
      shader.fragmentShader =
        `
        uniform float tide, night;
        varying vec3 tidePos;
        float pulse(float center,float radius){
          return (1.-smoothstep(0.,radius,abs(tide-center)))*smoothstep(0.,.25,tide)*(1.-smoothstep(11.4,12.,tide));
        }
      ` +
        shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          `
        #include <emissivemap_fragment>
        vec3 p=tidePos;
        vec3 glow=vColor.rgb*(.14+.12*night);
        ${fx}
        totalEmissiveRadiance+=glow;
      `,
        );
    };
  }
}
