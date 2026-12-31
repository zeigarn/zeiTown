// The figures' faces for the purses: node tools/portraits.mjs (dev server on 5199)
import { mkdirSync } from "node:fs";
import { launch } from "./shot.mjs";
const OUT = new URL("../public/figures/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const b = await launch();
const p = await b.newPage();
p.on("pageerror", (e) => console.log(String(e.stack ?? e).slice(0, 500)));
await p.setViewport({ width: 224, height: 224, deviceScaleFactor: 1 });
for (const f of ["kangal", "frog"]) {
  await p.goto(`http://localhost:5199/look.html?portrait=${f}`);
  await p.waitForFunction("window.ready", { timeout: 60000 });
  await p.screenshot({ path: `${OUT}${f}.webp`, type: "webp", quality: 88 });
}
await b.close();
