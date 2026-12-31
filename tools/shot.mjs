// Pictures of a page: node tools/shot.mjs out.png "look.html?..." [w h dpr]
import puppeteer from "puppeteer-core";
export const launch = (args = []) => puppeteer.launch({ executablePath: process.env.BROWSER ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: "new", args: ["--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars", "--use-angle=metal", ...args] });
if (import.meta.url === `file://${process.argv[1]}`) {
  const [, , out, url, w = 1440, h = 900, dpr = 1] = process.argv; const b = await launch(); const p = await b.newPage(); await p.setViewport({ width: +w, height: +h, deviceScaleFactor: +dpr });
  p.on("console", (m) => { if (!/vite/.test(m.text())) console.log(m.text().slice(0, 1800)); }); p.on("pageerror", (e) => console.log("ERR", String(e.stack ?? e).slice(0, 600)));
  await p.goto(`http://localhost:5199/${url}`); await p.waitForFunction("window.ready", { timeout: 60000 }).catch((e) => console.log(e.message)); await new Promise((r) => setTimeout(r, 300)); await p.screenshot({ path: out }); await b.close();
}
