// Plays the real game on a clock of its own, frame by frame, and keeps pictures or a film of it.
//   npx vite preview --port 5198 &
//   node tools/film.mjs shots <dir> [w h dpr phone] [scene,scene]     stills, by default of all scenes
//   node tools/film.mjs film <out.mp4> [w h dpr phone] [scenes]       30 pictures a second, with the sounds laid under them
// LANG2=tr for Turkish. The dice are laid down, so that a short film shows much; the rest is the game as it is.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, unlinkSync, writeFileSync } from "node:fs";
import { THROWS, midgame } from "./midgame.mjs";
import { launch } from "./shot.mjs";
const [, , mode, out, w = 1440, h = 900, dpr = 1, phone = "", only = ""] = process.argv;
const FPS = mode === "film" ? 30 : 20;
const lang = process.env.LANG2 ?? "en";
const tr = lang === "tr";
const base = process.env.URL ?? "http://localhost:5198/index.html";
const b = await launch(["--autoplay-policy=no-user-gesture-required"]);
if (mode === "shots") mkdirSync(out, { recursive: true });

/** One page with its own clock. `kept` is a game that lies there already. */
async function open(kept, seats, file) {
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log("ERR", String(e.stack ?? e).slice(0, 600)));
  p.on("console", (m) => { if (m.type() === "error") console.log(m.text().slice(0, 600)); });
  await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr, isMobile: phone === "phone", hasTouch: phone === "phone" });
  await p.evaluateOnNewDocument((kept, seats) => {
    localStorage.clear();
    if (kept) localStorage.setItem("zeitown.game", kept);
    if (seats) localStorage.setItem("zeitown.seats", JSON.stringify(seats));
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
  }, kept, seats);
  await p.goto(`${base}?film&lang=${lang}&seed=4`);
  await p.waitForFunction("window.ready", { timeout: 90000, polling: 100 });
  if (innerWide()) await new Promise((r) => { setTimeout(r, 4000); });
  let ff = null;
  if (file) ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", `${file}.silent.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
  let t = 0;
  const run = async (s) => {
    for (let i = 0; i < Math.max(1, Math.round(s * FPS)); i += 1) {
      await p.evaluate((dt) => window.__step(dt), 1 / FPS);
      t += 1 / FPS;
      if (!ff) continue;
      const j = await p.screenshot({ type: "jpeg", quality: 95, optimizeForSpeed: true });
      if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once("drain", r));
    }
  };
  const until = async (f, max = 60) => { const end = t + max; while (t < end && !(await p.evaluate(f))) await run(1 / FPS); if (t >= end) throw new Error(`waited in vain: ${f}`); };
  const free = "!window.table.view.busy";
  const stage = (s) => until(`${free} && window.table.view.game.stage==='${s}' && !window.table.view.game.players[window.table.view.game.turn].mind`);
  const press = (text, n = 0) => p.evaluate((q, n) => { const e = [...document.querySelectorAll("button:not(:disabled)")].filter((x) => (x.innerText || x.ariaLabel || "").includes(q))[n]; if (!e) throw new Error(`no button ${q}: ${[...document.querySelectorAll("button")].map((x) => x.innerText || x.ariaLabel).join(" | ")}`); e.click(); }, text, n);
  const hold = () => p.evaluate(() => document.querySelector(".hold").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 })));
  const throws = (list) => p.evaluate((x) => { window.table.throws = x; }, list);
  const shot = async (name) => { if (mode === "shots") { await p.screenshot({ path: `${out}/${name}-${w}x${h}${tr ? "-tr" : ""}.png` }); console.log(name, t.toFixed(1)); } };
  /** Pictures and sounds of this page as one piece. */
  const end = async () => {
    if (!ff) return p.close();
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
    writeFileSync(`${file}.wav`, Buffer.from(wav, "base64"));
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", `${file}.silent.mp4`, "-i", `${file}.wav`, "-vf", `fade=t=in:d=0.6,fade=t=out:st=${(t - 0.7).toFixed(2)}:d=0.7`, "-af", `afade=t=in:d=0.4,afade=t=out:st=${(t - 1.2).toFixed(2)}:d=1.2`, "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-shortest", file]);
    unlinkSync(`${file}.silent.mp4`);
    unlinkSync(`${file}.wav`);
    await p.close();
  };
  return { p, run, until, stage, press, hold, throws, shot, end, free };
}
const innerWide = () => +w > +h;
const T = tr ? { begin: "Yeni oyun", add: "Oyuncu ekle", sit: "Masaya otur", roll: "Zar at", walk: "adım yürü", stay: "Karada kal", pass: "Zarları ver", resume: "Devam et", ferry: "Taşucu", land: "simge yapı", invite: "Pazarı davet et", rock: "kaya", bus: "Selçuk", trade: "Takas", close: "Kapat", yes: "Anlaştık", no: "Yok, sağ ol" } : { begin: "New game", add: "Add a player", sit: "Sit down", roll: "Throw", walk: "Walk", stay: "Stay ashore", pass: "Pass the dice", resume: "Carry on", ferry: "Taşucu", land: "Landmark for Göreme", invite: "Invite the market", rock: "rock", bus: "Selçuk", trade: "Trade", close: "Close", yes: "Agreed", no: "No, thank you" };
const F = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor"];
const seats = (n) => F.slice(0, n).map((figure, i) => ({ figure, name: "", mind: i > 0 }));

const SCENES = {
  /** From the title to the first town that is bought and glazed. */
  async start(file) {
    const s = await open(null, seats(mode === "film" ? 4 : 8), file);
    await s.run(2.6);
    await s.shot("01-title");
    await s.press(T.begin);
    await s.run(3);
    await s.shot("02-seats");
    await s.press(T.sit);
    await s.until("window.whole");
    await s.stage("roll");
    await s.throws([[2, 3], [3, 3], [1, 2], [4, 3], [1, 5], [2, 4], [3, 1], [5, 2]]);
    await s.run(1);
    await s.press(T.roll);
    await s.stage("walk");
    await s.run(1.1);
    await s.press(T.walk);
    await s.until("window.table.view.game.stage!=='walk' && !window.table.view.busy");
    await s.run(1.9);
    await s.shot("03-deed");
    if (await s.p.evaluate("window.table.view.game.stage==='buy'")) {
      await s.hold();
      await s.until("window.stage.towns.some(t=>t.uniforms.uGlaze.value>.42&&t.uniforms.uGlaze.value<.8)");
      await s.shot("04-glaze");
    }
    await s.stage("end");
    await s.run(1.2);
    if (mode === "film") {
      await s.press(T.pass);
      // Somebody may ask for a trade on the way round.
      for (let i = 0; i < 6; i += 1) {
        await s.until(`window.table.view.ask || (${s.free} && window.table.view.game.stage==='roll' && window.table.view.game.turn===0)`, 90);
        if (!(await s.p.evaluate("!!window.table.view.ask"))) break;
        await s.run(2.6);
        await s.press(i ? T.no : T.yes);
        await s.run(0.5);
      }
      await s.run(1.5);
    }
    await s.end();
  },
  /** One round in the second week. */
  async round(file) {
    const s = await open(midgame(lang), null, file);
    await s.run(1.4);
    await s.press(T.resume);
    await s.until("window.whole");
    await s.stage("roll");
    await s.throws(THROWS);
    await s.run(1);
    await s.shot("05-table");
    await s.press(T.roll);
    await s.stage("walk");
    await s.run(0.9);
    await s.press(T.walk);
    await s.stage("ferry");
    await s.run(1.2);
    await s.press(T.ferry);
    if (process.env.RIDES) for (let i = 0; i < 6; i += 1) { await s.run(0.7); await s.shot(`ferry-${i}`); }
    else await s.run(3);
    await s.shot("06-ferry");
    await s.stage("buy");
    await s.run(1.6);
    await s.hold();
    await s.stage("end");
    await s.run(0.8);
    await s.press(T.land);
    await s.until("window.table.view.lines.at(-1).k==='landmark'");
    await s.run(2.9);
    await s.shot("07-landmark");
    await s.stage("end");
    await s.run(1);
    await s.press(T.invite);
    await s.run(1.3);
    await s.press(T.rock);
    await s.stage("end");
    await s.run(0.8);
    if (mode === "shots") { await s.press(T.trade); await s.run(1.2); await s.p.evaluate(() => { document.querySelectorAll(".deal .goods-pick button, .deal .picks button")[0]?.click(); }); await s.run(0.6); await s.shot("08-trade"); await s.press(T.close); await s.run(0.5); }
    await s.press(T.pass);
    await s.until("window.table.view.lines.some(l=>l.k==='rent')");
    await s.run(1.3);
    await s.shot("09-rent");
    await s.until("window.table.view.notice", 60);
    await s.run(1);
    await s.shot("10-notice");
    await s.stage("roll");
    await s.run(1.2);
    await s.shot("11-market");
    await s.press(T.roll);
    await s.stage("walk");
    await s.run(0.8);
    await s.press(T.walk);
    await s.stage("bus");
    await s.run(1.5);
    await s.press(T.bus);
    if (process.env.RIDES) for (let i = 0; i < 6; i += 1) { await s.run(0.6); await s.shot(`coach-${i}`); }
    else await s.run(2.4);
    await s.shot("12-coach");
    await s.stage("buy");
    await s.run(1.4);
    await s.hold();
    await s.stage("end");
    await s.run(2.2);
    await s.end();
  },
  /** The last round, and who has won. */
  async end(file) {
    const s = await open(midgame(lang, 28), null, file);
    await s.run(1.2);
    await s.press(T.resume);
    await s.until("window.whole");
    await s.stage("roll");
    await s.throws(THROWS);
    await s.run(0.6);
    await s.press(T.roll);
    await s.stage("walk");
    await s.run(0.6);
    await s.press(T.walk);
    await s.stage("ferry");
    await s.run(0.8);
    await s.press(T.stay);
    await s.stage("end");
    await s.run(0.8);
    await s.press(T.pass);
    await s.until("window.table.view.over", 90);
    await s.run(3.4);
    await s.shot("13-end");
    await s.run(3);
    await s.end();
  },
};
const names = only ? only.split(",") : Object.keys(SCENES);
const files = [];
for (const n of names) {
  const file = mode === "film" ? `${out}.${n}.mp4` : null;
  try { await SCENES[n](file); } catch (e) { console.log("STOPPED", n, e.message); process.exitCode = 1; }
  if (file) files.push(file);
}
await b.close();
if (mode === "film" && !process.exitCode) {
  writeFileSync(`${out}.txt`, files.map((f) => `file '${f}'`).join("\n"));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${out}.txt`, "-c", "copy", "-movflags", "+faststart", out]);
  for (const f of [...files, `${out}.txt`]) unlinkSync(f);
}
