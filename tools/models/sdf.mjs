// Shapes as distance functions, and a mesher (surface nets) for them.
export const V = (x, y, z) => [x, y, z];
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- noise
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const h = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v), mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w) * 2 - 1;
};
export const fbm = (x, y, z, o = 4) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 7.1; z = z * 2.03 + 3.7; a *= 0.5; } return s; };
/** Distance to the nearest point of a jittered grid. */
export const cells = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let best = 9;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const px = i + a + hash(i + a, j + b, k + c), py = j + b + hash(i + a + 71, j + b + 13, k + c), pz = k + c + hash(i + a, j + b + 37, k + c + 91);
    const d = (px - x) ** 2 + (py - y) ** 2 + (pz - z) ** 2; if (d < best) best = d;
  }
  return Math.sqrt(best);
};

// ---- shapes: each returns f(x, y, z)
export const ball = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (c, r) => (x, y, z) => { // ellipsoid, good near the surface
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]; const k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1; };
export const limb = (a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
  return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; const t = clamp((px * bx + py * by + pz * bz) / bb); return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - mix(ra, rb, t); }; };
export const block = (c, h, r = 0.01) => (x, y, z) => { const qx = Math.abs(x - c[0]) - h[0] + r, qy = Math.abs(y - c[1]) - h[1] + r, qz = Math.abs(z - c[2]) - h[2] + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - r; };
export const cone = (c, r0, r1, h, r = 0.01) => (x, y, z) => { // upright, from c up by h
  const q = Math.hypot(x - c[0], z - c[2]), t = clamp((y - c[1]) / h), rr = mix(r0, r1, t), s = (r0 - r1) / h, d = (q - rr) / Math.hypot(1, s); return Math.max(d, c[1] - y, y - c[1] - h) - r * 0; };
export const ring = (c, R, r, axis = 1) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]]; const a = p[axis]; const q = Math.hypot(p[(axis + 1) % 3], p[(axis + 2) % 3]) - R; return Math.hypot(q, a) - r; };
export const union = (...f) => (x, y, z) => { let d = 1e9; for (const g of f) { const e = g(x, y, z); if (e < d) d = e; } return d; };
export const sun = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) { const e = f[i](x, y, z), h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; };
export const cut = (f, g, k = 0.008) => (x, y, z) => { const a = f(x, y, z), b = -g(x, y, z), h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
export const turn = (f, o, ax, ang) => { const c = Math.cos(ang), s = Math.sin(ang), i = (ax + 1) % 3, j = (ax + 2) % 3; return (x, y, z) => { const p = [x - o[0], y - o[1], z - o[2]]; const u = p[i] * c + p[j] * s, v = -p[i] * s + p[j] * c; p[i] = u; p[j] = v; return f(p[0] + o[0], p[1] + o[1], p[2] + o[2]); }; };
export const mirror = (f) => (x, y, z) => f(Math.abs(x), y, z);
export const bump = (f, g) => (x, y, z) => f(x, y, z) + g(x, y, z);

/** Mesh a distance function inside a box. `n` is the number of cells on the longest side. */
export function mesh(f, lo, hi, n) {
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n;
  const N = [0, 1, 2].map((a) => Math.ceil((hi[a] - lo[a]) / size) + 2), [X, Y, Z] = N;
  const at = (i, j, k) => i + X * (j + Y * k);
  const D = new Float32Array(X * Y * Z).fill(NaN);
  const P = (i, a) => lo[a] + (i - 0.5) * size;
  // Coarse blocks first: leave out what is far from the surface.
  const B = 4, far = size * B * 1.9;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const d = f(P(i + B / 2, 0), P(j + B / 2, 1), P(k + B / 2, 2));
    const skip = Math.abs(d) > far;
    for (let c = k; c < Math.min(k + B, Z); c++) for (let b = j; b < Math.min(j + B, Y); b++) for (let a = i; a < Math.min(i + B, X); a++) D[at(a, b, c)] = skip ? d : f(P(a, 0), P(b, 1), P(c, 2));
  }
  const id = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    const v = []; let m = 0; for (let c = 0; c < 8; c++) { const d = D[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; v.push(d); if (d < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, q = 0;
    for (const [a, b] of E) { if ((v[a] < 0) === (v[b] < 0)) continue; const t = v[a] / (v[a] - v[b]); sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); q++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(P(i + sx / q, 0), P(j + sy / q, 1), P(k + sz / q, 2));
  }
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) {
    const s = D[at(i, j, k)] < 0;
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
    if (s !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s);
  }
  const nor = new Float32Array(pos.length), edge = new Float32Array(pos.length / 3), e = size * 0.6, E2 = size * 1.6;
  for (let i = 0; i < pos.length; i += 3) {
    let [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
    let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    const d = f(x, y, z); if (Math.abs(d) < size) { pos[i] = x -= gx * d; pos[i + 1] = y -= gy * d; pos[i + 2] = z -= gz * d; }
    nor[i] = gx; nor[i + 1] = gy; nor[i + 2] = gz;
    edge[i / 3] = (f(x + E2, y, z) + f(x - E2, y, z) + f(x, y + E2, z) + f(x, y - E2, z) + f(x, y, z + E2) + f(x, y, z - E2) - 6 * f(x, y, z)) / E2;
  }
  return { pos: new Float32Array(pos), nor, edge, idx: new Uint32Array(idx) };
}
