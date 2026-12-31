// The surfaces under the finger, drawn by the graphics card when the page starts. Nothing to download.
import {
  DataTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Mesh, MirroredRepeatWrapping, NoBlending, OrthographicCamera, PlaneGeometry, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, SRGBColorSpace,
  UnsignedByteType, WebGLArrayRenderTarget, WebGLRenderTarget, type Texture, type WebGLRenderer,
} from "three";

const NOISE = /* glsl */ `
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float n2(vec2 p, vec2 per){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); vec2 a=mod(i,per), b=mod(i+1.,per); return mix(mix(h2(a),h2(vec2(b.x,a.y)),f.x),mix(h2(vec2(a.x,b.y)),h2(b),f.x),f.y); }
float fbm(vec2 p, vec2 per){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n2(p,per); p=p*2.+17.; per*=2.; a*=.5; } return s; }
vec2 vor(vec2 p, float per){ vec2 i=floor(p), f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y), o=h22(mod(i+g,per)); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; } return vec2(a,b-a); }
`;
/** Relief per layer: plaster, wood, stone, flock, cloth, crackle. */
const DETAIL = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; uniform int layer;
${NOISE}
float height(vec2 u){
  u=fract(u);
  if(layer==0){ float a=fbm(u*6.,vec2(6.)), b=n2(u*vec2(9.,40.)+a*2.,vec2(9.,40.)); return a*.55+b*.12+.18*n2(u*96.,vec2(96.))+.1*n2(u*190.,vec2(190.)); }
  if(layer==1){ float w=fbm(u*vec2(4.,2.),vec2(4.,2.)); float g=n2(vec2(u.x*48.+w*5.,u.y*3.),vec2(48.,3.)); float f=n2(vec2(u.x*180.,u.y*7.),vec2(180.,7.)); float pore=smoothstep(.72,.95,n2(vec2(u.x*130.,u.y*14.)+5.,vec2(130.,14.))); return g*.5+f*.35-pore*.45; }
  if(layer==2){ vec2 v=vor(u*22.,22.); return fbm(u*8.,vec2(8.))*.8+.25*n2(u*70.,vec2(70.))-.3*smoothstep(.22,.05,v.x); }
  if(layer==3){ vec2 v=vor(u*46.+.6*n2(u*20.,vec2(20.)),46.); vec2 w=vor(u*90.,90.); return (1.-v.x)*.7+(1.-w.x)*.35; }
  if(layer==4){ float a=n2(u*vec2(140.,30.)+3.*n2(u*12.,vec2(12.)),vec2(140.,30.)), b=n2(u*vec2(30.,140.)+3.*n2(u*12.+4.,vec2(12.)),vec2(30.,140.)); return max(a,b)*.8+.4*fbm(u*24.,vec2(24.)); }
  vec2 v=vor(u*9.+.35*vec2(n2(u*18.,vec2(18.)),n2(u*18.+7.,vec2(18.))),9.); return .5+.12*fbm(u*5.,vec2(5.))-.5*smoothstep(.035,.0,v.y);
}
void main(){ float e=1./512.; float h=height(vUv), x=height(vUv+vec2(e,0.)), y=height(vUv+vec2(0.,e)); o=vec4(clamp((h-x)*2.5+.5,0.,1.),clamp((h-y)*2.5+.5,0.,1.),h,n2(vUv*30.,vec2(30.))); }`;
/** Oiled walnut, boards of it. rgb colour, a relief. */
const WALNUT = /* glsl */ `
precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
void main(){
  vec2 u=vUv; float n=4.; float k=floor(u.y*n); vec2 b=vec2(u.x+h2(vec2(k,7.))*3.,fract(u.y*n)); vec2 per=vec2(512.);
  float warp=fbm(vec2(b.x*3.,b.y*2.+k*9.),per); float knot=length(vec2((b.x-h2(vec2(k,3.))*1.0-.4)*2.4,(b.y-.5)*1.1));
  float rings=b.y*7.+warp*4.2+1.4/(knot*6.+.55); float r=fract(rings); float late=smoothstep(.35,.98,r)*smoothstep(1.,.985,r);
  float fibre=n2(vec2(b.x*26.,b.y*210.+warp*30.),per); float pore=smoothstep(.70,.93,n2(vec2(b.x*34.,b.y*330.)+k,per));
  vec3 c=mix(vec3(.175,.088,.045),vec3(.055,.026,.014),late*.8+.18*fibre); c*=.80+.40*fbm(vec2(b.x*2.,k*3.+b.y),per)+.12*(h2(vec2(k,1.))-.5); c*=1.-.45*pore; float gap=smoothstep(.006,.0,min(b.y,1.-b.y)/n*4.); c*=1.-.75*gap;
  o=vec4(c, clamp(.62-.35*pore-.12*late+.08*fibre-.6*gap,0.,1.)); }`;
const VERT = "out vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }";

export interface Surfaces {
  detail: Texture;
  walnut: Texture;
  blue: DataTexture;
}
export function makeSurfaces(gl: WebGLRenderer, size = 512): Surfaces {
  const scene = new Scene();
  const cam = new OrthographicCamera();
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const opts = { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, wrapS: RepeatWrapping, wrapT: RepeatWrapping, format: RGBAFormat, type: UnsignedByteType, anisotropy: 8 } as const;
  const mat = (fragmentShader: string, uniforms = {}) => new ShaderMaterial({ glslVersion: "300 es", vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });
  const layers = 6;
  const array = new WebGLArrayRenderTarget(size, size, layers, opts);
  const d = (quad.material = mat(DETAIL, { layer: { value: 0 } }) as never) as unknown as ShaderMaterial;
  for (let i = 0; i < layers; i += 1) {
    d.uniforms.layer.value = i;
    gl.setRenderTarget(array, i);
    gl.render(scene, cam);
  }
  const wood = new WebGLRenderTarget(size * 4, size * 2, { ...opts, wrapS: MirroredRepeatWrapping, wrapT: MirroredRepeatWrapping, colorSpace: SRGBColorSpace });
  quad.material = mat(WALNUT) as never;
  gl.setRenderTarget(wood);
  gl.render(scene, cam);
  gl.setRenderTarget(null);
  quad.geometry.dispose();
  // White noise, for turning sample patterns.
  const px = new Uint8Array(64 * 64 * 4).map(() => Math.random() * 255);
  const blue = new DataTexture(px, 64, 64);
  blue.wrapS = blue.wrapT = RepeatWrapping;
  blue.needsUpdate = true;
  return { detail: array.texture, walnut: wood.texture, blue };
}
export const HDR = HalfFloatType;
