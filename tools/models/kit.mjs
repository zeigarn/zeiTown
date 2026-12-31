// The workshop: parts made of bevelled wood, plaster and clay, put together into groups.
import { MeshoptSimplifier } from "meshoptimizer";
import { clamp, fbm, mesh, mix, noise } from "./sdf.mjs";
await MeshoptSimplifier.ready;

/** Materials; the numbers are read again in src/scene/clay.ts. */
export const M = { plaster: 0, wood: 1, stone: 2, tile: 3, leaf: 4, glaze: 5, cloth: 6, brass: 7, window: 8, ground: 9, water: 10, carved: 11, walnut: 12, felt: 13, enamel: 14 };
export const hex = (h) => [(h >> 16) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
export const shade = (c, k) => c.map((v) => clamp(v * k));
export const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], clamp(t)));

let seed = 7;
export const reseed = (n) => (seed = n);
export const rnd = (a = 0, b = 1) => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return a + (b - a) * (seed / 0x7fffffff); };

/** A transform: scale, then turn round y (and x, z), then move. */
export const T = ({ at = [0, 0, 0], ry = 0, rx = 0, rz = 0, s = 1 } = {}) => {
  const S = Array.isArray(s) ? s : [s, s, s];
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  const rot = (x, y, z) => { let q = x * e - y * f, r = x * f + y * e; x = q; y = r; q = y * a - z * b; r = y * b + z * a; y = q; z = r; return [x * c + z * d, y, -x * d + z * c]; };
  return { p: (x, y, z) => { const q = rot(x * S[0], y * S[1], z * S[2]); return [q[0] + at[0], q[1] + at[1], q[2] + at[2]]; }, n: (x, y, z) => { const q = rot(x / S[0], y / S[1], z / S[2]), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l]; } };
};

export class Part {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.mat = []; this.edge = []; this.idx = []; this.stack = []; }
  /** Everything made inside `fn` is placed by the transform. */
  in(t, fn) { this.stack.push(T(t)); fn(); this.stack.pop(); return this; }
  v(p, n, c, m, e = 0) { for (let i = this.stack.length - 1; i >= 0; i--) { p = this.stack[i].p(...p); n = this.stack[i].n(...n); } this.pos.push(...p); this.nor.push(...n); this.col.push(...c); this.mat.push(m); this.edge.push(e); return this.pos.length / 3 - 1; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  /** Quad patch: corners counter-clockwise, cut into nu x nv. */
  patch(a, b, c, d, n, col, m, nu = 1, nv = 1, e = 0) {
    const g = []; const L = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) g.push(this.v(L(L(a, b, i / nu), L(d, c, i / nu), j / nv), n, col, m, e));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; this.tri(g[q], g[q + 1], g[q + nu + 2]); this.tri(g[q], g[q + nu + 2], g[q + nu + 1]); }
  }
  /** Bevelled box standing on `at` (bottom centre). */
  box(at, [w, h, d], col, m, { r = Math.min(w, h, d) * 0.12, cut = 0.11, ry = 0, rx = 0, rz = 0 } = {}) {
    this.in({ at, ry, rx, rz }, () => {
      if (r <= 0.003) { // laths and glazing bars: too small for a bevel to be seen
        const X = w / 2, Z = d / 2;
        for (const s of [1, -1]) { const q = (a, b, c, e, N) => { const k = s > 0 ? [a, b, c, e] : [b, a, e, c]; this.patch(...k, N, col, m, 1, 1, 0.35); }; q([-X, 0, Z * s], [X, 0, Z * s], [X, h, Z * s], [-X, h, Z * s], [0, 0, s]); q([X * s, 0, Z], [X * s, 0, -Z], [X * s, h, -Z], [X * s, h, Z], [s, 0, 0]); const y = s > 0 ? h : 0; q([-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], [0, s, 0]); }
        return;
      }
      const X = w / 2, Z = d / 2, H = h / 2, x = X - r, y = H - r, z = Z - r; const o = (p) => [p[0], p[1] + H, p[2]];
      const n = (l) => clamp(Math.round(l / cut), 1, 8);
      for (const s of [1, -1]) {
        const q = (a, b, c, e, N, nu, nv) => { const k = s > 0 ? [a, b, c, e] : [b, a, e, c]; this.patch(...k.map(o), N, col, m, nu, nv); };
        q([-x, -y, Z * s], [x, -y, Z * s], [x, y, Z * s], [-x, y, Z * s], [0, 0, s], n(w), n(h));
        q([X * s, -y, z], [X * s, -y, -z], [X * s, y, -z], [X * s, y, z], [s, 0, 0], n(d), n(h));
        q([-x, H * s, z], [x, H * s, z], [x, H * s, -z], [-x, H * s, -z], [0, s, 0], n(w), n(d));
      }
      const P = { x: [X, x], y: [H, y], z: [Z, z] };
      const strip = (A, B, L, a, b) => { // the bevel between face A and face B, along L
        const k = "xyz", iA = k.indexOf(A), iB = k.indexOf(B), iL = k.indexOf(L), l = P[L][1];
        const mk = (full, t) => { const p = [0, 0, 0]; p[iA] = a * P[A][full ? 0 : 1]; p[iB] = b * P[B][full ? 1 : 0]; p[iL] = t; return o(p); };
        const nA = [0, 0, 0], nB = [0, 0, 0]; nA[iA] = a; nB[iB] = b;
        const v = [this.v(mk(1, -l), nA, col, m, 1), this.v(mk(1, l), nA, col, m, 1), this.v(mk(0, l), nB, col, m, 1), this.v(mk(0, -l), nB, col, m, 1)];
        const even = ((iB - iA + 3) % 3 === 1) === (a * b > 0); even ? (this.tri(v[0], v[3], v[2]), this.tri(v[0], v[2], v[1])) : (this.tri(v[0], v[2], v[3]), this.tri(v[0], v[1], v[2]));
      };
      for (const a of [1, -1]) for (const b of [1, -1]) { strip("x", "y", "z", a, b); strip("y", "z", "x", a, b); strip("z", "x", "y", a, b); }
      for (const a of [1, -1]) for (const b of [1, -1]) for (const c of [1, -1]) {
        const v = [this.v(o([a * X, b * y, c * z]), [a, 0, 0], col, m, 1), this.v(o([a * x, b * H, c * z]), [0, b, 0], col, m, 1), this.v(o([a * x, b * y, c * Z]), [0, 0, c], col, m, 1)];
        a * b * c > 0 ? this.tri(v[0], v[1], v[2]) : this.tri(v[0], v[2], v[1]);
      }
    });
    return this;
  }
  /** Turned on the lathe: profile [[r, y], ...] from bottom to top. `crease` angle keeps edges sharp. */
  lathe(at, prof, col, m, { seg = 20, wob = 0, colour = null } = {}) {
    this.in({ at }, () => {
      for (let i = 0; i < prof.length - 1; i++) {
        const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; if (Math.hypot(r1 - r0, y1 - y0) < 1e-6) continue;
        const nrm = (k) => { const a = prof[k - 1], b = prof[k], c = prof[k + 1]; const n1 = a && [b[1] - a[1], a[0] - b[0]], n2 = c && [c[1] - b[1], b[0] - c[0]]; const u = (n) => { const l = Math.hypot(...n) || 1; return [n[0] / l, n[1] / l]; }; const mine = u([y1 - y0, r0 - r1]); const o = k === i ? n1 && Math.hypot(...n1) > 1e-9 && u(n1) : n2 && Math.hypot(...n2) > 1e-9 && u(n2); if (!o || o[0] * mine[0] + o[1] * mine[1] < 0.6) return [mine, o ? 0.9 : 0]; return [u([mine[0] + o[0], mine[1] + o[1]]), 0]; };
        const [n0, e0] = nrm(i), [n1, e1] = nrm(i + 1), g = [];
        for (let s = 0; s <= seg; s++) { const a = (s / seg) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a), w = 1 + wob * noise(c * 3 + 5, y0 * 9, d * 3); const cc = colour ? colour(s / seg, i) : col; g.push(this.v([r0 * c * w, y0, r0 * d * w], [n0[0] * c, n0[1], n0[0] * d], cc, m, e0), this.v([r1 * c * w, y1, r1 * d * w], [n1[0] * c, n1[1], n1[0] * d], cc, m, e1)); }
        for (let s = 0; s < seg; s++) { const q = s * 2; this.tri(g[q], g[q + 1], g[q + 3]); this.tri(g[q], g[q + 3], g[q + 2]); }
      }
    });
    return this;
  }
  /** Hipped roof with rows of tiles, wide eaves. Stands on `at`. */
  roof(at, w, d, h, col, { m = M.tile, step = 0.034, rows = 5, under = hex(0x4a3020), gable = false } = {}) {
    this.in({ at }, () => {
      const alongX = w >= d, W = alongX ? w : d, D = alongX ? d : w; const back = alongX ? (p) => p : (p) => [p[2], p[1], -p[0]];
      const put = (p, n, c, e) => this.v(back(p), back(n), c, m, e);
      const slope = (width, depth, narrowing, place) => {
        const cols = Math.max(4, Math.round(width / step)), nu = cols * 4, l = Math.hypot(depth, h), g = [];
        for (let j = 0; j < rows; j++) for (const top of [0, 1]) {
          const v = (j + top) / rows, half = width / 2 - v * narrowing, lift = top ? 0.001 : 0.011;
          for (let i = 0; i <= nu; i++) {
            const x0 = -width / 2 + (i / nu) * width, x = clamp(x0, -half, half), f = (i / 4) % 1, crest = Math.sin(f * Math.PI * 2 - Math.PI / 2) * 0.5 + 0.5;
            const c = shade(col, 0.86 + 0.28 * ((Math.sin((Math.floor(i / 4) * 12.9898 + j * 78.233) * 1.7) * 43758.5) % 1 + 1) % 1 * 0.7);
            const slopeN = [Math.cos(f * Math.PI * 2 - Math.PI / 2) * -0.55, depth / l, h / l];
            g.push(place(x, v, lift + crest * 0.009, slopeN, c, top ? 0 : 0.45 * crest));
          }
        }
        const s = nu + 1; for (let r = 0; r < rows * 2 - 1; r++) for (let i = 0; i < nu; i++) { const q = r * s + i; this.tri(g[q], g[q + 1], g[q + s + 1]); this.tri(g[q], g[q + s + 1], g[q + s]); }
      };
      const lng = (sg) => (x, v, lift, n, c, e) => put([x * sg, v * h + (lift * D) / 2 / Math.hypot(D / 2, h), sg * ((D / 2) * (1 - v) + (lift * h) / Math.hypot(D / 2, h))], [n[0] * sg, n[1], n[2] * sg], c, e);
      const sh = (sg) => (x, v, lift, n, c, e) => put([sg * (W / 2 - (v * D) / 2 + lift * 0.7), v * h + lift * 0.7, -x * sg], [n[2] * sg, n[1], -n[0] * sg], c, e);
      const nar = gable ? 0 : D / 2;
      slope(W, D / 2, nar, lng(1)); slope(W, D / 2, nar, lng(-1)); if (!gable) { slope(D, D / 2, D / 2, sh(1)); slope(D, D / 2, D / 2, sh(-1)); }
      const o = (p) => back(p); this.patch(o([-W / 2, -0.004, D / 2]), o([-W / 2, -0.004, -D / 2]), o([W / 2, -0.004, -D / 2]), o([W / 2, -0.004, D / 2]), [0, -1, 0], under, M.wood, 4, 3);
      const rl = gable ? W + 0.01 : Math.max(0.02, W - D + 0.03); this.in({ at: [0, h - 0.004, 0], ry: alongX ? 0 : Math.PI / 2 }, () => this.box([0, 0, 0], [rl, 0.022, 0.026], shade(col, 0.9), m, { r: 0.008 }));
      if (!gable) for (const a of [1, -1]) for (const b of [1, -1]) { const A = [a * (W / 2), 0.006, b * (D / 2)], B = [a * (W / 2 - D / 2), h, 0]; this.bar(o(A), o(B), 0.011, shade(col, 0.92), m); }
      if (gable) for (const a of [1, -1]) { const p = [o([a * (W / 2 - 0.03), 0, D / 2 - 0.03]), o([a * (W / 2 - 0.03), 0, -D / 2 + 0.03]), o([a * (W / 2 - 0.03), h - 0.015, 0])]; const n = o([a, 0, 0]); const v = p.map((q) => this.v(q, n, gable, M.plaster)); a > 0 ? this.tri(...v) : this.tri(v[1], v[0], v[2]); }
    });
    return this;
  }
  /** Round bar between two points. */
  bar(a, b, r, col, m, seg = 6, r2 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); if (l < 1e-6) return this; const n = d.map((x) => x / l); const u0 = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let u = X(u0, n); const ul = Math.hypot(...u); u = u.map((x) => x / ul); const w = X(n, u), g = [];
    for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, c = Math.cos(t), e = Math.sin(t), N = [0, 1, 2].map((i) => u[i] * c + w[i] * e); g.push(this.v([0, 1, 2].map((i) => a[i] + N[i] * r), N, col, m, 0.3), this.v([0, 1, 2].map((i) => b[i] + N[i] * r2), N, col, m, 0.3)); }
    for (let s = 0; s < seg; s++) { const q = s * 2; this.tri(g[q], g[q + 2], g[q + 3]); this.tri(g[q], g[q + 3], g[q + 1]); }
    for (const [p, k, N] of [[a, 0, n.map((x) => -x)], [b, 1, n]]) { const c = this.v(p, N, col, m); const h = []; for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, R = k ? r2 : r; h.push(this.v([0, 1, 2].map((i) => p[i] + (u[i] * Math.cos(t) + w[i] * Math.sin(t)) * R), N, col, m)); } for (let s = 0; s < seg; s++) k ? this.tri(c, h[s], h[s + 1]) : this.tri(c, h[s + 1], h[s]); }
    return this;
  }
  /** A sculpted shape. paint(p, n, edge) -> [rgb, material]. */
  sculpt(f, lo, hi, n, paint, { keep = 0.25, err = 0.004, wear = 1 } = {}) {
    const g = mesh(f, lo, hi, n); const target = Math.max(60, Math.floor((g.idx.length * keep) / 3) * 3);
    const [idx] = MeshoptSimplifier.simplify(g.idx, g.pos, 3, target, err); const map = new Map();
    for (const i of idx) { if (!map.has(i)) { const p = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]], nn = [g.nor[i * 3], g.nor[i * 3 + 1], g.nor[i * 3 + 2]], e = g.edge[i]; const [c, m] = paint(p, nn, e); map.set(i, this.v(p, nn, c, m, clamp(e * 0.8 * wear, -1, 1))); } this.idx.push(map.get(i)); }
    return this;
  }
  /** Copies another part into this one. */
  add(q, t = {}) { this.in(t, () => { const m = []; for (let i = 0; i < q.mat.length; i++) m.push(this.v(q.pos.slice(i * 3, i * 3 + 3), q.nor.slice(i * 3, i * 3 + 3), q.col.slice(i * 3, i * 3 + 3), q.mat[i], q.edge[i])); for (const i of q.idx) this.idx.push(m[i]); }); return this; }
}

// ---------- things every town needs

/** A window with frame, bars and light behind it, on a wall facing +z; `at` is the middle of its foot. */
export function windowIn(P, at, w, h, { frame = hex(0x4a2f1d), shutters = null, bars = 1, sill = true, ry = 0, arch = false } = {}) {
  P.in({ at, ry }, () => {
    const f = Math.min(w, h) * 0.16;
    P.patch([-w / 2, 0, 0.003], [w / 2, 0, 0.003], [w / 2, h, 0.003], [-w / 2, h, 0.003], [0, 0, 1], hex(0xffb455), M.window);
    P.box([-w / 2, 0, 0.004], [f, h, 0.012], frame, M.wood, { r: 0.002 }); P.box([w / 2, 0, 0.004], [f, h, 0.012], frame, M.wood, { r: 0.002 });
    P.box([0, h - f / 2, 0.004], [w + f, f, 0.014], frame, M.wood, { r: 0.002 }); P.box([0, h * 0.56, 0.003], [w, f * 0.55, 0.008], frame, M.wood, { r: 0.001 });
    for (let i = 1; i <= bars; i++) P.box([-w / 2 + (w * i) / (bars + 1), 0, 0.003], [f * 0.5, h, 0.008], frame, M.wood, { r: 0.001 });
    if (sill) P.box([0, -f * 0.7, 0.008], [w + f * 2.2, f * 0.8, 0.026], frame, M.wood, { r: 0.002 });
    if (shutters) for (const s of [1, -1]) { P.box([s * (w / 2 + w * 0.3 + f * 0.4), 0, 0.004], [w * 0.5, h, 0.01], shutters, M.wood, { r: 0.002, ry: -s * 0.22 }); for (let k = 1; k < 4; k++) P.box([s * (w / 2 + w * 0.3 + f * 0.4), (h * k) / 4, 0.008], [w * 0.42, 0.004, 0.009], shade(shutters, 0.82), M.wood, { r: 0.001, ry: -s * 0.22 }); }
    if (arch) P.lathe([0, h, 0.002], [[w * 0.5, 0], [0.001, 0.004]], frame, M.wood, { seg: 10 });
  });
}
export function doorIn(P, at, w, h, col, { ry = 0, stone = null } = {}) {
  P.in({ at, ry }, () => {
    P.box([0, 0, 0.003], [w, h, 0.014], col, M.wood, { r: 0.003 });
    for (const s of [-1, 0, 1]) P.box([(s * w) / 3.4, h * 0.06, 0.011], [w * 0.2, h * 0.86, 0.006], shade(col, 1.15), M.wood, { r: 0.002 });
    const c = stone ?? shade(col, 0.7); P.box([-w / 2 - 0.008, 0, 0.004], [0.016, h + 0.012, 0.02], c, stone ? M.stone : M.wood, { r: 0.003 }); P.box([w / 2 + 0.008, 0, 0.004], [0.016, h + 0.012, 0.02], c, stone ? M.stone : M.wood, { r: 0.003 }); P.box([0, h, 0.004], [w + 0.032, 0.018, 0.022], c, stone ? M.stone : M.wood, { r: 0.003 });
    P.box([w * 0.3, h * 0.48, 0.016], [0.007, 0.007, 0.006], hex(0xd9a441), M.brass, { r: 0.002 }); P.box([0, -0.006, 0.02], [w * 1.7, 0.014, 0.034], hex(0x9b9184), M.stone, { r: 0.004 });
  });
}

const kits = new Map();
/** Trees as model makers do them: a turned trunk and clumps of flock. */
export function tree(kind) {
  if (kits.has(kind)) return kits.get(kind);
  const P = new Part(); const spec = {
    round: { col: 0x47592a, r: [0.115, 0.105, 0.115], y: 0.2, trunk: 0.014, n: 34 }, olive: { col: 0x67724e, r: [0.12, 0.085, 0.12], y: 0.16, trunk: 0.018, n: 34 }, cypress: { col: 0x233c26, r: [0.05, 0.2, 0.05], y: 0.23, trunk: 0.011, n: 44 },
    bush: { col: 0x55652e, r: [0.06, 0.045, 0.06], y: 0.035, trunk: 0, n: 24 }, flower: { col: 0xa31f58, r: [0.075, 0.06, 0.05], y: 0.05, trunk: 0, n: 30 }, plane: { col: 0x46582a, r: [0.3, 0.2, 0.3], y: 0.46, trunk: 0.045, n: 54 }, poplar: { col: 0x606f30, r: [0.055, 0.21, 0.055], y: 0.27, trunk: 0.01, n: 44 },
  }[kind];
  const { r, y } = spec, base = hex(spec.col), big = Math.max(...r);
  // Several heads make a crown; each is covered in grains of flock.
  const heads = []; reseed(spec.col & 0xffff); const many = kind === "plane" ? 11 : kind === "round" || kind === "olive" ? 6 : 1; for (let i = 0; i < many; i++) { const a = i * 2.4, q = many === 1 ? 0 : Math.sqrt((i + 0.4) / many) * 0.62, up = many === 1 ? 0 : (0.55 - q) * rnd(0.3, 0.9) + rnd(-0.18, 0.12); heads.push([Math.cos(a) * q * r[0], y + up * r[1], Math.sin(a) * q * r[2], many === 1 ? 1 : rnd(0.44, 0.62)]); }
  const f = (px, py, pz) => { let d = 9; for (const h of heads) { const k = Math.hypot((px - h[0]) / r[0], (py - h[1]) / r[1], (pz - h[2]) / r[2]); d = Math.min(d, (k - h[3]) * Math.min(...r)); } if (Math.abs(d) > 0.09) return d * 0.8; const c = cells(px * 34, py * 34, pz * 34), c2 = cells(px * 17 + 9, py * 17, pz * 17); return (d - 0.018 * fbm(px * 14 + spec.col, py * 14, pz * 14, 2) + (c - 0.55) * 0.016 + (c2 - 0.5) * 0.016) * 0.75; };
  const b = 1.32, n = Math.round((big * 2.64) / (kind === "plane" ? 0.0105 : 0.0072)), light = kind === "flower" ? hex(0xd9477f) : kind === "olive" ? hex(0xa3ab84) : kind === "cypress" ? hex(0x4a6a3c) : hex(0x86893f);
  P.sculpt(f, [-r[0] * b, y - r[1] * b, -r[2] * b], [r[0] * b, y + r[1] * b, r[2] * b], n, (p, nn, e) => [shade(blend(base, light, clamp(0.15 + 0.55 * (nn[1] * 0.5 + 0.5) + 0.45 * noise(p[0] * 45, p[1] * 45, p[2] * 45))), 0.72 + 0.5 * clamp(e * 0.7)), M.leaf], { keep: kind === "plane" ? 0.3 : 0.34, err: 0.012, wear: 0.25 });
  if (spec.trunk) { const t = spec.trunk, bark = hex(0x6b4e36); P.bar([0, -0.01, 0], [0.004, y, 0.003], t * 1.25, bark, M.wood, 7, t * 0.7); if (kind === "plane" || kind === "olive") for (let i = 0; i < 5; i++) { const a = i * 1.26, q = r[0] * 0.62; P.bar([0, y * 0.5, 0], [Math.cos(a) * q, y - r[1] * 0.15, Math.sin(a) * q], t * 0.55, bark, M.wood, 5, t * 0.3); } }
  kits.set(kind, P); return P;
}
import { cells } from "./sdf.mjs";
