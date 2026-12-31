// The mark, the lettering and the app icon: node tools/logo.mjs   (FONT=/path/to/Zeigarn-Bold.ttf)
// The mark is a porcelain die that lives under a Safranbolu roof; the five pips are its windows, one is lit.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import opentype from "opentype.js";
import { launch } from "./shot.mjs";
const FONT = process.env.FONT ?? "../ZeigarnRevolution/docs/brand/type/Zeigarn-Bold.ttf";
const root = new URL("../", import.meta.url).pathname;
const OUT = `${root}docs/brand/`;
mkdirSync(OUT, { recursive: true });
const C = { glaze: "#f2ecdd", shade: "#d9cfba", cobalt: "#123a7c", ink: "#14316b", lit: "#e8971f", roof: "#a34a2d", roofDark: "#7c3320", wood: "#4b2f1c", enamel: "#f4f0e4" };

/** 200 wide, 200 high. */
function mark({ line = null } = {}) {
  // Rows of curved tiles, drawn as the light sees them: a few, so that they survive at 32 px.
  const tiles = [];
  const top = 34;
  const foot = 84;
  for (let i = 1; i < 10; i += 1) {
    const x0 = 66 + (i * 68) / 10;
    const x1 = 8 + (i * 184) / 10;
    tiles.push(`M${x0.toFixed(1)} ${top + 3}L${x1.toFixed(1)} ${foot - 1}`);
  }
  const pip = (x, y, lit) => `<circle cx="${x}" cy="${y}" r="14.5" fill="${lit ? C.lit : C.ink}"/>`;
  const edge = line ? ` stroke="${line}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"` : "";
  return `<g${edge}><path d="M129 14h20v34h-20z" fill="${C.shade}"/><path d="M124 6h30v11h-30z" fill="${C.roofDark}"/>
<path d="M34 88h132v88a16 16 0 0 1-16 16H50a16 16 0 0 1-16-16z" fill="${C.glaze}"/>
<path d="M66 ${top}h68L196 ${foot}a3 3 0 0 1-2 5H6a3 3 0 0 1-2-5z" fill="${C.roof}"/></g>
<path d="${tiles.join("")}" stroke="${C.roofDark}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
<path d="M62 ${top - 3}h76v7H62z" fill="${C.roofDark}"/>
<path d="M20 88h160v9H20z" fill="${C.wood}"/>
<path d="M150 97h16v79a16 16 0 0 1-16 16h-3c2-3 3-7 3-11z" fill="${C.shade}"/>
${pip(66, 120)}${pip(134, 120)}${pip(100, 144.5, true)}${pip(66, 169)}${pip(134, 169)}`;
}
const font = opentype.parse(readFileSync(FONT).buffer);
function word(text, size) {
  const p = font.getPath(text, 0, 0, size, { kerning: true });
  const b = p.getBoundingBox();
  return { d: p.toPathData(1), b };
}
const w = word("ZeiTown", 200);
const wh = w.b.y2 - w.b.y1;
const svg = (width, height, body, extra = "") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="ZeiTown"${extra}>${body}</svg>\n`;
const files = {};
files["zeitown-mark"] = svg(200, 200, mark());
const side = (ink, line) => {
  const s = 1.16;
  const H = 232;
  const y = (H - wh) / 2 - w.b.y1 + 22;
  return svg(Math.ceil(232 + 26 + (w.b.x2 - w.b.x1)), H, `<g transform="scale(${s})">${mark({ line })}</g><path transform="translate(${(258 - w.b.x1).toFixed(1)} ${y.toFixed(1)})" d="${w.d}" fill="${ink}"/>`);
};
files["zeitown-logo-on-dark"] = side(C.enamel);
files["zeitown-logo-on-light"] = side("#22160e");
files["zeitown-word-on-dark"] = svg(Math.ceil(w.b.x2 - w.b.x1), Math.ceil(wh), `<path transform="translate(${-w.b.x1} ${-w.b.y1})" d="${w.d}" fill="${C.enamel}"/>`);
// The icon: the same on an enamelled plate, as the towns' signs are.
files["zeitown-icon"] = svg(512, 512, `<defs><linearGradient id="e" x1="0" y1="0" x2="0.12" y2="1"><stop offset="0" stop-color="#1f55ad"/><stop offset=".34" stop-color="#143f88"/><stop offset="1" stop-color="#0c2a5c"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#e)"/><rect x="25" y="25" width="462" height="462" rx="90" fill="none" stroke="${C.enamel}" stroke-width="12"/><g transform="translate(58 62) scale(1.98)">${mark()}</g>`);
for (const [n, s] of Object.entries(files)) writeFileSync(`${OUT}${n}.svg`, s);
writeFileSync(`${root}public/zeitown-icon.svg`, files["zeitown-icon"]);
writeFileSync(`${root}public/zeitown-logo.svg`, files["zeitown-logo-on-dark"]);

const b = await launch();
const p = await b.newPage();
const png = async (body, W, H, path, omitBackground = true) => {
  await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await p.setContent(`<style>*{margin:0}body{width:${W}px;height:${H}px;overflow:hidden}svg,img{display:block;width:100%;height:100%}</style>${body}`);
  await p.screenshot({ path, omitBackground });
};
for (const [n, s] of Object.entries(files)) {
  const [, W, H] = /viewBox="0 0 (\d+) (\d+)"/.exec(s).map(Number);
  for (const size of [512, 2048]) await png(s, size, Math.round((size * H) / W), `${OUT}${n}-${size}.png`);
}
// The big icon is the mark as it would stand on the table: rendered by the game (needs the dev server on 5199
// and `node tools/models/build.mjs mark` first).
await p.setViewport({ width: 1024, height: 1024, deviceScaleFactor: 2 });
await p.goto("http://localhost:5199/look.html?mark");
await p.waitForFunction("window.ready", { timeout: 60000 });
const shot = Buffer.from(await p.screenshot({ type: "png" })).toString("base64");
const plate = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><clipPath id="r"><rect width="512" height="512" rx="112"/></clipPath><g clip-path="url(#r)"><image href="data:image/png;base64,${shot}" width="512" height="512"/></g><rect x="22" y="22" width="468" height="468" rx="92" fill="none" stroke="#f4f0e4" stroke-width="10"/></svg>`;
for (const size of [512, 2048]) await png(plate, size, size, `${OUT}zeitown-icon-carved-${size}.png`);
for (const size of [180, 192, 512]) await png(plate, size, size, `${root}public/icon-${size}.png`);
for (const size of [32]) await png(files["zeitown-icon"], size, size, `${root}public/icon-${size}.png`);
// One sheet to judge them by, small sizes and all.
const at = (n, h) => files[n].replace("<svg", `<svg style="width:auto;height:${h}px;flex:none"`);
await png(`<div style="display:grid;gap:26px;padding:34px;background:#1d120b;width:1400px;box-sizing:border-box"><div style="display:flex;gap:40px;align-items:center">${at("zeitown-logo-on-dark", 200)}</div><div style="display:flex;gap:30px;align-items:end">${[220, 96, 48, 32, 16].map((h) => at("zeitown-icon", h)).join("")}${[96, 32, 16].map((h) => at("zeitown-mark", h)).join("")}</div></div><div style="background:#e9e7e1;padding:34px;width:1400px;box-sizing:border-box">${at("zeitown-logo-on-light", 150)}</div>`, 1400, 800, `${process.env.SHEET ?? OUT + "sheet.png"}`, false);
await b.close();
