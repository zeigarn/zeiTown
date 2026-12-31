// Plays whole games on the built page with nothing but the keyboard, from the title to the ending.
//   npm run build && npx vite preview --port 5198 & npm run play
//   node tools/play.mjs [games]      each game has other seats, another language, another size; every second one with reduced motion
// The table's own clock runs fast, or a game would take a quarter of an hour; keys and screens are as they are.
import { launch } from "./shot.mjs";
const base = process.env.URL ?? "http://localhost:5198/index.html";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const GAMES = [{ add: 0, lang: "en", w: 1440, h: 900 }, { add: 1, lang: "tr", w: 390, h: 844 }, { add: 3, lang: "en", w: 1024, h: 700 }, { add: 5, lang: "tr", w: 1440, h: 900 }].slice(0, Number(process.argv[2] ?? 2));
let bad = 0;
const b = await launch(["--autoplay-policy=no-user-gesture-required"]);
for (const [n, o] of GAMES.entries()) {
  const p = await b.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await p.setViewport({ width: o.w, height: o.h, deviceScaleFactor: 1 });
  if (n % 2) await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await p.goto(`${base}?lang=${o.lang}&seed=${31 + n}`);
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction("window.ready", { timeout: 60000 });
  await wait(500);
  const focus = () => p.evaluate(() => { const e = document.activeElement; const out = [...document.querySelectorAll("button:not(:disabled)")].filter((x) => x.offsetParent); return { text: (e?.innerText || e?.ariaLabel || "").replace(/\s+/g, " ").trim(), tag: e?.tagName, hold: !!e?.classList.contains("hold"), row: !!e?.closest(".rows"), big: !!e?.classList.contains("big"), main: !!e?.closest(".acts, .deed, .sheet, .intro, footer"), n: out.length, ring: e ? getComputedStyle(e).outlineStyle !== "none" || getComputedStyle(e).boxShadow !== "none" : false }; });
  const enter = async (hold) => { if (hold) { await p.keyboard.down("Enter"); await wait(850); await p.keyboard.up("Enter"); } else await p.keyboard.press("Enter"); };
  /** Tab until the focus is on what is looked for; true when it was found. */
  const to = async (ok, most = 60) => { for (let i = 0; i < most; i += 1) { const f = await focus(); if (f.tag === "BUTTON" && ok(f)) return true; await p.keyboard.press("Tab"); } return false; };
  const pressed = {};
  const trail = [];
  const count = (k) => { pressed[k] = (pressed[k] ?? 0) + 1; };
  await enter(); // New game has the focus
  await wait(700);
  const word = (en, tr) => (o.lang === "en" ? en : tr);
  for (let i = 0; i < o.add; i += 1) if (await to((f) => f.text === word("Add a player", "Oyuncu ekle"))) await enter();
  if (!(await to((f) => f.text === word("Sit down", "Masaya otur")))) { console.log("no way to sit down"); bad += 1; }
  await enter();
  await p.waitForFunction("window.whole", { timeout: 60000 });
  await p.evaluate(() => { const s = window.stage; setInterval(() => { for (let i = 0; i < 40; i += 1) for (const f of s.ticks) f(0.05, (s.time += 0.05)); }, 16); });
  let moves = 0;
  let stuck = 0;
  let last = "";
  const started = Date.now();
  let end = null;
  while (Date.now() - started < 400000) {
    await p.waitForFunction("!window.table.view.busy || window.table.view.over || window.table.view.notice || window.table.view.ask", { timeout: 120000 });
    await wait(60);
    const s = await p.evaluate(() => { const v = window.table.view, g = v.game; return { over: v.over, kind: v.notice ? "notice" : v.ask ? "offer" : v.busy ? "busy" : g.stage, key: `${g.log.length}|${g.stage}|${g.turn}|${g.day}|${v.notice}|${!!v.ask}`, sum: g.bank + g.players.reduce((a, x) => a + x.cash, 0) }; });
    if (s.over) { end = s; break; }
    if (s.sum !== 0) { console.log("the ledger is not at zero"); bad += 1; break; }
    if (s.kind === "busy") continue;
    stuck = s.key === last ? stuck + 1 : 0;
    last = s.key;
    if (stuck > 25) { console.log("stuck at", s.kind, (await focus()).text, trail.slice(-40, -20)); bad += 1; break; }
    const pass = word("Pass the dice", "Zarları ver");
    const build = word("House in|Landmark for", "\\. ev|simge");
    if (s.kind === "end") { if (stuck || !(await to((f) => new RegExp(build).test(f.text), 5))) await to((f) => f.text.startsWith(pass)); }
    else if (s.kind === "debt") await to((f) => new RegExp(word("Choose for me|^Pay ", "Benim için seç|^Öde|öde$")).test(f.text));
    else if (s.kind === "bus" || s.kind === "craftsmen") await to((f) => f.row);
    else await to((f) => f.main);
    const f = await focus();
    if (f.tag !== "BUTTON") continue;
    if (!f.ring) { console.log("the focus cannot be seen on", f.text); bad += 1; }
    trail.push(`${s.kind}: ${f.text.slice(0, 30)}`);
    await enter(f.hold);
    count(s.kind);
    moves += 1;
    await wait(f.hold ? 500 : 60);
  }
  const done = await p.evaluate(() => ({ winners: window.table.view.game.winners.length, day: window.table.view.game.day, kept: !!localStorage.getItem("zeitown.game"), heading: document.querySelector(".sheet h2, .over h2")?.textContent, sounds: window.sounds.log.length }));
  if (!end || !done.winners || done.kept || errors.length) bad += 1;
  console.log(`game ${n + 1}: ${3 + o.add} seats, ${o.lang}, ${o.w}x${o.h}${n % 2 ? ", reduced motion" : ""}: ${end ? "played to the end" : "NOT finished"} in ${Math.round((Date.now() - started) / 1000)} s, ${moves} keys on ${JSON.stringify(pressed)}; ${JSON.stringify(done)}; errors ${JSON.stringify(errors)}`);
  await p.close();
}
await b.close();
console.log(bad ? `${bad} faults` : "no faults");
process.exit(bad ? 1 : 0);
