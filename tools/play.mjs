// Plays the built slice in real time with nothing but the keyboard, once as it is and once with reduced motion.
//   npm run build && npx vite preview --port 5198 & node tools/play.mjs
import { launch } from "./shot.mjs";
const base = process.env.URL ?? "http://localhost:5198/slice.html";
const b = await launch(["--autoplay-policy=no-user-gesture-required"]);
for (const calm of [false, true]) {
  const p = await b.newPage();
  const errors = [];
  let bytes = 0;
  const c = await p.createCDPSession();
  await c.send("Network.enable");
  c.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  if (calm) await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  const t0 = Date.now();
  await p.goto(`${base}?lang=en`);
  await p.waitForFunction("window.ready", { timeout: 60000 });
  await p.waitForSelector(".intro .plate");
  const ready = Date.now() - t0;
  const loaded = bytes;
  const said = [];
  for (let i = 0; i < 140; i += 1) {
    const s = await p.evaluate(() => ({ over: window.table.view.over, focus: document.activeElement?.innerText?.replace(/\n/g, " | ") ?? "", hold: !!document.activeElement?.classList.contains("hold"), tag: document.activeElement?.tagName, ctx: window.sounds.log.length }));
    if (s.over) break;
    if (s.tag === "BUTTON") {
      said.push(s.focus);
      if (s.hold) { await p.keyboard.down("Enter"); await new Promise((r) => setTimeout(r, 800)); await p.keyboard.up("Enter"); } else await p.keyboard.press("Enter");
    }
    else if (s.tag === "SECTION") await p.keyboard.press("Tab");
    await new Promise((r) => setTimeout(r, s.tag === "SECTION" ? 60 : 900));
  }
  const end = await p.evaluate(() => ({ over: window.table.view.over, cash: window.table.view.cash, sum: window.table.view.game.bank + window.table.view.game.players.reduce((n, x) => n + x.cash, 0), log: document.querySelector("[role=log]")?.innerText, sounds: window.sounds.log.length }));
  console.log(calm ? "reduced motion" : "as it is", JSON.stringify({ ready, KB: Math.round(loaded / 1024), pressed: said, ...end, errors }, null, 1));
  await p.close();
}
await b.close();
