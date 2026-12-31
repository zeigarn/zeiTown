// One material for everything on the table. What a surface is made of is written on its vertices;
// the light that reaches its corners was traced when the models were built.
import { Color, Matrix4, MeshPhysicalMaterial, ShaderChunk, Vector2, Vector3, Vector4, type IUniform } from "three";
import { STOPS } from "../town/board";
import { MOTIFS, SECOND, motifOf } from "./paint";
import type { Surfaces } from "./textures";

export interface ClayUniforms {
  /** 0 raw clay, 1 glazed; in between the glaze runs outwards from uFrom. */
  uGlaze: IUniform<number>;
  uFrom: IUniform<Vector2>;
  /** Which of the three houses and the landmark stand there (0 to 1), for the shade they throw on their surroundings. */
  uStands: IUniform<Vector4>;
  /** Light in the windows. */
  uLit: IUniform<number>;
  /** Colour mixed into the glaze of tiles and stands. */
  uTint: IUniform<Vector4>;
  uGrain: IUniform<number>;
  /** 1: the glazed road with its painted tiles; 2: enamel signs, painted from uMap. */
  uSheet: IUniform<number>;
  uMap: IUniform<unknown>;
}
export type Clay = MeshPhysicalMaterial & { u: ClayUniforms };
/** Shared by all of it. */
const lin = (h: number) => new Color(h).toArray();
export const world = {
  uMotif: { value: STOPS.map((_, i) => motifOf(i)) },
  uSecond: { value: MOTIFS.map((m) => SECOND[m]).map((h) => new Vector3(...(lin(h) as [number, number, number]))) },
  uDetail: { value: null as unknown },
  uWalnut: { value: null as unknown },
  uBlue: { value: null as unknown },
  uTime: { value: 0 },
  /** From the room to the board, which turns under the lamp. */
  uBoard: { value: new Matrix4() },
  /** near, far, size of the lamp, tan of half its angle */
  uLamp: { value: new Vector4(4, 24, 0.5, 0.5) },
};
export const setSurfaces = (s: Surfaces) => {
  world.uDetail.value = s.detail;
  world.uWalnut.value = s.walnut;
  world.uBlue.value = s.blue;
};

const HEAD_V = /* glsl */ `
attribute vec4 aPaint; attribute vec4 aLight; attribute vec4 aStands; attribute float aEdge;
uniform vec4 uStands; uniform mat4 uBoard;
varying vec2 vSheet; varying vec3 vPaint, vLight, vObj, vObjN, vWorld, vBoard; varying float vShade, vEdge; flat varying int vKind;
`;
const BODY_V = /* glsl */ `
vPaint = aPaint.rgb * aPaint.rgb * (aPaint.rgb * .305306 + .682171) + aPaint.rgb * .012523;
vKind = int(aPaint.a * 255. + .5); vLight = aLight.rgb * aLight.rgb; vEdge = aEdge;
vec4 st = mix(vec4(1.), aStands, uStands); vShade = st.x * st.y * st.z * st.w;
vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
vSheet = uv; vObj = position * sc; vObjN = normal; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz; vBoard = (uBoard * vec4(vWorld, 1.)).xyz;
`;
const HEAD_F = /* glsl */ `
#define HALF 7.6
#define DEEP 1.25
#define WIDE 1.3
uniform sampler2DArray uDetail; uniform sampler2D uWalnut, uBlue; uniform mat3 normalMatrix;
uniform sampler2D uMap; uniform float uGlaze, uLit, uTime, uGrain, uSheet; uniform float uMotif[32]; uniform vec3 uSecond[9]; uniform vec2 uFrom; uniform vec4 uTint, uLamp;
varying vec2 vSheet; varying vec3 vPaint, vLight, vObj, vObjN, vWorld, vBoard; varying float vShade, vEdge; flat varying int vKind;
//                     plaster wood stone tile leaf glaze cloth brass window ground water carved walnut felt enamel
const float ROUGH[15] = float[15](.86, .6, .84, .74, .95, .34, .88, .27, .12, .95, .10, .56, .5, 1., .22);
const float COAT[15]  = float[15](.0, .0, .0, .0, .0, 1., .0, .0, 1., .0, 1., .12, .10, .0, 1.);
const int   LAYER[15] = int[15](0, 1, 2, 0, 3, 5, 4, 0, 0, 3, 5, 1, 1, 4, 0);
const float SCALE[15] = float[15](2.2, 3.2, 3.4, 5., 3.2, 1.1, 5., 3., 3., 3.2, .6, 3., 1.6, 1.5, 1.);
const float BUMP[15]  = float[15](.35, .5, .8, .45, .9, .10, .5, .06, .0, .8, .05, .35, .25, .55, .02);
float fuzzK;
vec4 tri(int l, vec3 p, vec3 w, out vec3 grad){
  vec4 a = texture(uDetail, vec3(p.zy, l)), b = texture(uDetail, vec3(p.xz, l)), c = texture(uDetail, vec3(p.xy, l));
  vec2 ga = a.xy - .5, gb = b.xy - .5, gc = c.xy - .5;
  grad = vec3(0., ga.y, ga.x) * w.x + vec3(gb.x, 0., gb.y) * w.y + vec3(gc.x, gc.y, 0.) * w.z;
  return a * w.x + b * w.y + c * w.z;
}
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float linD(float d){ return uLamp.x * uLamp.y / (uLamp.y - d * (uLamp.y - uLamp.x)); }
/** Shadows as a lamp of some size throws them: sharp at the foot of a thing, soft further off. */
float lampShadow(sampler2D map, vec2 size, float strength, float bias, float radius, vec4 c){
  c.xyz /= c.w; if (c.x < 0. || c.x > 1. || c.y < 0. || c.y > 1. || c.z > 1.) return 1.;
  float zr = linD(c.z + bias), spin = ign(gl_FragCoord.xy) * 6.2831853, span = 1. / (2. * uLamp.w);
  float search = uLamp.z * .35 * span / zr * (zr - uLamp.x) / uLamp.x * .35, sum = 0., n = 0.;
  for (int i = 0; i < BLOCKERS; i++) { float r = sqrt((float(i) + .5) / float(BLOCKERS)), t = float(i) * 2.399963 + spin; float z = linD(texture2D(map, c.xy + vec2(cos(t), sin(t)) * r * search).r); if (z < zr - .012) { sum += z; n += 1.; } }
  if (n < .5) return 1.; if (n > float(BLOCKERS) - .5 && zr - sum / n < .05) return 1. - strength;
  float zb = sum / n, pen = clamp(uLamp.z * (zr - zb) / zb * span / zr, .7 / size.x, .03), lit = 0.;
  for (int i = 0; i < TAPS; i++) { float r = sqrt((float(i) + .5) / float(TAPS)), t = float(i) * 2.399963 + spin; float z = linD(texture2D(map, c.xy + vec2(cos(t), sin(t)) * r * pen).r); lit += smoothstep(zr - .03, zr - .006, z); }
  return mix(1., lit / float(TAPS), strength);
}
`;
const PAINT_F = /* glsl */ `
int kind = vKind; vec3 on = normalize(vObjN); vec3 w3 = pow(abs(on), vec3(6.)); w3 /= w3.x + w3.y + w3.z; vec3 grad; float edge = vEdge;
vec4 det = tri(LAYER[kind], vObj * SCALE[kind], w3, grad); vec3 paint = vPaint; float rough = ROUGH[kind], coat = COAT[kind], bumpK = BUMP[kind], metal = kind == 7 ? 1. : 0.; vec3 glow = vec3(0.); fuzzK = 0.;
float broad = texture(uDetail, vec3(vObj.xz * .55 + vObj.y * .4, 0)).b;
if (kind == 12) {
  vec2 q; if (uGrain > .5) { float a = atan(vBoard.z, vBoard.x), r = length(vBoard.xz); q = vec2(a * .55, r * .62 + vBoard.y * .5); } else { bool side = abs(vBoard.x) > abs(vBoard.z); float across = max(abs(vBoard.x), abs(vBoard.z)) - vBoard.y * .8; q = (side ? vec2(vBoard.z, across) : vec2(vBoard.x + 3.7, across + 1.3)) * vec2(.16, .30); }
  vec4 wd = texture(uWalnut, q); paint = wd.rgb * 1.15; rough = mix(.62, .34, wd.a); bumpK = .12; grad *= .5; paint *= 1. + .5 * max(edge, 0.);
} else if (kind == 5 || kind == 14) {
  paint = mix(paint, uTint.rgb, uTint.a);
  // Glaze is thin where it runs over an edge and the clay shows through; in hollows it lies deep.
  float thin = clamp(edge * 1.1 + (broad - .5) * .5 * step(.02, edge), 0., 1.); paint = mix(paint * (.80 + .42 * broad), mix(paint, vec3(.52, .30, .19), .62), thin * (kind == 5 ? .8 : .0)); paint *= 1. - .45 * clamp(-edge, 0., 1.); rough = mix(rough, .5, thin);
  paint *= 1. - .20 * smoothstep(.40, .12, det.b);
  // The signs are weathered: the lamp must not wash their names out.
  if (uSheet > 1.5) { paint = texture(uMap, vSheet).rgb * (1. - .25 * clamp(-edge, 0., 1.)) * (.9 + .2 * broad); coat *= .4; rough = max(rough, .46); }
  else if (uSheet > .5 && on.y > .8) {
    // Which tile this is, and where on it: the road runs round the square.
    vec2 q = vBoard.xz; float side = q.y > HALF - DEEP ? 0. : q.x > HALF - DEEP ? 1. : q.y < -HALF + DEEP ? 2. : 3.;
    vec2 a = side < .5 ? q : side < 1.5 ? vec2(-q.y, q.x) : side < 2.5 ? -q : vec2(q.y, -q.x);
    float k = clamp(floor(a.x / WIDE + 3.5), 0., 6.); vec2 f = vec2(a.x / WIDE + 3.5 - k, .5 + (a.y - HALF + DEEP * .5) / WIDE); float mo = uMotif[int(side * 8. + k + 1.5)];
    vec2 cell = vec2(mod(mo, 3.), floor(mo / 3.)), st = (cell + clamp(f, .004, .996)) / 3.; vec3 m = textureGrad(uMap, st, dFdx(a) / WIDE / 3., dFdy(a) / WIDE / 3.).rgb;
    float line = smoothstep(.25, .75, m.r), white = smoothstep(.3, .7, m.g), other = smoothstep(.3, .7, m.b); float pool = .82 + .36 * broad;
    paint = mix(paint, uSecond[int(mo + .5)] * pool, other); paint = mix(paint, vec3(.80, .77, .68) * pool, white); paint = mix(paint, vec3(.045, .030, .028), line * .93); rough = mix(rough, .62, line); coat *= 1. - .75 * line; bumpK += .0;
    // The dark line is dry and lies lower; the glaze stands beside it like a drop.
    grad += vec3(dFdx(line), 0., dFdy(line)) * 0.;
  }
} else if (kind == 10) {
  // Carved in rows of scales before it was glazed; the glaze lies deep in the grooves, and light wanders over it.
  vec2 g0 = vBoard.xz / vec2(.46, .23); vec2 hit = vec2(9.); float order = -1.; for (int j = 1; j >= -2; j--) { float row = floor(g0.y) + float(j); float off = mod(row, 2.) * .5; vec2 c = vec2(floor(g0.x - off + .5) + off, row); vec2 dd = (g0 - c) * vec2(.46, .23); float rr = length(dd); if (rr < .262) { hit = vec2(rr, 0.); grad = vec3(dd.x, 0., dd.y) / max(rr, .001); break; } }
  float ringP = hit.x / .262 * 3.6, saw = fract(ringP), groove = smoothstep(.0, .16, saw) * smoothstep(1., .72, saw); vec3 carve = grad * (smoothstep(.72, 1., saw) - (1. - smoothstep(0., .16, saw))) * .55;
  float t = uTime * .22; vec2 q = vBoard.xz; vec4 a = texture(uDetail, vec3(q * .33 + vec2(t * .09, t * .05), 0)), b = texture(uDetail, vec3(q.yx * .52 - vec2(t * .07, -t * .06), 0)); grad = vec3(a.x + b.x - 1., 0., a.y + b.y - 1.) * .8 + carve; bumpK = .5; float cr = a.b * b.b; paint = mix(paint * .42, paint * 1.25, groove) * (.8 + .5 * broad) * (.8 + .7 * cr); paint += vec3(.05, .13, .12) * smoothstep(.34, .52, cr) * groove;
} else {
  float wear = clamp(edge, 0., 1.) * smoothstep(.25, .7, det.b + broad * .4); paint *= (.78 + .44 * det.b) * (.86 + .28 * broad); paint = mix(paint, paint * 1.35 + .045, wear * .75); paint *= 1. - .35 * clamp(-edge, 0., 1.);
  if (kind == 4 || kind == 9 || kind == 6 || kind == 13) fuzzK = kind == 13 ? .5 : .28; if (kind == 7) { rough += .22 * det.a - .08; paint *= 1.05; } if (kind == 11) { rough -= .12 * det.b; }
}
if (kind == 8) { vec3 warm = vec3(1., .46, .12); float cell = fract(sin(dot(floor(vObj * 9.), vec3(12.99, 78.2, 37.7))) * 43758.5); glow = warm * uLit * (1.5 + 2.2 * cell) * (.75 + .5 * broad) * (.96 + .04 * sin(uTime * (1.5 + cell * 3.) + cell * 40.)); paint = mix(vec3(.05, .06, .07), warm * .3, uLit * .5); }
// Raw clay until the glaze has run over it.
float reach = length(vBoard.xz - uFrom) + (broad - .5) * .22 + (det.b - .5) * .05, front = uGlaze * 2.35 - .25, wet = smoothstep(front + .012, front - .012, reach), lip = smoothstep(.11, 0., abs(reach - front + .05)) * step(.001, uGlaze) * step(uGlaze, .999);
if (uGlaze < .999) { float l = dot(vPaint, vec3(.3, .55, .15)); vec3 raw = mix(vec3(.30, .135, .075), vec3(.50, .27, .17), clamp(l * 1.3 + .25, 0., 1.)) * (.80 + .3 * det.b) * (.9 + .2 * broad) * (1. + .25 * clamp(edge, -1., 1.)); paint = mix(raw, paint, wet); rough = mix(.96, rough, wet); coat *= wet; metal *= wet; glow *= wet; bumpK = mix(.4, bumpK, wet); coat = max(coat, lip * wet); rough = mix(rough, .15, lip * wet); paint *= 1. - .25 * lip; glow += vec3(1., .38, .10) * lip * wet * .55; }
diffuseColor.rgb = paint;
`;

export const QUALITY = { taps: 14, blockers: 7 };

export function clay(over: Partial<Record<keyof ClayUniforms, unknown>> = {}): Clay {
  const m = new MeshPhysicalMaterial({ roughness: 0.8, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 }) as Clay;
  m.u = { uGlaze: { value: 1 }, uFrom: { value: new Vector2() }, uStands: { value: new Vector4(0, 0, 0, 0) }, uLit: { value: 0 }, uTint: { value: new Vector4(0, 0, 0, 0) }, uGrain: { value: 0 }, uSheet: { value: 0 }, uMap: { value: null } };
  for (const [k, v] of Object.entries(over)) (m.u as unknown as Record<string, IUniform>)[k].value = v;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, world, m.u);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\n${HEAD_V}`).replace("#include <project_vertex>", `#include <project_vertex>\n${BODY_V}`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n#define TAPS ${QUALITY.taps}\n#define BLOCKERS ${QUALITY.blockers}\n${HEAD_F}`)
      .replace("#include <color_fragment>", PAINT_F)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(rough, .05, 1.);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal;")
      .replace("#include <normal_fragment_maps>", "vec3 og = grad - on * dot(grad, on); normal = normalize(normal + normalMatrix * og / length(normalMatrix[0]) * bumpK * 2.2);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += glow;")
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat = coat; material.clearcoatRoughness = clamp(.07 + .10 * det.a + (kind == 11 || kind == 12 ? .25 : 0.), .05, 1.);")
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replaceAll("getShadow(", "lampShadow("))
      .replace("#include <aomap_fragment>", /* glsl */ `
        vec3 amb = vLight * vShade; float ao = dot(amb, vec3(.3333)); float nv = saturate(dot(geometryNormal, geometryViewDir));
        reflectedLight.indirectDiffuse *= amb; float so = saturate(pow(nv + ao, exp2(-16. * material.roughness - 1.)) - 1. + ao); reflectedLight.indirectSpecular *= so; clearcoatSpecularIndirect *= saturate(ao * 1.25 - .1);
        reflectedLight.directDiffuse *= mix(vec3(1.), amb, .3); reflectedLight.directSpecular *= mix(1., ao, .5); clearcoatSpecularDirect *= mix(1., ao, .4);
        float rim = pow(1. - nv, 3.); reflectedLight.indirectDiffuse += diffuseColor.rgb * rim * fuzzK * ao * .5; reflectedLight.directDiffuse *= 1. + rim * fuzzK * 1.2;`);
  };
  m.customProgramCacheKey = () => `clay-${QUALITY.taps}`;
  return m;
}
