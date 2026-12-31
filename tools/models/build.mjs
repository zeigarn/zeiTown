// Builds every model, bakes the light that gets into its corners, and writes public/models/*.bin (gzipped).
// A town's ground goes into <name>.bin, its houses and landmark into <name>.up.bin, which may arrive later.
//   node tools/models/build.mjs [name ...]
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";
import { MeshoptEncoder } from "meshoptimizer";
import { gzipSync } from "node:zlib";

const OUT = fileURLToPath(new URL("../../public/models/", import.meta.url));
/** Which file models what. Every town file exports one function per town. */
const FILES = {
  "towns.mjs": ["safranbolu", "alacati", "goreme", "ayvalik", "assos", "bodrum", "amasra"],
  "side2.mjs": ["urgup", "cumalikizik", "tasucu", "mardin", "kizkalesi", "ayder"],
  "side3.mjs": ["harran", "kas", "van", "pamukkale", "camlihemsin", "alanya"],
  "side4.mjs": ["goynuk", "midyat", "sinop", "uchisar", "selcuk", "uzungol"],
};
const TOWNS = Object.values(FILES).flat(), FIGURES = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor", "stand"], PROPS = ["square", "teagarden", "craftsmen", "busstation", "notice", "glass", "board", "blank", "die", "coin", "pole", "stall", "omnibus"];
const fileOf = (name) => "./" + (Object.keys(FILES).find((f) => FILES[f].includes(name)) ?? (name === "craftsmen" || name === "notice" ? "side2.mjs" : name === "busstation" || name === "omnibus" ? "side4.mjs" : "props.mjs"));
const RAYS = Number(process.env.RAYS ?? 72);

if (isMainThread) {
  mkdirSync(OUT, { recursive: true }); const names = process.argv.slice(2).length ? process.argv.slice(2) : [...TOWNS, ...FIGURES, ...PROPS]; const jobs = [...names]; const file = OUT + "index.json", index = {};
  await Promise.all(Array.from({ length: Math.min(6, jobs.length) }, async () => { while (jobs.length) { const name = jobs.shift(); index[name] = await new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: name }); w.on("message", ok); w.on("error", no); }); } }));
  const old = existsSync(file) ? JSON.parse(readFileSync(file)) : {}; const known = [...TOWNS, ...FIGURES, ...PROPS];
  writeFileSync(file, JSON.stringify(Object.fromEntries(Object.entries({ ...old, ...index }).filter(([k]) => known.includes(k)).sort())));
} else {
  const name = workerData, t0 = Date.now(); let nodes, flag = null; // nodes: { name, part, at, ry, group }
  if (TOWNS.includes(name)) { const t = (await import(fileOf(name)))[name](); flag = t.flag; nodes = [{ name: "base", part: t.base, group: 0 }, ...t.houses.map((part, i) => ({ name: `house${i + 1}`, part, group: i + 1 })), ...(t.landmark ? [{ name: "landmark", part: t.landmark, group: 4 }] : []), ...(t.movers ?? [])]; }
  else if (FIGURES.includes(name)) { const f = (await import("./figures.mjs"))[name](); nodes = f.parts ? f.parts.map((p) => ({ ...p, group: 0 })) : [{ name: "body", part: f, group: 0 }]; }
  else nodes = (await import(fileOf(name)))[name]();
  await MeshoptEncoder.ready;
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  // Weld equal vertices, then place every node where it stands, for the bake.
  for (const n of nodes) { const p = n.part, map = new Map(), re = []; const o = { pos: [], nor: [], col: [], mat: [], edge: [] }; for (let i = 0; i < p.mat.length; i++) { const k = [p.pos.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 5e3)), p.nor.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 40)), p.col.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 60)), p.mat[i]].join(); let j = map.get(k); if (j === undefined) { j = o.mat.length; map.set(k, j); o.pos.push(...p.pos.slice(i * 3, i * 3 + 3)); o.nor.push(...p.nor.slice(i * 3, i * 3 + 3)); o.col.push(...p.col.slice(i * 3, i * 3 + 3)); o.mat.push(p.mat[i]); o.edge.push(p.edge[i]); } re.push(j); }
    o.idx = []; for (let i = 0; i < p.idx.length; i += 3) { const [a, b, c] = [re[p.idx[i]], re[p.idx[i + 1]], re[p.idx[i + 2]]]; if (a !== b && b !== c && a !== c) o.idx.push(a, b, c); } n.g = o; const c = Math.cos(n.ry ?? 0), s = Math.sin(n.ry ?? 0), at = n.at ?? [0, 0, 0];
    n.world = new Float32Array(o.pos.length); n.wn = new Float32Array(o.pos.length); for (let i = 0; i < o.pos.length; i += 3) { const [x, y, z] = o.pos.slice(i, i + 3), [u, v, w] = o.nor.slice(i, i + 3); n.world.set([x * c + z * s + at[0], y + at[1], -x * s + z * c + at[2]], i); n.wn.set([u * c + w * s, v, -u * s + w * c], i); } }
  const groups = [0, 1, 2, 3, 4].map((g) => { const list = nodes.filter((n) => n.group === g); if (!list.length) return null; const pos = [], idx = [], col = []; for (const n of list) { const b = pos.length / 3; for (const v of n.world) pos.push(v); for (const v of n.g.col) col.push(lin(v)); for (const i of n.g.idx) idx.push(i + b); } const geo = new BufferGeometry(); geo.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3)); geo.setIndex(idx); const bvh = new MeshBVH(geo, { maxLeafTris: 6 }); return { bvh, idx: geo.index.array, col }; });
  const ray = new Ray(new Vector3(), new Vector3()), FAR = nodes.length && FIGURES.includes(name) ? 0.7 : 0.75, dir = [];
  for (let i = 0; i < RAYS; i++) { const u = (i + 0.5) / RAYS, a = i * 2.399963; dir.push([Math.sqrt(u) * Math.cos(a), Math.sqrt(1 - u), Math.sqrt(u) * Math.sin(a)]); }
  const hitOf = (G) => { const h = G.bvh.raycastFirst(ray, DoubleSide, 0, FAR); return h && { w: 1 - 0.75 * (h.distance / FAR), i: G.idx[h.faceIndex * 3] }; };
  for (const n of nodes) { const V = n.g.mat.length, amb = new Float32Array(V * 3), occ = new Float32Array(V * 4).fill(1);
    for (let i = 0; i < V; i++) { const N = [n.wn[i * 3], n.wn[i * 3 + 1], n.wn[i * 3 + 2]], u0 = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; const X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; let U = X(u0, N); const l = Math.hypot(...U) || 1; U = U.map((v) => v / l); const W = X(N, U), spin = ((i * 0.7548776662) % 1) * 6.283, cs = Math.cos(spin), sn = Math.sin(spin); const own = groups[n.group], lost = [0, 0, 0, 0]; let open = 0;
      ray.origin.set(n.world[i * 3] + N[0] * 0.0025, n.world[i * 3 + 1] + N[1] * 0.0025, n.world[i * 3 + 2] + N[2] * 0.0025);
      for (const [a0, b, c0] of dir) { const a = a0 * cs - c0 * sn, c = a0 * sn + c0 * cs; ray.direction.set(U[0] * a + N[0] * b + W[0] * c, U[1] * a + N[1] * b + W[1] * c, U[2] * a + N[2] * b + W[2] * c); let h = hitOf(own), G = own; if (n.group && groups[0]) { const k = hitOf(groups[0]); if (k && (!h || k.w > h.w)) { h = k; G = groups[0]; } } if (h) for (let q = 0; q < 3; q++) amb[i * 3 + q] += 1 - h.w + h.w * G.col[h.i * 3 + q] * 0.62; else for (let q = 0; q < 3; q++) amb[i * 3 + q] += 1; const free = h ? 1 - h.w : 1; open += free; for (let g = 1; g < 5; g++) if (g !== n.group && groups[g]) { const k = hitOf(groups[g]); if (k && (!h || k.w > h.w)) lost[g - 1] += Math.max(0, free - (1 - k.w)); } }
      for (let q = 0; q < 3; q++) amb[i * 3 + q] /= RAYS; for (let g = 0; g < 4; g++) occ[i * 4 + g] = open > 0.01 ? Math.max(0, 1 - lost[g] / open) : 1; }
    // Average with the neighbours: takes the grain out.
    for (let pass = 0; pass < 2; pass++) for (const [arr, k] of [[amb, 3], [occ, 4]]) { const sum = Float32Array.from(arr, (v) => v * 1.5), cnt = new Float32Array(V).fill(1.5); for (let t = 0; t < n.g.idx.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = n.g.idx[t + a], q = n.g.idx[t + b]; for (let c = 0; c < k; c++) { sum[p * k + c] += arr[q * k + c]; sum[q * k + c] += arr[p * k + c]; } cnt[p]++; cnt[q]++; } for (let i = 0; i < V; i++) for (let c = 0; c < k; c++) arr[i * k + c] = sum[i * k + c] / cnt[i]; }
    n.amb = amb; n.occ = occ; }
  // Rounded to what the eye can tell apart, so that it packs well: position 1/2048 of the part's size, shade 1/16.
  const files = [{ chunks: [], at: 0 }, { chunks: [], at: 0 }], list = []; const push = (f, b) => { const o = f.at; f.chunks.push(b); f.at += b.length; return [o, b.length]; };
  const step = (v, bits, max) => Math.min(max, Math.round(v / (1 << bits)) * (1 << bits));
  for (const n of nodes) { const V = n.g.mat.length, up = TOWNS.includes(name) && n.group > 0 ? 1 : 0; let m = 0; for (const v of n.g.pos) m = Math.max(m, Math.abs(v)); const buf = new ArrayBuffer(V * 24), dv = new DataView(buf); const u8 = (v, b) => step(Math.max(0, Math.min(255, Math.round(v * 255))), b, 255), s8 = (v, b) => step(Math.max(-127, Math.min(127, Math.round(v * 127))), b, 127);
    const idx = new Uint32Array(n.g.idx); const [remap, unique] = MeshoptEncoder.reorderMesh(idx, true, true);
    for (let i = 0; i < V; i++) { const j = remap[i]; if (j === 0xffffffff) continue; const o = j * 24; for (let k = 0; k < 3; k++) { dv.setInt16(o + k * 2, step(Math.round((n.g.pos[i * 3 + k] / m) * 32767), 4, 32767), true); dv.setInt8(o + 8 + k, s8(n.g.nor[i * 3 + k], 2)); dv.setUint8(o + 12 + k, u8(n.g.col[i * 3 + k], 3)); dv.setUint8(o + 16 + k, u8(Math.sqrt(n.amb[i * 3 + k]), 2)); } dv.setInt8(o + 11, s8(n.g.edge[i], 3)); dv.setUint8(o + 15, n.g.mat[i]); for (let k = 0; k < 4; k++) dv.setUint8(o + 20 + k, u8(n.occ[i * 4 + k], 4)); }
    const v = push(files[up], Buffer.from(MeshoptEncoder.encodeVertexBufferLevel(new Uint8Array(buf, 0, unique * 24), unique, 24, 3, 1))), x = push(files[up], Buffer.from(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer), idx.length, 4)));
    list.push({ name: n.name, group: n.group, at: n.at ?? [0, 0, 0], ry: n.ry ?? 0, scale: m, verts: unique, tris: idx.length / 3, v, i: x, ...(up ? { up } : {}) }); }
  const sizes = files.map((f, i) => { if (!f.at) return 0; const z = gzipSync(Buffer.concat(f.chunks), { level: 9 }); writeFileSync(OUT + name + (i ? ".up" : "") + ".bin", z); return z.length; });
  console.log(name.padEnd(12), list.map((l) => `${l.name} ${l.verts}`).join(" · "), `· ${sizes.map((b) => (b / 1024).toFixed(0)).join(" + ")} KB · ${((Date.now() - t0) / 1000).toFixed(1)} s`); parentPort.postMessage({ flag, nodes: list });
}
