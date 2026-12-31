// Cuts the recorded takes for public/sounds and writes CREDITS.md. Sources are CC0 sets kept outside this repo:
//   SFX=/path/to/sfx node tools/sounds.mjs
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, writeFileSync } from "node:fs";
const SFX = process.env.SFX ?? "../ZeigarnRevolution/inputs/sfx";
const OUT = new URL("../public/sounds/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const K = (n) => ({ file: `kenney/kenney_impact-sounds/Audio/${n}.ogg`, title: `Impact Sounds: ${n}`, by: "Kenney", link: "https://kenney.nl/assets/impact-sounds" });
const R = (n) => ({ file: `kenney/kenney_rpg-audio/Audio/${n}.ogg`, title: `RPG Audio: ${n}`, by: "Kenney", link: "https://kenney.nl/assets/rpg-audio" });
const F = (id, title, by) => (at, len) => ({ file: `fsd50k/${id}.wav`, title, by, link: `https://freesound.org/s/${id}/`, at, len });
const table = F(419469, "11 - coins on a table.wav", "14G_Panska_Vagnerova_Adela");
const rustle2 = F(426815, "paper_rustle_2.wav", "StarTowerStudio");
const rustle1 = F(426816, "paper_rustle_1.wav", "StarTowerStudio");
const five = [0, 1, 2, 3, 4];
/** group: [takes, filter] */
const SET = {
  felt: [five.map((i) => K(`footstep_carpet_00${i}`)), "highpass=f=130,equalizer=f=420:t=q:w=1:g=5,lowpass=f=3200"],
  rim: [five.map((i) => K(`impactWood_light_00${i}`)), "lowpass=f=7000"],
  clack: [five.map((i) => K(`impactPlate_light_00${i}`)), "highpass=f=500"],
  wood: [five.map((i) => K(`impactWood_medium_00${i}`)), "lowpass=f=6000"],
  tile: [five.map((i) => K(`impactPlate_medium_00${i}`)), "lowpass=f=5200"],
  plank: [five.map((i) => K(`impactPlank_medium_00${i}`)), "lowpass=f=6500"],
  block: [[F(406272, "hit - wooden 02.wav", "Anthousai")(0, 0.6), F(406273, "hit - wooden 01.wav", "Anthousai")(0, 0.6)], "lowpass=f=6000"],
  coin: [[table(0.19, 0.17), table(0.36, 0.5), table(1.48, 0.27), table(1.75, 0.36), table(2.88, 0.17), table(3.05, 0.36), table(4.17, 0.5)], "highpass=f=250"],
  purse: [[F(336575, "coins - in cloth 01.wav", "Anthousai")(0.06, 0.6), F(393911, "Money Collect 2", "Pogmog")(0.02, 0.3)], "lowpass=f=9000"],
  paper: [[rustle2(0.58, 0.8), rustle2(2.22, 0.6), rustle2(2.84, 0.8), rustle1(2.08, 0.9)], "highpass=f=200"],
  slip: [[F(82383, "paper scrape 1.wav", "gynation")(0, 0.5), F(341805, "Letter Opening1.wav", "achase4u")(2.38, 0.42), F(341805, "Letter Opening1.wav", "achase4u")(4.85, 0.36)], "highpass=f=250"],
  stamp: [[0, 1, 2].map((i) => K(`impactWood_heavy_00${i}`)), "highpass=f=85,equalizer=f=380:t=q:w=0.8:g=11,lowpass=f=3400"],
  book: [[1, 2, 3].map((i) => R(`bookPlace${i}`)), "lowpass=f=5000"],
  cloth: [[1, 2, 3, 4].map((i) => R(`cloth${i}`)), "highpass=f=150"],
  tea: [[F(406716, "Tea Cups Clinking_quiet and soft.wav", "tlcolbe")(0.67, 0.9), F(406722, "Tea Cups Clinking_softer.wav", "tlcolbe")(1.19, 1.1)], "highpass=f=300"],
  tap: [five.map((i) => K(`impactGeneric_light_00${i}`)), "lowpass=f=5000"],
};
const rows = [];
const index = {};
let bytes = 0;
for (const [group, [takes, filter]] of Object.entries(SET)) {
  index[group] = takes.length;
  takes.forEach((t, i) => {
    const out = `${group}-${i}.mp3`;
    const cut = t.len ? ["-ss", String(t.at), "-t", String(t.len)] : [];
    const run = (af, end) => execFileSync("ffmpeg", ["-hide_banner", "-y", ...cut, "-i", `${SFX}/${t.file}`, "-ac", "1", "-ar", "44100", "-af", af, ...end], { stdio: ["ignore", "ignore", "pipe"], encoding: "utf8" });
    // Same peak for every take; how loud a sound is, the game decides.
    const log = execFileSync("sh", ["-c", `ffmpeg -hide_banner ${cut.join(" ")} -i "${SFX}/${t.file}" -ac 1 -af "${filter},volumedetect" -f null - 2>&1`], { encoding: "utf8" });
    const peak = Number(/max_volume: (-?[\d.]+)/.exec(log)[1]);
    const fade = t.len ? `,afade=t=out:st=${Math.max(0, t.len - 0.06)}:d=0.06` : "";
    run(`${filter},volume=${(-3 - peak).toFixed(1)}dB${fade}`, ["-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "80k", OUT + out]);
    bytes += statSync(OUT + out).size;
    rows.push(`| \`public/sounds/${out}\` | ${t.title}${t.len ? `, ${t.at} s to ${(t.at + t.len).toFixed(2)} s` : ""} | ${t.by} | CC0 1.0 | ${t.link} |`);
  });
}
writeFileSync(new URL("../src/slice/sounds.json", import.meta.url), JSON.stringify(index) + "\n");
writeFileSync(new URL("../CREDITS.md", import.meta.url), `# Credits

Everything in this list may be used, changed and passed on, also commercially. CC0 asks for no credit; we give it gladly.

## Recorded sounds

Each take was cut, filtered and brought to one level by \`tools/sounds.mjs\`.

| File | Source | By | Licence | Link |
|---|---|---|---|---|
${rows.join("\n")}

## Sounds made in code

The glaze running over a town, the quiet of the room, the burner of the balloon and the small room every sound lies in are computed in \`src/slice/sound.ts\`. No recording is behind them.

## Models, pictures and lettering

- All models in \`public/models\` are made in code by \`tools/models\`.
- Tile motifs and signs are drawn in code by \`src/scene/paint.ts\`; wood grain, stone, plaster and the rest by \`src/scene/textures.ts\`.
- Zeigarn Bold and Zeigarn Text: © zeigarn, not under the licence of the code, see \`src/assets/fonts/Zeigarn-FONT-LICENSE.txt\`.
- Zilla Slab and Libre Franklin (\`src/fonts\`): SIL Open Font License 1.1.
`);
console.log(rows.length, "takes,", Math.round(bytes / 1024), "KB");
