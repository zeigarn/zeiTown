import { BasicShadowMap, BufferGeometry, Mesh, PerspectiveCamera, PlaneGeometry, Scene, Vector3, Vector4, WebGLRenderer, SRGBColorSpace, NoToneMapping, Group, type Object3D, Float32BufferAttribute } from "three";
import { QUALITY, clay, setSurfaces, world, type Clay } from "./clay";
import { lamp, room } from "./light";
import { model, type Model } from "./load";
import { Lens } from "./post";
import { SIGN, motifs, signs } from "./paint";
import { makeSurfaces } from "./textures";

/** Where a stop is: middle of its tile, and the quarter turn of its side. */
export const DIM = { W: 1.3, D: 1.25, P: 1.8, C: 3.05, half: 7.6 };
export function stopAt(i: number) {
  const { W, D, C, half } = DIM;
  const side = Math.floor((i % 32) / 8);
  const k = i % 8;
  const corner = k === 0;
  const x = corner ? -half + 1.32 : -half + C + W * (k - 0.5);
  const z = corner ? half - 1.32 : half - D / 2;
  const a = (side * Math.PI) / 2;
  return { x: x * Math.cos(a) + z * Math.sin(a), z: -x * Math.sin(a) + z * Math.cos(a), ry: a, corner };
}
export const TILE_TOP = 0.001;

export class Stage {
  gl: WebGLRenderer;
  scene = new Scene();
  /** All that stands on the table and turns with the board. */
  turntable = new Group();
  camera = new PerspectiveCamera(24, 1, 1, 60);
  lens: Lens;
  time = 0;
  phone: boolean;
  towns: (Model & { uniforms: Clay["u"] })[] = [];
  light;
  ticks: ((dt: number, t: number) => void)[] = [];
  signs = signs();
  look = new Vector3(0, 0, 4);
  canvas: HTMLCanvasElement;
  constructor(canvas: HTMLCanvasElement, opts: { phone: boolean }) {
    this.canvas = canvas;
    this.phone = opts.phone;
    if (this.phone) Object.assign(QUALITY, { taps: 9, blockers: 5 });
    this.gl = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false, depth: false, preserveDrawingBuffer: import.meta.env.DEV });
    this.gl.outputColorSpace = SRGBColorSpace;
    this.gl.toneMapping = NoToneMapping;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = BasicShadowMap;
    this.gl.shadowMap.autoUpdate = false;
    setSurfaces(makeSurfaces(this.gl, this.phone ? 256 : 512));
    this.scene.environment = room(this.gl);
    this.scene.environmentIntensity = 0.4;
    this.light = lamp(this.phone ? 2048 : 4096);
    this.light.target.position.set(0, 0, 4.4);
    this.scene.add(this.light, this.light.target);
    this.lens = new Lens(this.gl, this.phone ? 20 : 44, 4);
  }
  /** The table, the board and the towns named here; the others may follow with `place`. */
  async build(names: (string | null)[]) {
    const table = new Mesh(new PlaneGeometry(60, 60, 1, 1).rotateX(-Math.PI / 2), clay());
    const n = table.geometry.getAttribute("position").count;
    const fill = (name: string, v: number[]) => table.geometry.setAttribute(name, new Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), v.length));
    fill("aPaint", [0.3, 0.2, 0.15, 12 / 255]);
    fill("aLight", [1, 1, 1, 1]);
    fill("aStands", [1, 1, 1, 1]);
    fill("aEdge", [0]);
    table.position.y = -0.478;
    table.receiveShadow = true;
    this.scene.add(table);
    const board = await model("board");
    board.parts.tray.material = clay({ uGrain: 1 });
    board.parts.tiles.material = clay({ uSheet: 1, uMap: motifs() });
    this.turntable.add(this.rail());
    this.turntable.add(board.group);
    this.scene.add(this.turntable);
    await Promise.all(names.map((name, i) => (name ? this.place(i, name) : null)));
  }
  async place(i: number, name: string) {
    if (this.towns[i]) return;
    const s = stopAt(i);
    const m = await model(name);
    if (this.towns[i]) return;
    const { half, C, W, D, P } = DIM;
    const local = s.corner ? new Vector3(-half + C / 2, 0, half - C / 2) : new Vector3(-half + C + W * ((i % 8) - 0.5), 0, half - D - P / 2);
    m.group.position.copy(local.applyAxisAngle(new Vector3(0, 1, 0), s.ry));
    m.group.rotation.y = s.ry;
    m.material.u.uFrom.value.set(m.group.position.x, m.group.position.z);
    this.towns[i] = Object.assign(m, { uniforms: m.material.u });
    this.turntable.add(m.group);
    this.restless();
  }
  /** Shadows are drawn anew only while something under the lamp moves. */
  private moved = 2;
  private beat = 0;
  restless(frames = 2) {
    this.moved = Math.max(this.moved, frames);
  }
  /** The enamel signs on the sloping rail, one mesh, a little domed as pressed sheet iron is, held by brass screws. */
  private rail() {
    const nx = 22;
    const ny = 8;
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[] = [];
    const paint: number[] = [];
    const edge: number[] = [];
    const idx: number[] = [];
    const slope = Math.atan2(0.282, 0.434);
    const v = new Vector3();
    const put = (i: number, x: number, y: number, z: number, n: [number, number, number], u: number, w: number, kind: number, col: [number, number, number], e = 0) => {
      const s = stopAt(i);
      const at = (q: Vector3, isPoint: boolean) => {
        q.applyAxisAngle(new Vector3(1, 0, 0), slope);
        if (isPoint) q.add(new Vector3(s.corner ? -DIM.half + DIM.C / 2 : -DIM.half + DIM.C + DIM.W * ((i % 8) - 0.5), -0.09, DIM.half + 0.02 + 0.27));
        return q.applyAxisAngle(new Vector3(0, 1, 0), s.ry);
      };
      pos.push(...at(v.set(x, y, z), true).toArray());
      nor.push(...at(v.set(...n), false).toArray());
      uv.push(u, w);
      paint.push(...col, kind / 255);
      edge.push(e);
      return pos.length / 3 - 1;
    };
    for (let i = 0; i < 32; i += 1) {
      const col = i % SIGN.cols;
      const row = Math.floor(i / SIGN.cols);
      const g: number[] = [];
      const H = (a: number, b: number) => 0.012 + 0.016 * (1 - a ** 4) * (1 - b ** 4);
      for (let y = 0; y <= ny; y += 1)
        for (let x = 0; x <= nx; x += 1) {
          // Denser towards the rim, where the sheet turns down.
          const a = Math.sin(((x / nx) * 2 - 1) * (Math.PI / 2));
          const b = Math.sin(((y / ny) * 2 - 1) * (Math.PI / 2));
          const rim = Math.abs(a) > 0.999 || Math.abs(b) > 0.999;
          const n = new Vector3((0.064 * a ** 3 * (1 - b ** 4)) / (SIGN.w / 2), 1, (0.064 * b ** 3 * (1 - a ** 4)) / (SIGN.h / 2)).normalize();
          g.push(put(i, (a * SIGN.w) / 2, rim ? 0 : H(a, b), (b * SIGN.h) / 2, n.toArray() as [number, number, number], (col + (a + 1) / 2) / SIGN.cols, (row + (b + 1) / 2) / SIGN.rows, 14, [0, 0, 0]));
        }
      for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) { const q = y * (nx + 1) + x; idx.push(g[q], g[q + nx + 1], g[q + nx + 2], g[q], g[q + nx + 2], g[q + 1]); }
      for (const sx of [-1, 1]) {
        const X = (sx * SIGN.w) / 2 - sx * 0.062;
        const top = put(i, X, 0.041, 0, [0, 1, 0], 0, 0, 7, [0.84, 0.66, 0.32]);
        const ring = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2; return put(i, X + Math.cos(a) * 0.017, 0.028, Math.sin(a) * 0.017, [Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7], 0, 0, 7, [0.84, 0.66, 0.32]); });
        ring.forEach((r, k) => idx.push(top, ring[(k + 1) % 12], r));
      }
    }
    const geo = new BufferGeometry();
    const n = pos.length / 3;
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(nor, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geo.setAttribute("aPaint", new Float32BufferAttribute(paint, 4));
    geo.setAttribute("aEdge", new Float32BufferAttribute(edge, 1));
    geo.setAttribute("aLight", new Float32BufferAttribute(new Array(n * 4).fill(0.97), 4));
    geo.setAttribute("aStands", new Float32BufferAttribute(new Array(n * 4).fill(1), 4));
    geo.setIndex(idx);
    const m = new Mesh(geo, clay({ uSheet: 2, uMap: this.signs.texture }));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  /** Set a town's state without any show. */
  set(i: number, level: number, owned: boolean, lit = owned) {
    const t = this.towns[i];
    if (!t) return;
    const now = (t.group.userData.set = (Number(t.group.userData.set) || 0) + 1);
    if (level > 0 && !t.complete()) void t.rest().then(() => { if (t.group.userData.set === now) this.set(i, level, owned, lit); }, () => {});
    this.restless();
    t.uniforms.uGlaze.value = owned ? 1 : 0;
    t.uniforms.uLit.value = lit ? 1 : 0;
    t.uniforms.uStands.value = new Vector4(...[1, 2, 3, 4].map((n) => (level >= n ? 1 : 0)));
    for (const p of Object.values(t.parts)) if (p.userData.group) p.visible = level >= p.userData.group;
  }
  /** Where a thing is heard, left to right. */
  panOf(g: Object3D) {
    return g.getWorldPosition(new Vector3()).project(this.camera).x * 0.7;
  }
  /** Something heavy came down: the table answers, just. */
  shake = 0;
  nudge(by: number) {
    this.shake = Math.max(this.shake, by);
  }
  size = { x: 1, y: 1 };
  resize(w: number, h: number, dpr: number) {
    this.size = { x: w, y: h };
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    this.lens.resize(Math.round(w * dpr), Math.round(h * dpr));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  frame(dt: number) {
    this.time += dt;
    world.uTime.value = this.time;
    for (const f of this.ticks) f(dt, this.time);
    this.turntable.updateMatrixWorld();
    world.uBoard.value.copy(this.turntable.matrixWorld).invert();
    // Breath and flags need no more than every second or third picture; a throw, a walk, a turn of the board need all.
    this.beat = (this.beat + 1) % (this.phone ? 3 : 2);
    this.gl.shadowMap.needsUpdate = this.moved > 0 || this.beat === 0;
    this.moved -= 1;
    this.lens.render(this.scene, this.camera, this.time);
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof Mesh) for (const m of [o.material].flat()) m.dispose();
    });
    this.gl.dispose();
    this.gl.forceContextLoss();
  }
  add(g: Object3D) {
    this.turntable.add(g);
  }
}
