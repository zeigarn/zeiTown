// Plays the slice on a clock of its own, frame by frame, and keeps pictures or a film of it.
//   node tools/film.mjs shots <dir> [w h dpr phone]      stills at the moments below
//   node tools/film.mjs film <out.mp4> [w h dpr phone]   30 pictures a second, with the sounds laid under them
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { launch } from "./shot.mjs";
const [, , mode, out, w = 1440, h = 900, dpr = 1, phone = "", extra = ""] = process.argv;
const FPS = mode === "film" ? 30 : 20;
const b = await launch(["--autoplay-policy=no-user-gesture-required"]);
const p = await b.newPage();
p.on("pageerror", (e) => console.log("ERR", String(e.stack ?? e).slice(0, 600)));
p.on("console", (m) => { if (m.type() === "error") console.log(m.text().slice(0, 600)); });
await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: !!phone, hasTouch: !!phone });
await p.evaluateOnNewDocument(() => {
  // Timers and style animations follow the film's clock too.
  let now = 0;
  let id = 1;
  const jobs = new Map();
  window.setTimeout = (f, ms = 0) => { jobs.set(++id, { at: now + ms, f }); return id; };
  window.clearTimeout = (i) => void jobs.delete(i);
  window.__step = async (dt) => {
    now += dt * 1000;
    for (const [k, j] of [...jobs]) if (j.at <= now) { jobs.delete(k); j.f(); }
    for (const a of document.getAnimations()) { if (a.playState !== "paused") a.pause(); a.currentTime = Number(a.currentTime ?? 0) + dt * 1000; const e = a.effect?.getComputedTiming().endTime; if (typeof e === "number" && Number.isFinite(e) && a.currentTime >= e) a.finish(); }
    window.stage.frame(dt);
    await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  };
});
await p.goto(`http://localhost:5199/slice.html?film&lang=${process.env.LANG2 ?? "en"}${extra}`);
await p.waitForFunction("window.ready", { timeout: 90000 });
let ff = null;
let t = 0;
const tmp = `${out}.silent.mp4`;
if (mode === "film") ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", tmp], { stdio: ["pipe", "inherit", "inherit"] });
else mkdirSync(out, { recursive: true });
const run = async (s) => {
  for (let i = 0; i < Math.round(s * FPS); i += 1) {
    await p.evaluate((dt) => window.__step(dt), 1 / FPS);
    t += 1 / FPS;
    if (ff) {
      const j = await p.screenshot({ type: "jpeg", quality: 95, optimizeForSpeed: true });
      if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once("drain", r));
    }
  }
};
let n = 0;
const shot = async (name) => { if (mode === "shots") { n += 1; await p.screenshot({ path: `${out}/${String(n).padStart(2, "0")}-${name}.png` }); console.log(name, t.toFixed(1)); } };
const until = async (f, max = 40) => { const end = t + max; while (t < end && !(await p.evaluate(f))) await run(1 / FPS); if (t >= end) throw new Error(`waited in vain: ${f}`); };
const press = (sel) => p.evaluate((q) => { const e = document.querySelector(q); if (!e) throw new Error(`no ${q}`); e.click(); }, sel);
const free = '!window.table.view.busy';
try {
  await run(2.2);
  await shot("intro");
  await run(0.8);
  await press(".intro .plate");
  await until(free);
  await run(0.6);
  await shot("your-throw");
  await press(".acts .plate.big");
  await run(1.35);
  await shot("dice-in-the-air");
  await until("window.table.view.game.stage==='walk'");
  await run(0.7);
  await shot("dice-lie");
  await until(free);
  await shot("walk");
  await run(0.5);
  await press(".acts .plate.big");
  await run(0.5);
  await shot("walking");
  await until("window.table.view.game.stage==='buy' && !window.table.view.busy");
  await run(1.6);
  await shot("deed");
  await p.evaluate(() => document.querySelector(".hold").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })));
  await run(0.95);
  await shot("stamped");
  await until("!document.querySelector('.deed')");
  await run(1.35);
  await shot("coins");
  await until("window.stage.towns[3].uniforms.uGlaze.value > .42");
  await shot("glaze");
  await until(free);
  await run(0.6);
  await shot("bought");
  for (const k of ["first-house", "second", "third", "landmark"]) {
    await press(".acts .plate.quiet");
    await run(1.05);
    if (k === "first-house") await shot("house-coming");
    await until(free);
    await run(0.25);
    await shot(k);
  }
  await run(0.4);
  await p.evaluate(() => [...document.querySelectorAll(".acts .plate")].at(-1).click());
  await until("window.table.view.game.stage==='walk'");
  await run(1.7);
  await shot("frog-leaps");
  await until("window.table.view.lines.some(l=>l.k==='paid')");
  await run(1.1);
  await shot("frog-pays");
  await until(free);
  await run(1);
  await shot("second-round");
  await press(".acts .plate.big");
  await until(free);
  await run(0.3);
  await press(".acts .plate.big");
  await until(free);
  await run(1.4);
  await shot("amasra");
  if (mode === "shots") {
    await press(".leave");
    await until(free);
    await p.evaluate(() => [...document.querySelectorAll(".acts .plate")].at(-1).click());
    await until("window.table.view.over", 60);
    await run(2.4);
    await shot("over");
  } else await run(1.2);
} catch (e) { console.log("STOPPED", e.message, await p.evaluate(() => JSON.stringify({ busy: window.table.view.busy, stage: window.table.view.game.stage, lines: window.table.view.lines.slice(-3) }))); await shot("stopped"); }
if (ff) {
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  const wav = await p.evaluate(async (s) => {
    const [l, r] = await window.sounds.render(0, s);
    const d = new DataView(new ArrayBuffer(44 + l.length * 4));
    const str = (o, x) => [...x].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); d.setUint32(4, 36 + l.length * 4, true); str(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, 48000, true); d.setUint32(28, 192000, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); str(36, "data"); d.setUint32(40, l.length * 4, true);
    l.forEach((v, i) => { d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, v)) * 32767, true); d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true); });
    let x = ""; const u = new Uint8Array(d.buffer); for (let i = 0; i < u.length; i += 32768) x += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(x);
  }, t);
  writeFileSync(`${out}.wav`, Buffer.from(wav, "base64"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-i", `${out}.wav`, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", out]);
  unlinkSync(tmp);
  if (!process.env.KEEP) unlinkSync(`${out}.wav`);
}
await b.close();
