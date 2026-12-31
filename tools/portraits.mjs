// The figures' faces for the purses: node tools/portraits.mjs [figure ...] (dev server on 5199)
// Taken four times as large and drawn small, so that the grain of the shadows is gone.
import { mkdirSync, writeFileSync } from "node:fs";
import { launch } from "./shot.mjs";
const OUT = new URL("../public/figures/", import.meta.url).pathname, SIZE = 224, FINE = 4;
const all = ["kangal", "frog", "bear", "badger", "orca", "pig", "coil", "tractor"], some = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const b = await launch();
const p = await b.newPage();
p.on("pageerror", (e) => console.log(String(e.stack ?? e).slice(0, 500)));
await p.setViewport({ width: SIZE, height: SIZE, deviceScaleFactor: FINE });
for (const f of some.length ? some : all) {
  await p.goto(`http://localhost:5199/look.html?portrait=${f}`);
  await p.waitForFunction("window.ready", { timeout: 60000 });
  const url = await p.evaluate(async (size) => {
    let from = document.querySelector("canvas");
    while (from.width > size) {
      const half = Object.assign(document.createElement("canvas"), { width: from.width / 2, height: from.height / 2 });
      half.getContext("2d").drawImage(from, 0, 0, half.width, half.height);
      from = half;
    }
    return from.toDataURL("image/webp", 0.88);
  }, SIZE);
  writeFileSync(`${OUT}${f}.webp`, Buffer.from(url.split(",")[1], "base64"));
}
await b.close();
