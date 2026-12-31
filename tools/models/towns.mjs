// The towns. Plot: x -0.63..0.63 along the road, z -0.88..0.88 with the road at +z, y up.
import { M, Part, blend, doorIn, hex, reseed, rnd, shade, tree, windowIn } from "./kit.mjs";
import { ball, block, bump, cells, clamp, cone, cut, egg, fbm, limb, mirror, mix, noise, ring, smooth, sun, union } from "./sdf.mjs";

export const PW = 1.26, PD = 1.76;
export const clay = hex(0xb98a68);
/** The ground as a height field with pressed-in sockets. sockets: [x, z, w, d, ry, level] */
export function ground(P, height, paint, sockets, { nx = 60, nz = 84 } = {}) {
  const inS = (x, z, s, grow = 0) => { const c = Math.cos(s[4]), e = Math.sin(s[4]), a = x - s[0], b = z - s[1]; const u = a * c - b * e, v = a * e + b * c; return Math.max(Math.abs(u) - s[2] / 2 - grow, Math.abs(v) - s[3] / 2 - grow); };
  const H = (x, z) => { let y = height(x, z); for (const s of sockets) { const d = inS(x, z, s); y = mix(s[5], y, smooth(0.0, 0.07, d)); if (d < 0.006) y = s[5] - 0.014; } const ed = Math.min(PW / 2 - Math.abs(x), PD / 2 - Math.abs(z)); return y - 0.03 * (1 - smooth(0, 0.035, ed)); };
  const g = [], e = 0.008;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * PW, z = (j / nz - 0.5) * PD, y = H(x, z); const n = [H(x - e, z) - H(x + e, z), 2 * e, H(x, z - e) - H(x, z + e)], l = Math.hypot(...n);
    const s = sockets.some((q) => inS(x, z, q) < 0.008); const [c, m] = s ? [hex(0x8d6a4f), M.ground] : paint(x, z, y, n[1] / l);
    const cur = (H(x + 0.03, z) + H(x - 0.03, z) + H(x, z + 0.03) + H(x, z - 0.03) - 4 * y) / -0.03;
    g.push(P.v([x, y, z], n.map((v) => v / l), c, m, clamp(cur, -1, 1)));
  }
  const W = nx + 1; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * W + i; P.tri(g[q], g[q + W], g[q + W + 1]); P.tri(g[q], g[q + W + 1], g[q + 1]); }
  const side = (pts, n) => { let last; pts.forEach(([x, z], i) => { const y = H(x, z); const a = P.v([x, y, z], n, clay, M.stone, 0.5), b = P.v([x, -0.13, z], n, shade(clay, 0.8), M.stone); if (i) { P.tri(last[0], last[1], b); P.tri(last[0], b, a); } last = [a, b]; }); };
  const rng = (n) => Array.from({ length: n + 1 }, (_, i) => i / n - 0.5);
  side(rng(nx).map((t) => [t * PW, PD / 2]), [0, 0, 1]); side(rng(nx).map((t) => [-t * PW, -PD / 2]), [0, 0, -1]); side(rng(nz).map((t) => [PW / 2, -t * PD]), [1, 0, 0]); side(rng(nz).map((t) => [-PW / 2, t * PD]), [-1, 0, 0]);
  for (const s of sockets) P.lathe([s[0], s[5] - 0.016, s[1]], [[0.016, 0], [0.016, 0.014], [0.011, 0.019], [0, 0.02]], hex(0xd0a046), M.brass, { seg: 10 });
  return H;
}
export const cobble = (x, z, c) => { const k = cells(x * 26, 0.5, z * 26); return shade(c, 0.72 + 0.42 * (1 - k)); };
export const grass = (x, z, a = hex(0x4f6030), b = hex(0x7a7a42)) => blend(a, b, 0.5 + 0.7 * fbm(x * 7, 3, z * 7, 3));
export const plant = (P, H, list) => { for (const [k, x, z, s = 1] of list) P.add(tree(k), { at: [x, H(x, z) - 0.004, z], ry: rnd(0, 6), s: [s * rnd(0.92, 1.08), s * rnd(0.92, 1.1), s * rnd(0.92, 1.08)] }); };
/** Low wall of piled stones. */
export function wall(P, H, pts, h = 0.05, col = hex(0xa89a86)) {
  for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(l / 0.042), ry = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let r = 0; r < Math.round(h / 0.024); r++) for (let k = 0; k < n; k++) { const t = (k + 0.5 + (r % 2 ? 0.4 : 0)) / n; if (t > 1) continue; const x = mix(a[0], b[0], t), z = mix(a[1], b[1], t); P.box([x, H(x, z) + r * 0.023 - 0.005, z], [0.044 * rnd(0.8, 1.05), 0.026 * rnd(0.85, 1.1), 0.036 * rnd(0.8, 1.1)], shade(col, rnd(0.78, 1.12)), M.stone, { r: 0.007, ry: ry + rnd(-0.12, 0.12), cut: 1 }); } }
}
export const RED = hex(0x9a452b);

// ---------------------------------------------------------------- timber
/** An Ottoman town house: stone below, white plaster and dark timber above, storeys that lean out. */
export function konak({ w = 0.34, d = 0.3, floors = 2, plaster = hex(0xf0e6d2), wood = hex(0x4b2d1a), bay = true, n = 4 } = {}) {
  const P = new Part(); const g = 0.13; let y = g;
  P.box([0, 0, 0], [w, g, d], hex(0xb9a98d), M.stone, { r: 0.008 });
  for (let i = 0; i < 9; i++) P.box([rnd(-w / 2.3, w / 2.3), rnd(0.01, g - 0.03), d / 2 + 0.001], [rnd(0.03, 0.05), rnd(0.014, 0.022), 0.006], shade(hex(0xa8977a), rnd(0.8, 1.15)), M.stone, { r: 0.003 });
  doorIn(P, [-w * 0.22, 0, d / 2], 0.062, 0.1, hex(0x6b3d1e)); windowIn(P, [w * 0.22, 0.055, d / 2], 0.04, 0.045, { frame: wood, bars: 1 });
  for (let f = 0; f < floors; f++) {
    const o = 0.035 * (f + 1), W = w + o * 1.5, D = d + o * 1.5, h = 0.155;
    P.box([0, y, 0], [W + 0.012, 0.014, D + 0.012], wood, M.wood, { r: 0.003 });
    P.box([0, y + 0.012, 0], [W, h, D], plaster, M.plaster, { r: 0.006, cut: 0.07 });
    const face = (len, off, ry, k) => P.in({ ry }, () => {
      for (const s of [-1, 1]) P.box([s * (len / 2 - 0.008), y + 0.012, off], [0.016, h, 0.008], wood, M.wood, { r: 0.002 });
      const gap = len / k; for (let i = 0; i < k; i++) windowIn(P, [(i - (k - 1) / 2) * gap * 0.92, y + 0.046, off], gap * 0.5, 0.088, { frame: wood, bars: 1 });
      P.box([0, y + 0.036, off], [len, 0.008, 0.007], wood, M.wood, { r: 0.002 }); P.box([0, y + h - 0.014, off], [len, 0.009, 0.007], wood, M.wood, { r: 0.002 });
      if (f === 0) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * len * 0.29; P.bar([x, y - 0.052, off - 0.05], [x, y + 0.004, off - 0.002], 0.0055, wood, M.wood, 5); }
    });
    face(W, D / 2, 0, n); face(D, W / 2, Math.PI / 2, 3); face(D, W / 2, -Math.PI / 2, 3); face(W, D / 2, Math.PI, 3);
    if (bay && f === floors - 1) { P.box([0, y + 0.004, D / 2 + 0.022], [W * 0.4, h + 0.03, 0.06], plaster, M.plaster, { r: 0.005 }); for (const s of [-1, 1]) { P.box([s * W * 0.2, y + 0.002, D / 2 + 0.052], [0.012, h + 0.03, 0.008], wood, M.wood, { r: 0.002 }); windowIn(P, [s * W * 0.1, y + 0.046, D / 2 + 0.053], W * 0.13, 0.095, { frame: wood, bars: 0 }); P.bar([s * W * 0.15, y - 0.05, D / 2 - 0.01], [s * W * 0.15, y + 0.003, D / 2 + 0.045], 0.005, wood, M.wood, 5); } P.box([0, y + 0.036, D / 2 + 0.053], [W * 0.41, 0.007, 0.007], wood, M.wood, { r: 0.002 }); }
    y += h + 0.012;
  }
  const o = 0.035 * floors * 1.5 + 0.12; P.box([0, y - 0.004, 0], [w + o - 0.02, 0.012, d + o - 0.02], shade(wood, 1.25), M.wood, { r: 0.003 }); P.roof([0, y + 0.008, 0], w + o, d + o, 0.12, RED, { rows: 6 });
  P.box([w * 0.24, y + 0.05, -d * 0.12], [0.036, 0.11, 0.036], hex(0xe3d6bf), M.plaster, { r: 0.004 }); P.box([w * 0.24, y + 0.158, -d * 0.12], [0.048, 0.012, 0.048], RED, M.stone, { r: 0.003 });
  return P;
}
export function safranbolu() {
  reseed(11); const S = [[-0.35, 0.34, 0.35, 0.31, 0.06, 0.03], [0.31, 0.42, 0.33, 0.31, -0.08, 0.02], [0.27, -0.14, 0.37, 0.31, 0.05, 0.12], [-0.3, -0.42, 0.24, 0.24, 0, 0.27]];
  const base = new Part(); const path = (x, z) => Math.abs(x - 0.02 - 0.1 * Math.sin(z * 3.2)) - 0.085 - 0.05 * smooth(0.55, 0.85, z);
  const h = (x, z) => 0.015 + 0.27 * smooth(0.25, -0.7, z) * smooth(0.55, -0.35, x) + 0.1 * smooth(0.3, -0.25, z) + 0.014 * fbm(x * 5, 0, z * 5) - 0.012 * smooth(0.02, -0.02, path(x, z));
  const H = ground(base, h, (x, z) => path(x, z) < 0 ? [cobble(x, z, hex(0xb3a48c)), M.stone] : [grass(x, z), M.ground], S);
  wall(base, H, [[-0.14, 0.12], [-0.58, 0.1]]); wall(base, H, [[0.5, 0.16], [0.13, 0.17]]);
  plant(base, H, [["poplar", -0.55, -0.1, 1.1], ["poplar", -0.06, -0.62, 1.2], ["round", 0.54, -0.5, 1.15], ["round", 0.12, -0.55, 0.9], ["bush", -0.55, 0.72, 1], ["bush", 0.53, 0.75, 1.1], ["round", -0.52, -0.7, 1], ["bush", 0.0, 0.1, 0.8], ["bush", -0.12, 0.62, 0.7], ["round", 0.4, -0.75, 1.1]]);
  const hs = [konak({ floors: 2, n: 4 }), konak({ floors: 2, plaster: hex(0xe9d3a6), n: 3, w: 0.31 }), konak({ floors: 2, w: 0.36, n: 5, plaster: hex(0xf3ecdf) })].map((q, i) => new Part().add(q, { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  // The clock tower on its hill.
  const L = new Part(), sand = hex(0xcdb78f); L.in({ at: [S[3][0], S[3][5] - 0.013, S[3][1]] }, () => {
    L.box([0, 0, 0], [0.23, 0.05, 0.23], shade(sand, 0.85), M.stone); L.box([0, 0.05, 0], [0.155, 0.34, 0.155], sand, M.stone, { cut: 0.05 }); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) for (const t of [-1, 1]) L.box([s * 0.073, 0.055 + i * 0.042, t * 0.073], [i % 2 ? 0.03 : 0.02, 0.036, i % 2 ? 0.02 : 0.03], shade(sand, rnd(0.8, 0.95)), M.stone, { r: 0.004 });
    L.box([0, 0.39, 0], [0.19, 0.022, 0.19], shade(sand, 0.9), M.stone, { r: 0.004 }); L.box([0, 0.41, 0], [0.145, 0.14, 0.145], sand, M.stone, { r: 0.005 });
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) L.in({ ry }, () => { L.in({ at: [0, 0.48, 0.073], rx: Math.PI / 2 }, () => L.lathe([0, 0, 0], [[0.05, -0.004], [0.05, 0.008], [0.043, 0.01], [0.043, 0.006], [0, 0.006]], hex(0xfff3d2), M.window, { seg: 22, colour: (u, i) => (i < 2 ? hex(0x5b4630) : hex(0xffe2a8)) })); L.bar([0, 0.48, 0.082], [0, 0.51, 0.082], 0.0028, hex(0x1d1712), M.brass, 5); L.bar([0, 0.48, 0.082], [0.02, 0.47, 0.082], 0.0032, hex(0x1d1712), M.brass, 5); });
    doorIn(L, [0, 0.05, 0.078], 0.05, 0.085, hex(0x5b3a20)); L.roof([0, 0.552, 0], 0.2, 0.2, 0.12, hex(0x6d5a4a), { rows: 4, m: M.wood }); L.lathe([0, 0.67, 0], [[0.008, 0], [0.014, 0.012], [0.004, 0.025], [0.002, 0.06], [0, 0.062]], hex(0xd9a441), M.brass, { seg: 8 });
  });
  return { base, houses: hs, landmark: L, flag: [0.55, H(0.55, 0.56), 0.56] };
}

// ---------------------------------------------------------------- white
export const BLUE = hex(0x2f6fa3), LIME = hex(0xf4efe4);
export function whiteHouse({ w = 0.34, d = 0.3, h = 0.21, up = 0, door = BLUE, shutters = BLUE, bough = true, stone = false, pergola = false } = {}) {
  const P = new Part(); P.box([0, 0, 0], [w, h, d], LIME, M.plaster, { r: 0.014, cut: 0.06 });
  P.box([0, h - 0.004, 0], [w - 0.012, 0.03, d - 0.012], LIME, M.plaster, { r: 0.01 }); P.box([0, h + 0.012, 0], [w - 0.055, 0.016, d - 0.055], hex(0xcfc3ae), M.plaster, { r: 0.002 });
  if (stone) for (let i = 0; i < 26; i++) { const s = rnd() > 0.5 ? 1 : -1; P.box([s * (w / 2 - rnd(0.012, 0.03)), rnd(0, h - 0.03), d / 2 + 0.0005], [rnd(0.026, 0.045), 0.02, 0.006], shade(hex(0xd0b48c), rnd(0.85, 1.1)), M.stone, { r: 0.003 }); }
  const dx = -w * 0.2; doorIn(P, [dx, 0, d / 2], 0.062, 0.115, door, { stone: hex(0xe5dccb) }); windowIn(P, [w * 0.21, 0.065, d / 2], 0.046, 0.066, { frame: hex(0xf7f3ea), shutters });
  windowIn(P, [w / 2, 0.075, 0.03], 0.044, 0.062, { frame: hex(0xf7f3ea), shutters, ry: Math.PI / 2 }); windowIn(P, [-w / 2, 0.075, -0.03], 0.044, 0.062, { frame: hex(0xf7f3ea), shutters, ry: -Math.PI / 2 }); windowIn(P, [0, 0.075, -d / 2], 0.044, 0.062, { frame: hex(0xf7f3ea), shutters, ry: Math.PI });
  if (up) { const s = up > 0 ? 1 : -1; P.box([s * w * 0.2, h, -d * 0.12], [w * 0.56, 0.17, d * 0.7], LIME, M.plaster, { r: 0.013, cut: 0.06 }); P.box([s * w * 0.2, h + 0.164, -d * 0.12], [w * 0.56 - 0.014, 0.026, d * 0.7 - 0.014], LIME, M.plaster, { r: 0.008 }); windowIn(P, [s * w * 0.2, h + 0.055, d * 0.23], 0.05, 0.07, { frame: hex(0xf7f3ea), shutters }); windowIn(P, [s * w * 0.2 + s * w * 0.28, h + 0.055, -d * 0.1], 0.042, 0.062, { frame: hex(0xf7f3ea), shutters, ry: (s * Math.PI) / 2 });
    for (let i = 0; i < 7; i++) P.box([-s * (w / 2 + 0.03), 0, d / 2 - 0.045 - i * 0.034], [0.062, 0.03 * (i + 1), 0.036], LIME, M.plaster, { r: 0.005 }); }
  P.lathe([w * 0.36, h + 0.02, -d * 0.36], [[0.018, 0], [0.018, 0.05], [0.026, 0.056], [0.026, 0.064], [0.012, 0.075], [0, 0.076]], LIME, M.plaster, { seg: 10 });
  if (pergola) { const wd = hex(0x9a7a56); for (const x of [-0.14, 0.02]) for (const z of [0.02, 0.13]) P.bar([x, 0, d / 2 + z], [x, 0.135, d / 2 + z], 0.006, wd, M.wood); for (let i = 0; i < 6; i++) P.bar([-0.16 + i * 0.04, 0.138, d / 2], [-0.16 + i * 0.04, 0.138, d / 2 + 0.15], 0.0045, wd, M.wood, 5); P.add(tree("bush"), { at: [-0.06, 0.12, d / 2 + 0.07], s: [1.5, 0.5, 1.2] }); }
  if (bough) { P.add(tree("flower"), { at: [dx - 0.055, 0.1, d / 2 + 0.012], s: [0.8, 1.2, 0.7] }); P.add(tree("flower"), { at: [dx + 0.01, 0.125, d / 2 + 0.014], s: [0.9, 0.6, 0.6] }); P.bar([dx - 0.06, 0, d / 2 + 0.02], [dx - 0.055, 0.12, d / 2 + 0.012], 0.005, hex(0x6b4e36), M.wood, 5); }
  P.lathe([w * 0.42, 0, d / 2 + 0.03], [[0.013, 0], [0.02, 0.016], [0.022, 0.026], [0.015, 0.03], [0, 0.03]], hex(0xb5522f), M.stone, { seg: 10 }); P.add(tree("bush"), { at: [w * 0.42, 0.022, d / 2 + 0.03], s: 0.38 });
  return P;
}
export function alacati() {
  reseed(23); const S = [[-0.33, 0.4, 0.35, 0.31, 0.1, 0.02], [0.32, 0.46, 0.33, 0.29, -0.12, 0.02], [0.36, -0.08, 0.33, 0.29, 0.02, 0.07], [-0.2, -0.45, 0.3, 0.3, 0, 0.26]];
  const base = new Part(), path = (x, z) => Math.abs(x + 0.02 + 0.06 * Math.sin(z * 4)) - 0.08;
  const h = (x, z) => 0.012 + 0.26 * smooth(0.62, 0.12, Math.hypot((x + 0.2) * 0.95, z + 0.45)) + 0.055 * smooth(0.3, 0, z) + 0.01 * fbm(x * 6, 4, z * 6) - 0.008 * smooth(0.02, -0.02, path(x, z));
  const H = ground(base, h, (x, z, y) => path(x, z) < 0 && z > 0.02 ? [cobble(x, z, hex(0xd8cdb6)), M.stone] : [blend(hex(0x9c8850), hex(0x6a703e), 0.5 + fbm(x * 8, 9, z * 8)), M.ground], S);
  wall(base, H, [[-0.12, 0.1], [-0.58, 0.02]], 0.045, hex(0xc9bda5)); wall(base, H, [[0.12, -0.5], [0.58, -0.42]], 0.045, hex(0xc9bda5));
  plant(base, H, [["olive", -0.53, -0.14, 1.05], ["olive", 0.44, -0.62, 1.2], ["olive", 0.14, -0.74, 1], ["cypress", 0.57, -0.3, 0.9], ["bush", -0.56, 0.72, 0.9], ["flower", 0.56, 0.72, 0.8], ["bush", 0.1, 0.22, 0.8], ["olive", -0.55, -0.72, 0.9]]);
  const hs = [whiteHouse({ up: 1, stone: true, door: hex(0x3f7d8c), shutters: hex(0x3f7d8c) }), whiteHouse({ up: -1, w: 0.32, door: hex(0x5a8f6a), shutters: hex(0x5a8f6a), pergola: true }), whiteHouse({ stone: true, w: 0.32, d: 0.28 })].map((q, i) => new Part().add(q, { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  const L = new Part(), o = [S[3][0], S[3][5] - 0.013, S[3][1]];
  L.in({ at: o }, () => { L.lathe([0, 0, 0], [[0.152, 0], [0.152, 0.02], [0.142, 0.03], [0.122, 0.34], [0.128, 0.345], [0.128, 0.36], [0.116, 0.364]], LIME, M.plaster, { seg: 30, wob: 0.02 }); L.lathe([0, 0.36, 0], [[0.142, -0.004], [0.144, 0.006], [0.1, 0.075], [0.05, 0.14], [0, 0.17]], hex(0x6d5038), M.tile, { seg: 26, colour: (u, i) => shade(hex(0x77583d), 0.8 + 0.35 * ((u * 26) % 2 < 1)) }); L.lathe([0, 0.52, 0], [[0.01, 0], [0.013, 0.014], [0, 0.028]], hex(0xd9a441), M.brass, { seg: 8 });
    doorIn(L, [0, 0.02, 0.137], 0.066, 0.12, BLUE, { stone: hex(0xe5dccb) }); windowIn(L, [0, 0.22, 0.123], 0.042, 0.05, { frame: BLUE }); for (const s of [1, -1]) windowIn(L, [s * 0.126, 0.18, 0], 0.036, 0.045, { frame: BLUE, ry: (s * Math.PI) / 2 }); L.bar([0, 0.385, 0.05], [0, 0.395, 0.19], 0.012, hex(0x5b3f28), M.wood, 8); });
  // The wheel: twelve spars and their cloth.
  const W = new Part(), wd = hex(0x7a5a3c); W.lathe([0, 0, 0], [[0, -0.012], [0.02, -0.01], [0.02, 0.01], [0, 0.016]], wd, M.wood, { seg: 10 }); W.stack = [];
  const Wh = new Part(); Wh.in({ rx: Math.PI / 2 }, () => Wh.add(W)); const R = 0.25;
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = a + 0.5; const p = [Math.cos(a) * R, Math.sin(a) * R, 0], q = [Math.cos(b) * R * 0.98, Math.sin(b) * R * 0.98, 0.012]; Wh.bar([0, 0, 0], p, 0.0055, wd, M.wood, 6, 0.0035); Wh.bar(p, [Math.cos(a + Math.PI / 4) * R, Math.sin(a + Math.PI / 4) * R, 0], 0.0018, hex(0xd8cbb0), M.cloth, 4);
    const c = hex(0xf3ead6), m = [Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, 0]; for (const s of [1, -1]) { const n = [0.1 * Math.cos(a + 0.8), 0.1 * Math.sin(a + 0.8), s]; const v = [Wh.v([m[0], m[1], 0.003 * s], n, shade(c, 0.9), M.cloth), Wh.v([p[0] * 0.97, p[1] * 0.97, 0.003 * s], n, c, M.cloth), Wh.v([q[0] * 0.88, q[1] * 0.88, q[2] + 0.018 + 0.003 * s], n, c, M.cloth)]; s > 0 ? Wh.tri(...v) : Wh.tri(v[1], v[0], v[2]); } }
  return { base, houses: hs, landmark: L, movers: [{ name: "wheel", part: Wh, at: [o[0], o[1] + 0.395, o[2] + 0.2], group: 4 }], flag: [0.56, H(0.56, 0.2), 0.2] };
}
export function bodrum() {
  reseed(31); const S = [[-0.32, 0.4, 0.35, 0.31, -0.06, 0.03], [0.3, 0.3, 0.35, 0.31, 0.08, 0.05], [-0.3, -0.12, 0.33, 0.29, 0.04, 0.14], [0.22, -0.5, 0.4, 0.4, 0, 0.2]];
  const base = new Part(), path = (x, z) => Math.abs(x - 0.0 + 0.05 * Math.sin(z * 5)) - 0.07;
  const h = (x, z) => 0.012 + 0.19 * smooth(0.45, -0.5, z) + 0.016 * fbm(x * 4, 8, z * 4) - 0.008 * smooth(0.02, -0.02, path(x, z));
  const H = ground(base, h, (x, z) => path(x, z) < 0 ? [cobble(x, z, hex(0xe2d9c6)), M.stone] : [blend(hex(0x9a8654), hex(0x626b3a), 0.5 + fbm(x * 7, 2, z * 7)), M.ground], S);
  wall(base, H, [[-0.1, 0.12], [-0.58, 0.14]], 0.045, hex(0xdcd2bd)); wall(base, H, [[0.09, 0.02], [0.58, -0.02]], 0.045, hex(0xdcd2bd));
  plant(base, H, [["cypress", -0.57, 0.02, 0.9], ["olive", 0.55, 0.68, 0.85], ["flower", -0.57, 0.72, 1.1], ["olive", -0.52, -0.55, 1.1], ["cypress", -0.08, -0.45, 1], ["cypress", 0.57, -0.14, 0.95], ["bush", 0.13, 0.7, 0.8], ["olive", -0.2, -0.76, 1], ["olive", 0.52, -0.78, 0.9]]);
  const hs = [whiteHouse({ up: 1, w: 0.35 }), whiteHouse({ up: -1, pergola: true }), whiteHouse({ w: 0.32, d: 0.28 })].map((q, i) => new Part().add(q, { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  // The knights' castle.
  const L = new Part(), st = hex(0xb7ab96); L.in({ at: [S[3][0], S[3][5] - 0.013, S[3][1]] }, () => {
    const teeth = (x, y, z, w, d, ry = 0) => { const n = Math.round(w / 0.036); for (let i = 0; i < n; i++) if (i % 2 === 0) for (const s of [-1, 1]) L.in({ at: [x, y, z], ry }, () => L.box([(i - (n - 1) / 2) * 0.036, 0, s * (d / 2 - 0.009)], [0.03, 0.028, 0.018], shade(st, rnd(0.9, 1.05)), M.stone, { r: 0.004 })); };
    const tower = (x, z, w, h) => { L.box([x, 0, z], [w, h, w], st, M.stone, { r: 0.007, cut: 0.06 }); L.box([x, h - 0.004, z], [w + 0.02, 0.022, w + 0.02], shade(st, 1.05), M.stone, { r: 0.004 }); teeth(x, h + 0.016, z, w + 0.02, w + 0.02); teeth(x, h + 0.016, z, w + 0.02, w + 0.02, Math.PI / 2); for (let i = 0; i < 18; i++) L.box([x + rnd(-w / 2.4, w / 2.4), rnd(0.01, h - 0.03), z + w / 2], [rnd(0.02, 0.036), 0.016, 0.006], shade(st, rnd(0.78, 1.12)), M.stone, { r: 0.003 }); windowIn(L, [x, h * 0.62, z + w / 2 + 0.001], 0.018, 0.045, { frame: shade(st, 0.7), bars: 0, sill: false }); };
    L.box([0, 0, 0.13], [0.38, 0.13, 0.05], st, M.stone); teeth(0, 0.125, 0.13, 0.36, 0.05); L.box([-0.15, 0, 0], [0.05, 0.13, 0.28], st, M.stone); L.box([0.16, 0, 0], [0.05, 0.13, 0.28], st, M.stone); tower(-0.1, -0.08, 0.14, 0.36); tower(0.1, -0.03, 0.12, 0.28); L.lathe([0.17, 0, 0.13], [[0.055, 0], [0.05, 0.19], [0.058, 0.195], [0.058, 0.215], [0.045, 0.216]], st, M.stone, { seg: 16, wob: 0.03 }); doorIn(L, [-0.03, 0, 0.158], 0.05, 0.08, hex(0x4b3020), { stone: shade(st, 0.8) });
  });
  return { base, houses: hs, landmark: L, flag: [0.57, H(0.57, 0.5), 0.5] };
}

// ---------------------------------------------------------------- rock
export const TUFF = hex(0xe3bf98), ROSE = hex(0xd79c7c), CREAM = hex(0xf2dfc2), BASALT = hex(0x5e4a42);
export const strata = (p, e) => { const b = p[1] * 11 + 0.7 * fbm(p[0] * 5, p[1] * 3, p[2] * 5, 3); const t = 0.5 + 0.5 * Math.sin(b * 2.3); return shade(blend(blend(TUFF, ROSE, t * 0.75), CREAM, 0.35 * (0.5 + 0.5 * Math.sin(b * 5.1 + 1))), 0.94 + 0.12 * clamp(e, -1, 1)); };
/** A fairy chimney: soft tuff worn to a cone, a hard cap on top. */
export const chimney = (x, z, r, h, y = 0, lean = 0) => { const q = h * 0.12; const body = (px, py, pz) => { const t = clamp((py - y) / h), a = px - x - lean * t, b = pz - z; const an = Math.atan2(b, a); const R = r * (1.06 - 0.74 * t ** 0.85 + 0.12 * Math.sin(t * 7 + x * 20)) * (1 + 0.05 * Math.sin(an * 5 + t * 3) + 0.05 * noise(a * 16, py * 7, b * 16)); const d = (Math.hypot(a, b) - R) * 0.86; return Math.max(d, y - 0.05 - py, py - y - h); };
  const cap = (px, py, pz) => { const a = px - x - lean, b = pz - z, k = 1 + 0.18 * noise(a * 14 + 4, py * 14, b * 14); return egg([0, y + h + q * 0.35, 0], [r * 0.6 * k, q * 0.95, r * 0.56 * k])(a, py, b) * 0.8; }; return { body, cap }; };
export function goreme() {
  reseed(41); const S = [[-0.33, 0.42, 0.32, 0.28, 0.08, 0.03], [0.35, 0.4, 0.3, 0.28, -0.1, 0.03], [0.34, -0.08, 0.3, 0.28, 0.05, 0.08], [-0.24, -0.42, 0.42, 0.42, 0, 0.13]];
  const base = new Part(), path = (x, z) => Math.abs(x - 0.02 - 0.07 * Math.sin(z * 4 + 1)) - 0.07;
  const h = (x, z) => 0.012 + 0.13 * smooth(0.4, -0.5, z) + 0.03 * fbm(x * 5, 5, z * 5) * smooth(0.6, 0.2, z) + 0.02 * smooth(0.4, 0.6, Math.abs(x)) - 0.006 * smooth(0.02, -0.02, path(x, z));
  const H = ground(base, h, (x, z, y) => [path(x, z) < 0 ? shade(CREAM, 0.92 + 0.1 * noise(x * 60, 1, z * 60)) : blend(strata([x, y * 3 + 0.2 * fbm(x * 3, 1, z * 3), z], 0), hex(0xa9a05e), clamp(fbm(x * 9, 6, z * 9) * 2.2 - 0.2)), M.ground], S);
  const c = [chimney(0.53, -0.62, 0.115, 0.44, 0.08), chimney(0.33, -0.72, 0.1, 0.33, 0.09), chimney(0.12, -0.76, 0.08, 0.26, 0.1), chimney(-0.56, 0.05, 0.075, 0.22, 0.05), chimney(0.57, -0.36, 0.065, 0.2, 0.06)];
  base.sculpt(sun(0.03, ...c.map((q) => q.body)), [-0.66, 0, -0.86], [0.66, 0.6, 0.2], 150, (p, n, e) => [strata(p, e), M.stone], { keep: 0.32, err: 0.003 }); base.sculpt(union(...c.map((q) => q.cap)), [-0.66, 0, -0.86], [0.66, 0.7, 0.2], 150, (p, n, e) => [shade(BASALT, 0.9 + 0.3 * noise(p[0] * 30, p[1] * 30, p[2] * 30)), M.stone], { keep: 0.3, err: 0.003 });
  windowIn(base, [0.53, 0.25, -0.525], 0.026, 0.036, { frame: hex(0x7a5236), bars: 0 }); plant(base, H, [["poplar", -0.55, 0.72, 0.75], ["bush", 0.55, 0.72, 0.8], ["bush", -0.05, 0.1, 0.6], ["poplar", 0.12, -0.34, 0.8], ["bush", 0.18, 0.12, 0.7]]);
  // House one: a chimney lived in, with a cut-stone front.
  const cave = (r, h, front, seedN) => { const P = new Part(); reseed(seedN); const q = chimney(0, -0.03, r, h, 0, 0.012); const holes = [block([0, h * 0.44, r * 0.6], [0.02, 0.026, 0.12], 0.012), block([-0.052, h * 0.4, r * 0.6], [0.013, 0.018, 0.12], 0.009), block([0.052, h * 0.4, r * 0.6], [0.013, 0.018, 0.12], 0.009), block([0, h * 0.66, r * 0.5], [0.012, 0.016, 0.12], 0.008)];
    P.sculpt(cut(q.body, union(...holes)), [-r * 1.3, -0.02, -r * 1.5], [r * 1.3, h + 0.02, r * 1.4], 84, (p, n, e) => { const deep = p[2] < r * 0.62 && holes.some((o) => o(p[0], p[1], p[2]) < 0.006) && n[2] > 0.5; return deep ? [hex(0xffc46a), M.window] : [strata(p, e), M.stone]; }, { keep: 0.4, err: 0.003 }); P.sculpt(q.cap, [-r, h - 0.1, -r], [r, h + 0.12, r], 40, (p) => [shade(BASALT, 0.9 + 0.3 * noise(p[0] * 30, p[1] * 30, p[2] * 30)), M.stone], { keep: 0.4 });
    if (front) { const w = 0.28, y = 0.115, z = r * 0.72; P.box([0, 0, z], [w, y, 0.13], CREAM, M.stone, { r: 0.006, cut: 0.05 }); for (let r2 = 0; r2 < 5; r2++) for (let i = 0; i < 6; i++) P.box([(i - 2.5 + (r2 % 2 ? 0.35 : 0)) * 0.044, 0.004 + r2 * 0.022, z + 0.064], [0.04, 0.019, 0.006], shade(CREAM, rnd(0.82, 1.03)), M.stone, { r: 0.003, cut: 1 }); P.box([0, y - 0.003, z], [w + 0.02, 0.014, 0.15], shade(CREAM, 1.03), M.stone, { r: 0.004 }); doorIn(P, [-0.06, 0, z + 0.067], 0.052, 0.084, hex(0x8a4b2a), { stone: CREAM }); windowIn(P, [0.055, 0.035, z + 0.068], 0.04, 0.045, { frame: hex(0x8a4b2a), arch: true }); for (let i = 0; i < 7; i++) P.lathe([(i - 3) * 0.04, y + 0.01, z + 0.062], [[0.006, 0], [0.008, 0.01], [0.004, 0.02], [0.007, 0.03]], CREAM, M.stone, { seg: 6 }); P.box([0, y + 0.038, z + 0.062], [w + 0.01, 0.008, 0.016], CREAM, M.stone, { r: 0.002 }); }
    return P; };
  const hs = [cave(0.125, 0.33, true, 5), cave(0.115, 0.3, true, 6), cave(0.12, 0.37, true, 9)].map((q, i) => new Part().add(q, { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  const L = new Part(), o = [S[3][0], S[3][5] - 0.013, S[3][1]]; L.in({ at: o }, () => { const k = [chimney(-0.09, 0.02, 0.125, 0.5, 0, 0.02), chimney(0.09, 0.05, 0.1, 0.38, 0, -0.01), chimney(0.02, -0.12, 0.1, 0.43, 0, 0)]; const holes = [[-0.085, 0.16, 0.13], [-0.12, 0.25, 0.1], [-0.05, 0.25, 0.1], [0.09, 0.15, 0.14], [0.09, 0.23, 0.11], [-0.08, 0.34, 0.08]].map(([x, y, z]) => block([x, y, z], [0.013, 0.018, 0.06], 0.009));
    L.sculpt(cut(sun(0.05, ...k.map((q) => q.body)), union(...holes)), [-0.24, -0.02, -0.26], [0.24, 0.55, 0.22], 120, (p, n, e) => holes.some((q) => q(p[0], p[1], p[2]) < 0.005) && n[2] > 0.5 ? [hex(0xffc46a), M.window] : [strata(p, e), M.stone], { keep: 0.35, err: 0.003 }); L.sculpt(union(...k.map((q) => q.cap)), [-0.24, 0.25, -0.26], [0.24, 0.65, 0.22], 90, (p) => [shade(BASALT, 0.9 + 0.3 * noise(p[0] * 30, p[1] * 30, p[2] * 30)), M.stone], { keep: 0.35 }); doorIn(L, [-0.085, 0, 0.152], 0.05, 0.082, hex(0x8a4b2a), { stone: CREAM }); });
  // The balloon.
  const B = new Part(), g = [hex(0xc6452e), hex(0xf0dcb4), hex(0x1f5fa0), hex(0xf0dcb4)]; const prof = []; for (let i = 0; i <= 22; i++) { const t = i / 22, a = -Math.PI / 2 + t * Math.PI; prof.push([0.16 * Math.cos(a) ** (a < 0 ? 0.78 : 1) * (a < 0 ? 0.35 + 0.65 * smooth(-1.5, -0.2, a) : 1) + (t === 0 ? 0.03 : 0), 0.17 * Math.sin(a) - (a < 0 ? 0.045 * smooth(0, -1.5, a) : 0)]); }
  B.lathe([0, 0.3, 0], prof, g[0], M.cloth, { seg: 32, colour: (u) => g[Math.floor(u * 16 - 1e-6) % 4 < 0 ? 0 : Math.floor(u * 16 - 1e-6) % 4] }); B.box([0, 0, 0], [0.05, 0.036, 0.05], hex(0x8a5f36), M.cloth, { r: 0.006 }); B.box([0, 0.034, 0], [0.056, 0.007, 0.056], hex(0x5b3a20), M.wood, { r: 0.003 }); for (const a of [1, -1]) for (const b of [1, -1]) B.bar([a * 0.023, 0.036, b * 0.023], [a * 0.022, 0.09, b * 0.022], 0.0014, hex(0x4a3524), M.cloth, 4);
  return { base, houses: hs, landmark: L, movers: [{ name: "balloon", part: B, at: [o[0] + 0.2, o[1] + 0.62, o[2] + 0.12], group: 4 }], flag: [0.57, H(0.57, 0.16), 0.16] };
}

// ---------------------------------------------------------------- marble
export const MARBLE = hex(0xe9e1d2), ANDESITE = hex(0x9a9186);
export function stoneHouse({ w = 0.32, d = 0.27, h = 0.17 } = {}) { const P = new Part(); P.box([0, 0, 0], [w, h, d], ANDESITE, M.stone, { r: 0.008, cut: 0.07 }); for (const [ry, l, o] of [[0, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]]) P.in({ ry }, () => { for (let r = 0; r < 7; r++) for (let i = 0; i < Math.floor(l / 0.045); i++) P.box([-l / 2 + 0.028 + i * 0.045 + (r % 2 ? 0.012 : 0), 0.003 + r * 0.0235, o], [0.042 * rnd(0.75, 1), 0.021, 0.007], shade(blend(ANDESITE, hex(0xb7a488), rnd()), rnd(0.8, 1.12)), M.stone, { r: 0.004, cut: 1 }); });
  doorIn(P, [-w * 0.2, 0, d / 2 + 0.004], 0.056, 0.1, hex(0x3f6b5c), { stone: hex(0xcfc4b2) }); windowIn(P, [w * 0.2, 0.06, d / 2 + 0.005], 0.044, 0.055, { frame: hex(0x3f6b5c) }); windowIn(P, [w / 2 + 0.005, 0.06, 0], 0.04, 0.05, { frame: hex(0x3f6b5c), ry: Math.PI / 2 }); P.roof([0, h, 0], w + 0.07, d + 0.07, 0.095, hex(0x8f4a32), { rows: 5, gable: ANDESITE }); P.box([w * 0.3, h + 0.02, -0.04], [0.036, 0.1, 0.036], ANDESITE, M.stone); return P; }
export function assos() {
  reseed(53); const S = [[-0.34, 0.45, 0.33, 0.28, 0.08, 0.02], [0.34, 0.48, 0.33, 0.28, -0.08, 0.02], [0.4, 0.06, 0.32, 0.28, 0.0, 0.06], [-0.02, -0.4, 0.86, 0.62, 0, 0.3]];
  const base = new Part(), path = (x, z) => Math.abs(x + 0.05 + 0.16 * Math.sin(z * 4.2 + 0.6)) - 0.055; const rock = (x, z) => smooth(0.12, -0.02, Math.max(Math.abs(x + 0.02) - 0.44, Math.abs(z + 0.42) - 0.33) + 0.07 * fbm(x * 6, 3, z * 6));
  const h = (x, z) => 0.012 + 0.29 * rock(x, z) + 0.04 * smooth(0.35, 0, z) + 0.012 * fbm(x * 6, 8, z * 6) + 0.02 * rock(x, z) * noise(x * 14, 2, z * 14);
  const H = ground(base, h, (x, z, y, up) => up < 0.8 ? [shade(blend(hex(0xa79a88), hex(0x7d7468), 0.5 + fbm(x * 12, y * 12, z * 12)), 1), M.stone] : path(x, z) < 0 && z > 0 ? [shade(hex(0xc9b893), 0.95 + 0.1 * noise(x * 50, 1, z * 50)), M.ground] : [blend(hex(0x8c8448), hex(0x5e6935), 0.5 + fbm(x * 8, 1, z * 8)), M.ground], S.slice(0, 3)); H(0, 0);
  plant(base, H, [["olive", -0.55, 0.1, 1], ["olive", -0.12, 0.2, 0.8], ["olive", 0.14, 0.76, 0.8], ["bush", -0.57, 0.76, 0.8], ["olive", 0.56, -0.3, 0.8], ["bush", 0.1, 0.18, 0.7], ["cypress", -0.58, -0.2, 0.8]]);
  const drum = (P, x, y, z, n, r = 0.032) => { for (let i = 0; i < n; i++) P.lathe([x + rnd(-0.0015, 0.0015), y + i * 0.062, z], [[r * (1 - i * 0.03), 0], [r * (1 - i * 0.03 - 0.025), 0.06], [r * 0.7, 0.0615]], shade(MARBLE, rnd(0.88, 1.04)), M.stone, { seg: 16, wob: 0.035 }); return y + n * 0.062; };
  const ty = 0.3; for (const [x, z, r] of [[0.3, -0.08, 0.3], [0.46, -0.16, 1], [-0.4, -0.06, 2]]) base.in({ at: [x, H(x, z) + 0.028, z], rz: Math.PI / 2, ry: r }, () => drum(base, 0, -0.03, 0, 1));
  const hs = [stoneHouse(), stoneHouse({ w: 0.31 }), stoneHouse({ w: 0.3 })].map((q, i) => new Part().add(q, { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  const L = new Part(); L.in({ at: [-0.02, ty - 0.012, -0.42] }, () => {
    for (let k = 0; k < 3; k++) { const w = 0.84 - k * 0.05, d = 0.56 - k * 0.05; L.box([0, k * 0.022, 0], [w, 0.023, d], shade(MARBLE, 0.92 + k * 0.03), M.stone, { r: 0.004, cut: 0.08 }); }
    const y0 = 0.066, cx = [-0.32, -0.192, -0.064, 0.064, 0.192, 0.32], tall = { f: [5, 5, 5, 5, 2, 5], b: [5, 5, 3, 5, 5, 1] }; const cap = (x, y, z) => { L.lathe([x, y, z], [[0.027, 0], [0.04, 0.016], [0.041, 0.02]], MARBLE, M.stone, { seg: 16 }); L.box([x, y + 0.019, z], [0.086, 0.016, 0.086], MARBLE, M.stone, { r: 0.003 }); };
    for (const [k, z] of [["f", 0.19], ["b", -0.19]]) cx.forEach((x, i) => { const y = drum(L, x, y0, z, tall[k][i]); if (tall[k][i] === 5) cap(x, y, z); }); for (const z of [-0.063, 0.063]) { const y = drum(L, -0.32, y0, z, 5); cap(-0.32, y, z); drum(L, 0.32, y0, z, z > 0 ? 3 : 1); }
    const yt = y0 + 0.31 + 0.035; const beam = (x0, x1, z, ry = 0) => { const l = Math.abs(x1 - x0); L.in({ at: [ry ? z : (x0 + x1) / 2, yt, ry ? (x0 + x1) / 2 : z], ry }, () => { L.box([0, 0, 0], [l, 0.036, 0.074], MARBLE, M.stone, { r: 0.004 }); L.box([0, 0.036, 0], [l, 0.034, 0.068], shade(MARBLE, 0.95), M.stone, { r: 0.004 }); for (let i = 0; i < Math.round(l / 0.043); i++) for (const s of [1, -1]) L.box([-l / 2 + 0.022 + i * 0.043, 0.038, s * 0.034], [0.022, 0.03, 0.006], shade(MARBLE, 0.86), M.stone, { r: 0.002 }); }); };
    beam(-0.365, 0.105, 0.19); beam(-0.365, -0.15, -0.19); beam(-0.225, 0.225, -0.32, Math.PI / 2);
    for (const [x, z, r] of [[0.23, 0.05, 0.4], [0.1, -0.05, 1.7]]) L.in({ at: [x, y0 + 0.03, z], rz: Math.PI / 2, ry: r }, () => drum(L, 0, -0.03, 0, 1)); L.box([0.0, y0, 0.06], [0.12, 0.03, 0.06], shade(MARBLE, 0.9), M.stone, { ry: 0.5 });
  });
  return { base, houses: hs, landmark: L, flag: [0.57, H(0.57, 0.27), 0.27] };
}

// ---------------------------------------------------------------- castle
export function amasra() {
  reseed(61); const S = [[-0.36, 0.44, 0.31, 0.27, 0.06, 0.05], [0.34, 0.46, 0.31, 0.27, -0.08, 0.05], [0.4, -0.5, 0.32, 0.28, 0.1, 0.23], [-0.22, -0.16, 0.5, 0.2, 0, -0.03]];
  const base = new Part(); const land = (x, z) => Math.max(smooth(0.1, 0.22, z + 0.05 * Math.sin(x * 7)), smooth(0.02, -0.12, Math.hypot((x - 0.34) * 1.0, (z + 0.5) * 1.05) - 0.36 + 0.04 * noise(x * 9, 1, z * 9)), smooth(0.02, -0.1, Math.hypot((x + 0.55) * 1.1, z + 0.62) - 0.24 + 0.03 * noise(x * 9, 4, z * 9)));
  const h = (x, z) => mix(-0.05 + 0.006 * noise(x * 20, 1, z * 20), 0.05 + 0.18 * smooth(-0.15, -0.35, z) + 0.02 * fbm(x * 7, 1, z * 7), land(x, z));
  const H = ground(base, h, (x, z, y, up) => land(x, z) < 0.25 ? [blend(hex(0x1d6f7c), hex(0x3da9a4), land(x, z) * 4 + 0.25 * noise(x * 12, 1, z * 12)), M.water] : up < 0.82 ? [shade(blend(hex(0x9c8f7c), hex(0x6f665a), 0.5 + fbm(x * 12, y * 12, z * 12)), 1), M.stone] : [grass(x, z, hex(0x465c2c), hex(0x6d763c)), M.ground], S.slice(0, 3));
  plant(base, H, [["round", -0.57, 0.74, 0.8], ["round", 0.02, 0.66, 0.9], ["round", 0.15, -0.72, 0.9], ["round", -0.55, -0.66, 0.9], ["bush", 0.56, 0.74, 0.9], ["bush", 0.05, 0.38, 0.7]]); wall(base, H, [[-0.58, 0.25], [-0.2, 0.24], [0.2, 0.27], [0.58, 0.22]], 0.045);
  const hs = [0, 1, 2].map((i) => new Part().add(konak({ w: 0.27, d: 0.23, floors: 1, n: 3, plaster: [hex(0xf0e6d2), hex(0xd9b58a), hex(0xe7dcc8)][i], bay: false }), { at: [S[i][0], S[i][5] - 0.013, S[i][1]], ry: S[i][4] }));
  const L = new Part(), st = hex(0xb3a58e); for (let i = 0; i < 15; i++) { const a = Math.PI * (i + 0.5) / 15; L.in({ at: [-0.14 + Math.cos(a) * 0.15, -0.03 + Math.sin(a) * 0.15, -0.28], rz: a - Math.PI / 2 }, () => L.box([0, 0, 0], [0.034, 0.045, 0.15], shade(st, rnd(0.85, 1.1)), M.stone, { r: 0.005 })); }
  for (let i = 0; i < 15; i++) { const x = -0.44 + i * 0.043, top = 0.115 + 0.075 * Math.cos((x + 0.14) * 4.2); const inside = Math.abs(x + 0.14) < 0.19 ? Math.sqrt(Math.max(0, 0.195 ** 2 - (x + 0.14) ** 2)) - 0.03 : -0.05; for (let y = inside; y < top; y += 0.03) L.box([x, y, -0.28], [0.042, Math.min(0.031, top - y + 0.004), 0.14], shade(st, rnd(0.82, 1.08)), M.stone, { r: 0.005, cut: 1 }); for (const s of [1, -1]) L.box([x, top, -0.28 + s * 0.064], [0.042, 0.03, 0.02], shade(st, rnd(0.9, 1.1)), M.stone, { r: 0.004, cut: 1 }); }
  return { base, houses: hs, landmark: L, flag: [0.57, H(0.57, 0.6), 0.6] };
}

// ---------------------------------------------------------------- harbour
/** A small open boat, lying along z. */
export const boat = (col, l = 0.2) => { const P = new Part(), w = l * 0.36; const f = (x, y, z) => { const t = clamp(Math.abs(z) / (l / 2)), W = (w / 2) * Math.sqrt(Math.max(0.0001, 1 - t ** 2.4)), sh = 0.018 + 0.022 * t * t; const out = Math.max((Math.abs(x) - W * (0.62 + 0.38 * smooth(-0.03, 0.02, y))) * 0.7, y - sh, -0.035 - y); const inn = Math.max((Math.abs(x) - W * 0.8) * 0.7, -0.006 - y, Math.abs(z) - l * 0.42); return Math.max(out, -inn); }; P.sculpt(f, [-w, -0.05, -l * 0.6], [w, 0.06, l * 0.6], 64, (p, n) => [p[1] < -0.012 ? hex(0x8a2f22) : Math.abs(p[0]) < w * 0.36 && n[1] > 0.4 ? hex(0xb98a58) : p[1] > 0.012 && n[1] > 0.4 ? hex(0xf0e6d2) : col, n[1] > 0.5 ? M.wood : M.glaze], { keep: 0.4, err: 0.003 }); for (const z of [-0.2, 0.12]) P.box([0, 0.006, z * l], [w * 0.7, 0.006, 0.02], hex(0xb98a58), M.wood, { r: 0.002 }); return P; };
export function ayvalik() {
  reseed(71); const base = new Part(); const quay = (x, z) => z - 0.32 - (Math.abs(x + 0.42) < 0.13 ? -0.42 : 0);
  const land = (x, z) => smooth(0.0, 0.03, quay(x, z));
  const h = (x, z) => mix(-0.055 + 0.005 * noise(x * 18, 1, z * 18) + 0.004 * Math.sin(z * 40 + 4 * noise(x * 4, 2, z * 4)), 0.03, land(x, z));
  const H = ground(base, h, (x, z) => land(x, z) > 0.5 ? [cobble(x, z, hex(0xc2b69e)), M.stone] : [blend(hex(0x135a6b), hex(0x35a29f), clamp(0.15 + smooth(-0.9, 0.3, z) * 0.6 + 0.3 * noise(x * 8, 1, z * 8))), M.water], []);
  for (let i = 0; i < 24; i++) base.box([-0.6 + i * 0.052, 0.012, 0.325], [0.049, 0.026, 0.045], shade(hex(0xd8ccb5), rnd(0.88, 1.05)), M.stone, { r: 0.006, cut: 1 }); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) base.box([-0.42 + s * 0.125, 0.012, 0.28 - i * 0.047], [0.036, 0.026, 0.045], shade(hex(0xd8ccb5), rnd(0.88, 1.05)), M.stone, { r: 0.006, cut: 1 });
  // Ticket house, lamp posts, bollards, a light at the end of the pier.
  base.in({ at: [0.32, 0.03, 0.6], ry: -0.06 }, () => { const w = 0.36, d = 0.2; base.box([0, 0, 0], [w, 0.15, d], hex(0xe8dcc3), M.plaster, { r: 0.007, cut: 0.06 }); base.box([0, 0, 0], [w + 0.006, 0.045, d + 0.006], hex(0x1f5fa0), M.glaze, { r: 0.005 }); doorIn(base, [0, 0, d / 2 + 0.002], 0.06, 0.1, hex(0x6b3d1e)); for (const s of [-1, 1]) windowIn(base, [s * 0.11, 0.055, d / 2 + 0.003], 0.05, 0.056, { frame: hex(0x6b3d1e), arch: true }); base.roof([0, 0.15, 0], w + 0.09, d + 0.09, 0.085, RED, { rows: 4 }); });
  const lamp = (x, z, y = 0.03) => { base.lathe([x, y, z], [[0.013, 0], [0.013, 0.01], [0.005, 0.02], [0.004, 0.17], [0.009, 0.176]], hex(0x22352f), M.brass, { seg: 8 }); base.lathe([x, y + 0.176, z], [[0.008, 0], [0.018, 0.008], [0.016, 0.026], [0.006, 0.036], [0, 0.04]], hex(0xffd998), M.window, { seg: 10 }); }; lamp(-0.13, 0.42); lamp(0.57, 0.42);
  for (const x of [-0.02, 0.2, 0.42]) base.lathe([x, 0.036, 0.345], [[0.013, 0], [0.01, 0.012], [0.016, 0.022], [0, 0.026]], hex(0x3a3f3c), M.brass, { seg: 10 });
  base.lathe([-0.42, 0.03, 0.0], [[0.075, 0], [0.075, 0.03], [0.056, 0.036], [0.044, 0.25], [0.056, 0.256], [0.056, 0.268], [0.034, 0.27]], hex(0xf4efe4), M.plaster, { seg: 20, colour: (u, i) => (i === 3 ? hex(0xf4efe4) : hex(0xc23b2a)) }); base.lathe([-0.42, 0.298, 0], [[0.03, 0], [0.03, 0.045]], hex(0xffd27a), M.window, { seg: 12 }); base.lathe([-0.42, 0.342, 0], [[0.04, 0], [0.026, 0.02], [0, 0.036]], hex(0xc23b2a), M.glaze, { seg: 14 }); doorIn(base, [-0.42, 0.06, 0.055], 0.034, 0.06, hex(0x1f5fa0));
  plant(base, H, [["olive", -0.52, 0.7, 0.95], ["bush", 0.57, 0.76, 0.7]]); for (const [x, z] of [[-0.24, 0.5], [-0.2, 0.55]]) base.box([x, 0.03, z], [0.05, 0.035, 0.036], hex(0x9a7a56), M.wood, { r: 0.004, ry: x * 5 });
  const b1 = boat(hex(0x2a77a8)), b2 = boat(hex(0xe7ddc8), 0.17);
  // The ferry: white, wooden deckhouse, yellow funnel.
  const F = new Part(), L = 0.62, Wd = 0.19; const hull = (x, y, z) => { const t = clamp(Math.abs(z) / (L / 2)), W = (Wd / 2) * Math.sqrt(Math.max(0.0001, 1 - t ** 3.2)); return Math.max((Math.abs(x) - W * (0.7 + 0.3 * smooth(-0.04, 0.02, y))) * 0.75, y - 0.05 - 0.02 * t * t, -0.04 - y); };
  F.sculpt(hull, [-0.12, -0.06, -0.34], [0.12, 0.09, 0.34], 96, (p, n) => [n[1] > 0.7 ? hex(0xb98a58) : p[1] < -0.012 ? hex(0x7d2a20) : p[1] < 0.002 ? hex(0x1b2a33) : hex(0xf4efe4), n[1] > 0.7 ? M.wood : M.glaze], { keep: 0.35, err: 0.0025 });
  F.box([0, 0.048, 0], [0.145, 0.07, 0.43], hex(0xf4efe4), M.glaze, { r: 0.012, cut: 0.05 }); for (const s of [1, -1]) for (let i = 0; i < 8; i++) windowIn(F, [s * 0.0735, 0.068, -0.175 + i * 0.05], 0.03, 0.03, { frame: hex(0x8a5f36), bars: 0, sill: false, ry: (s * Math.PI) / 2 }); F.box([0, 0.116, 0], [0.165, 0.009, 0.46], hex(0xe3d6bf), M.wood, { r: 0.003 });
  F.box([0, 0.124, 0.03], [0.1, 0.055, 0.2], hex(0xf4efe4), M.glaze, { r: 0.009, cut: 0.05 }); for (const s of [1, -1]) for (let i = 0; i < 4; i++) windowIn(F, [s * 0.051, 0.138, -0.035 + i * 0.045], 0.026, 0.024, { frame: hex(0x8a5f36), bars: 0, sill: false, ry: (s * Math.PI) / 2 }); F.box([0, 0.177, 0.03], [0.116, 0.007, 0.22], hex(0xe3d6bf), M.wood, { r: 0.002 }); F.box([0, 0.182, 0.09], [0.07, 0.036, 0.05], hex(0x8a5f36), M.wood, { r: 0.004 }); windowIn(F, [0, 0.19, 0.1155], 0.05, 0.02, { frame: hex(0x8a5f36), sill: false });
  F.lathe([0, 0.18, -0.02], [[0.027, 0], [0.025, 0.075], [0.028, 0.078], [0.028, 0.098], [0.02, 0.1], [0.018, 0.09]], hex(0xe0a52a), M.glaze, { seg: 16, colour: (u, i) => (i > 1 ? hex(0x1b1a18) : hex(0xe0a52a)) }); F.bar([0, 0.12, 0.2], [0, 0.27, 0.2], 0.003, hex(0x8a5f36), M.wood, 6); F.bar([0, 0.12, -0.2], [0, 0.22, -0.2], 0.003, hex(0x8a5f36), M.wood, 6); for (const s of [1, -1]) for (const z of [-0.18, -0.12, 0.17]) F.lathe([s * 0.078, 0.128, z], [[0.012, 0], [0.012, 0.008], [0, 0.012]], hex(0xd9682a), M.glaze, { seg: 8 });
  return { base, houses: [], landmark: null, movers: [{ name: "boat1", part: b1, at: [0.08, -0.03, 0.12], ry: 1.35, group: 0 }, { name: "boat2", part: b2, at: [0.4, -0.03, 0.16], ry: 1.75, group: 0 }, { name: "ferry", part: F, at: [0.14, -0.02, -0.35], ry: 1.57, group: 0 }], flag: [0.02, 0.03, 0.72] };
}
