// The players' figures. They look along +z and stand on y = 0; about one unit tall.
import { M, Part, blend, hex, shade } from "./kit.mjs";
import { ball, block, bump, cells, clamp, cut, egg, fbm, limb, mirror, mix, noise, ring, smooth, sun, turn, union } from "./sdf.mjs";

/** Strokes of the gouge: shallow hollows with crisp ridges between them. */
const carved = (f, depth = 0.012, k = 9) => (x, y, z) => { const d = f(x, y, z); return Math.abs(d) > 0.06 ? d : d - (cells(x * k, y * k * 0.7, z * k) - 0.45) * depth; };

/** Kangal, the shepherds' dog: limewood, carved with a gouge, face and ears stained dark. */
export function kangal() {
  const lime = hex(0xd9b27c), pale = hex(0xecd2a4), dark = hex(0x3b2519);
  const leg = (z, spread, r) => mirror(sun(0.05, limb([spread, 0.42, z], [spread + 0.012, 0.09, z + 0.01], r, r * 0.72), egg([spread + 0.014, 0.05, z + 0.045], [0.068, 0.052, 0.09])));
  const body = sun(0.11, egg([0, 0.5, 0.17], [0.19, 0.215, 0.2]), egg([0, 0.505, -0.05], [0.165, 0.175, 0.24]), egg([0, 0.51, -0.25], [0.165, 0.18, 0.165]), limb([0, 0.58, 0.2], [0, 0.8, 0.31], 0.145, 0.115)); const legs = union(leg(0.24, 0.1, 0.072), sun(0.08, leg(-0.29, 0.1, 0.066), mirror(egg([0.1, 0.4, -0.26], [0.085, 0.15, 0.12]))));
  const B = new Part(), whole = carved(sun(0.07, body, legs)); B.sculpt(whole, [-0.34, -0.01, -0.5], [0.34, 0.95, 0.5], 124, (p, n, e) => [shade(blend(lime, pale, smooth(0.45, 0.2, p[1]) * 0.7 + smooth(0.2, 0.34, p[2]) * 0.4), 0.92 + 0.16 * clamp(e)), M.carved], { keep: 0.42, err: 0.0018 });
  // The collar with its brass bell.
  B.in({ at: [0, 0.715, 0.262], rx: 0.44 }, () => { B.lathe([0, -0.02, 0], [[0.142, 0], [0.151, 0.006], [0.151, 0.034], [0.142, 0.04]], hex(0x8a2f22), M.cloth, { seg: 28 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.17; B.lathe([Math.cos(a) * 0.15, -0.004, Math.sin(a) * 0.15], [[0.013, 0], [0.01, 0.01], [0, 0.013]], hex(0xd9a441), M.brass, { seg: 7 }); } });
  B.lathe([0, 0.575, 0.392], [[0, 0], [0.036, 0.004], [0.034, 0.022], [0.024, 0.045], [0.01, 0.054], [0, 0.056]], hex(0xe0ad4c), M.brass, { seg: 16 });
  const H = new Part(), o = [0, 0.82, 0.3]; // the head turns about the neck
  const skull = sun(0.06, egg([0, 0.865, 0.345], [0.142, 0.128, 0.15]), egg([0, 0.815, 0.48], [0.074, 0.066, 0.112]), mirror(egg([0.07, 0.835, 0.42], [0.066, 0.055, 0.07])), egg([0, 0.775, 0.45], [0.055, 0.036, 0.085])); const ear = mirror(turn(egg([0.142, 0.862, 0.3], [0.024, 0.088, 0.058]), [0.142, 0.93, 0.3], 2, 0.36)); const nose = egg([0, 0.842, 0.587], [0.03, 0.022, 0.019]); const mouth = mirror(limb([0, 0.787, 0.592], [0.062, 0.777, 0.5], 0.0062)); const eye = mirror(ball([0.056, 0.888, 0.462], 0.019)); const brow = mirror(egg([0.058, 0.915, 0.45], [0.034, 0.016, 0.02]));
  const hf = union(cut(cut(carved(sun(0.03, sun(0.025, skull, ear), brow), 0.008, 11), mouth, 0.012), mirror(ball([0.057, 0.889, 0.476], 0.022)), 0.01), nose, eye);
  H.sculpt((x, y, z) => hf(x + o[0], y + o[1], z + o[2]), [-0.24, -0.13, -0.2], [0.24, 0.24, 0.33], 116, (p, n, e) => { const q = [p[0] + o[0], p[1] + o[1], p[2] + o[2]], ax = Math.abs(q[0]); if (nose(...q) < 0.004) return [hex(0x17100c), M.glaze]; if (eye(...q) < 0.003) return [hex(0x1b120c), M.glaze]; const mask = Math.max(smooth(0.4, 0.475, q[2] + 0.35 * (0.86 - q[1]) + 0.02 * noise(q[0] * 30, q[1] * 30, 1)) * smooth(0.915, 0.87, q[1]), smooth(0.012, 0.0, ear(...q)) * smooth(0.12, 0.14, ax)); return [shade(blend(blend(lime, pale, 0.3), dark, mask * 0.93), 0.93 + 0.15 * clamp(e)), M.carved]; }, { keep: 0.5, err: 0.0014 });
  const Tl = new Part(), t = [0, 0.58, -0.4]; const pts = []; for (let i = 0; i <= 12; i++) { const a = -0.5 + i * 0.36; pts.push([0.0, 0.145 + 0.125 * Math.sin(a) - 0.09 * 0, -0.02 - 0.125 * Math.cos(a) + 0.11]); } const tail = carved(sun(0.03, limb([0, -0.02, 0.05], pts[0], 0.055, 0.052), ...pts.slice(1).map((p, i) => limb(pts[i], p, mix(0.052, 0.036, i / 12), mix(0.052, 0.034, (i + 1) / 12)))), 0.012, 12); Tl.sculpt(tail, [-0.12, -0.1, -0.16], [0.12, 0.36, 0.24], 72, (p, n, e) => [shade(blend(lime, dark, smooth(0.02, 0.12, p[2]) * smooth(0.1, 0.02, p[1]) * 0 + smooth(0.24, 0.3, p[1]) * 0.15), 0.93 + 0.15 * clamp(e)), M.carved], { keep: 0.4, err: 0.0018 });
  return { parts: [{ name: "body", part: B, at: [0, 0, 0] }, { name: "head", part: H, at: o }, { name: "tail", part: Tl, at: t }], tall: 1.02 };
}

/** The frog: thrown clay, one thick coat of green glaze that has run into the hollows. */
export function frog() {
  const green = hex(0x2e7d4a), deep = hex(0x135238), belly = hex(0xe9dfae); const s = 1;
  const torso = sun(0.12, egg([0, 0.33, 0.02], [0.27, 0.235, 0.29]), egg([0, 0.475, 0.15], [0.225, 0.155, 0.195]), egg([0, 0.24, -0.12], [0.27, 0.19, 0.22]));
  const eyes = mirror(ball([0.128, 0.6, 0.165], 0.083)); const thigh = mirror(sun(0.06, egg([0.265, 0.19, -0.1], [0.105, 0.155, 0.2]), limb([0.3, 0.08, -0.22], [0.31, 0.055, 0.08], 0.062, 0.05))); const foot = mirror(sun(0.028, egg([0.32, 0.035, 0.12], [0.075, 0.034, 0.1]), limb([0.31, 0.03, 0.14], [0.265, 0.024, 0.27], 0.028, 0.026), limb([0.32, 0.03, 0.14], [0.335, 0.024, 0.285], 0.028, 0.027), limb([0.33, 0.03, 0.14], [0.4, 0.024, 0.255], 0.028, 0.026))); const arm = mirror(sun(0.05, limb([0.175, 0.33, 0.2], [0.195, 0.1, 0.27], 0.066, 0.046), sun(0.02, limb([0.195, 0.05, 0.27], [0.15, 0.025, 0.37], 0.036, 0.024), limb([0.195, 0.05, 0.27], [0.2, 0.025, 0.385], 0.036, 0.024), limb([0.195, 0.05, 0.27], [0.25, 0.025, 0.36], 0.036, 0.024))));
  const mouthLine = (x, y, z) => { const c = 0.447 + 0.42 * x * x * 1.2 - 0.0; return Math.max(Math.abs(y - c) - 0.008, 0.13 - z, Math.abs(x) - 0.2); }; const pupil = mirror(turn(egg([0.152, 0.606, 0.236], [0.03, 0.017, 0.02]), [0.152, 0.606, 0.236], 2, 0)); const warts = [[0.1, 0.45, -0.12, 0.026], [0.17, 0.36, -0.06, 0.02], [0.05, 0.5, -0.02, 0.02], [0.13, 0.33, -0.2, 0.024], [0.03, 0.42, -0.2, 0.02], [0.2, 0.42, 0.05, 0.016]].map(([x, y, z, r]) => mirror(ball([x, y, z], r)));
  const f = cut(sun(0.03, sun(0.045, torso, eyes), sun(0.04, thigh, foot), arm, sun(0.03, ...warts)), mouthLine, 0.014); const F = new Part(); const nostril = mirror(ball([0.045, 0.53, 0.335], 0.009));
  F.sculpt(cut(f, nostril, 0.006), [-0.45, -0.01, -0.42], [0.45, 0.72, 0.44], 150, (p, n, e) => { const ax = Math.abs(p[0]); if (pupil(...p) < 0.0) return [hex(0x120d08), M.glaze]; const er = eyes(...p) < 0.006 && n[2] > 0.32 + 0.0 && p[1] > 0.55; if (er) return [hex(0xe2a73a), M.glaze]; const under = smooth(0.06, -0.3, n[1]) * smooth(0.0, 0.12, p[2]) * smooth(0.46, 0.4, p[1]) * smooth(0.24, 0.15, ax); const front = smooth(0.3, 0.75, n[2]) * smooth(0.435, 0.4, p[1]) * smooth(0.19, 0.12, ax); const spots = smooth(0.36, 0.3, cells(p[0] * 6.5 + 3, p[1] * 6.5, p[2] * 6.5)) * smooth(0.1, 0.5, n[1]); let c = blend(green, deep, clamp(0.35 - 0.6 * e + 0.55 * spots)); c = blend(c, belly, clamp(Math.max(under, front)) * 0.95); return [shade(c, 1 + 0.18 * clamp(e)), M.glaze]; }, { keep: 0.36, err: 0.0014 });
  return { parts: [{ name: "body", part: F, at: [0, 0, 0] }], tall: 0.7 };
}

/** Turned walnut foot with a brass rim; the enamel ring takes the player's colour. */
export function stand() {
  const P = new Part(); P.lathe([0, 0, 0], [[0, 0], [0.43, 0], [0.455, 0.012], [0.455, 0.04], [0.43, 0.056]], hex(0x5a3822), M.wood, { seg: 44 }); P.lathe([0, 0, 0], [[0.43, 0.056], [0.424, 0.062], [0.36, 0.064]], hex(0xffffff), M.glaze, { seg: 44 }); P.lathe([0, 0, 0], [[0.36, 0.064], [0.352, 0.07], [0.342, 0.064], [0, 0.064]], hex(0x6b4329), M.wood, { seg: 44, colour: (u, i) => (i < 2 ? hex(0xd9a441) : hex(0x6b4329)) }); return P;
}
