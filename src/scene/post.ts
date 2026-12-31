// From the lit scene to the picture: the short depth of a lens close to a small thing, a little bloom from
// lamps and glaze, and the grade.
import { DepthTexture, HalfFloatType, LinearFilter, Mesh, NoBlending, NearestFilter, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, UnsignedIntType, Vector2, WebGLRenderTarget, type PerspectiveCamera, type WebGLRenderer } from "three";

const VERT = "out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";
const COMMON = /* glsl */ `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor, tDepth; uniform vec2 px; uniform float near, far, focus, blur;
float lin(float d){ return near*far/(far-d*(far-near)); }
float coc(float d){ float z=lin(d), k=(z-focus)/z*blur; k-=clamp(k,-.05,.05); return clamp(k<0.?k*.42:k, -1., 1.); }`;
/** Half size: colour, and in alpha the signed circle of confusion. */
const PRE = `${COMMON} void main(){ vec3 c=vec3(0.); float w=0., near1=9., far1=-9.; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(i&1,i>>1)-.5)*px; vec3 s=min(texture(tColor,u).rgb,vec3(14.)); float k=coc(texture(tDepth,u).r), q=1./(1.+max(s.r,max(s.g,s.b))); c+=s*q; w+=q; near1=min(near1,k); far1=max(far1,k);} o=vec4(c/w, abs(near1)>abs(far1)?near1:far1); }`;
const GATHER = `${COMMON} uniform float radius; float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){ vec4 c=texture(tColor,vUv); vec3 sum=c.rgb; float n=1., fore=0.; float a=0.;
 for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.6)/float(TAPS)); float t=float(i)*2.399963+a; vec4 s=texture(tColor,vUv+vec2(cos(t),sin(t))*r*radius*px);
  float mine=abs(c.a), k=abs(s.a); float reach=s.a<0. ? k : min(k, s.a<c.a-.03 ? k : max(mine,.0001)); float w=smoothstep(r-.12,r+.04,reach); float hi=1.+max(0.,max(s.r,max(s.g,s.b))-1.)*.35; sum+=s.rgb*w*hi; n+=w*hi; if(s.a<0.) fore+=w; }
 float near2=clamp(fore/float(TAPS)*3.2-.05,0.,1.); o=vec4(sum/n, max(smoothstep(.02,.16,abs(c.a)), c.a<.0?near2:near2)); }`;
/** The turned sample pattern leaves a grain; four neighbours take it out. */
const CALM = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor; uniform vec2 px; void main(){ vec4 c=texture(tColor,vUv), s=c; float n=1.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ if(x==0&&y==0) continue; vec4 q=texture(tColor,vUv+vec2(x,y)*px*(.75+1.25*c.a)); float w=1./(1.+4.*abs(q.a-c.a)); s+=q*w; n+=w; } o=s/n; }`;
const DOWN = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor; uniform vec2 px; uniform float cut; void main(){ vec3 a=texture(tColor,vUv+px*vec2(-1.,-1.)).rgb,b=texture(tColor,vUv+px*vec2(1.,-1.)).rgb,c=texture(tColor,vUv+px*vec2(-1.,1.)).rgb,d=texture(tColor,vUv+px*vec2(1.,1.)).rgb,e=texture(tColor,vUv).rgb; vec3 s=min((a+b+c+d)*.2+e*.2,vec3(12.)); if(cut>0.){ float l=max(s.r,max(s.g,s.b)); s*=smoothstep(cut,cut*3.,l);} o=vec4(s,1.); }`;
const UP = `precision highp float; in vec2 vUv; out vec4 o; uniform sampler2D tColor; uniform vec2 px; void main(){ vec3 s=vec3(0.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); s+=texture(tColor,vUv+vec2(x,y)*px).rgb*w; } o=vec4(s/16.,1.); }`;
const FINAL = `${COMMON} uniform sampler2D tSoft, tBloom; uniform float bloom, time, vignette, exposure, aspect;
vec3 agx(vec3 v){ const mat3 m=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104); v=m*v; v=clamp(log2(max(v,1e-10)),-12.47393,4.026069); v=(v+12.47393)/(16.5); vec3 x2=v*v,x4=x2*x2; return 15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232; }
vec3 agxOut(vec3 v){ const mat3 m=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116); return pow(max(m*v,0.),vec3(2.2)); }
void main(){ vec4 s=texture(tSoft,vUv); vec3 c=mix(texture(tColor,vUv).rgb,s.rgb,s.a); vec3 b=texture(tBloom,vUv).rgb; c=mix(c,b,bloom)+b*bloom*.6; vec2 q=(vUv-.5)*vec2(min(aspect,1.3),1.); c*=mix(1.,smoothstep(1.05,.22,length(q)),vignette); c*=exposure;
 vec3 v=agx(c); float l=dot(v,vec3(.2126,.7152,.0722)); v=pow(max(v,0.),vec3(1.30)); l=dot(v,vec3(.2126,.7152,.0722)); v=l+1.14*(v-l); v=mix(v,v*vec3(1.02,.995,.95)+vec3(-.004,.000,.012),.7); c=agxOut(v);
 c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); float g=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453); c+=(g-.5)*.012; o=vec4(c,1.); }`;

const rt = (type = HalfFloatType) => new WebGLRenderTarget(4, 4, { type, format: RGBAFormat, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });

export class Lens {
  /** Distance of what is sharp, and how much the rest is not. */
  focus = 8;
  blur = 3.4;
  exposure = 1;
  bloom = 0.05;
  vignette = 0.62;
  private main: WebGLRenderTarget;
  private half = rt();
  private soft = rt();
  private calm = rt();
  private mips = [0, 1, 2, 3, 4].map(() => rt());
  private ups = [0, 1, 2, 3].map(() => rt());
  private scene = new Scene();
  private cam = new OrthographicCamera();
  private quad = new Mesh(new PlaneGeometry(2, 2));
  private mats: Record<string, ShaderMaterial>;
  private h = 1;

  private gl: WebGLRenderer;
  constructor(gl: WebGLRenderer, taps: number, samples: number) {
    this.gl = gl;
    this.main = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples, minFilter: LinearFilter, magFilter: LinearFilter });
    this.main.depthTexture = new DepthTexture(4, 4, UnsignedIntType);
    this.main.depthTexture.minFilter = this.main.depthTexture.magFilter = NearestFilter;
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const mat = (fragmentShader: string, names: string, defines = {}) => {
      const head = Object.entries(defines).map(([k, v]) => `#define ${k} ${v}\n`).join("");
      return new ShaderMaterial({ glslVersion: "300 es", vertexShader: VERT, fragmentShader: head + fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending, uniforms: Object.fromEntries(names.split(" ").map((n) => [n, { value: n === "px" ? new Vector2() : 0 }])) });
    };
    const lens = "tColor tDepth px near far focus blur";
    this.mats = { pre: mat(PRE, lens), gather: mat(GATHER, `${lens} radius`, { TAPS: taps }), calm: mat(CALM, "tColor px"), down: mat(DOWN, "tColor px cut"), up: mat(UP, "tColor px"), final: mat(FINAL, `${lens} tSoft tBloom bloom time vignette exposure aspect`) };
  }
  resize(w: number, h: number) {
    this.main.setSize(w, h);
    this.half.setSize(w >> 1, h >> 1);
    this.soft.setSize(w >> 1, h >> 1);
    this.calm.setSize(w >> 1, h >> 1);
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
    this.ups.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
    this.h = h;
  }
  private pass(name: string, to: WebGLRenderTarget | null, set: Record<string, unknown>) {
    const m = this.mats[name];
    for (const [k, v] of Object.entries(set)) m.uniforms[k].value = v;
    this.quad.material = m as never;
    this.gl.setRenderTarget(to);
    this.gl.render(this.scene, this.cam);
  }
  render(scene: Scene, camera: PerspectiveCamera, time: number) {
    const { gl, main } = this;
    gl.setRenderTarget(main);
    gl.clear();
    gl.render(scene, camera);
    const px = (t: WebGLRenderTarget) => new Vector2(1 / t.width, 1 / t.height);
    const lens = { tDepth: main.depthTexture, near: camera.near, far: camera.far, focus: this.focus, blur: this.blur };
    this.pass("pre", this.half, { ...lens, tColor: main.texture, px: px(main) });
    this.pass("gather", this.soft, { ...lens, tColor: this.half.texture, px: px(this.half), radius: this.h * 0.0105 });
    this.pass("calm", this.calm, { tColor: this.soft.texture, px: px(this.soft) });
    this.mips.forEach((m, i) => this.pass("down", m, { tColor: i ? this.mips[i - 1].texture : this.half.texture, px: px(i ? this.mips[i - 1] : this.half), cut: i ? 0 : 0.9 }));
    // Add the levels up again, coarse to fine: a wide, soft bloom.
    let from = this.mips[4];
    for (let i = 3; i >= 0; i -= 1) {
      this.pass("up", this.ups[i], { tColor: from.texture, px: px(from) });
      gl.autoClear = false;
      from = this.ups[i];
    }
    gl.autoClear = true;
    this.pass("final", null, { ...lens, tColor: main.texture, tSoft: this.calm.texture, tBloom: from.texture, bloom: this.bloom, time, vignette: this.vignette, exposure: this.exposure, aspect: camera.aspect, px: px(main) });
  }
}
