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
const wavesAt = F(333923, "Cley_beach_waves_160124_0096S12.wav", "norfolksoundman9");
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
  // What runs, burns, rings and sails.
  pour: [[F(328090, "Pouring Water", "blankpon")(1.2, 3), F(243558, "ZOOM0014.flac", "residentsparking")(3, 3)], "highpass=f=280,lowpass=f=6500,afade=t=in:d=0.5"],
  ice: [[F(263925, "Ice 4  - Slow", "JarredGibb")(0.4, 3), F(263905, "Ice 1", "JarredGibb")(0, 2.8)], "highpass=f=900,lowpass=f=9000"],
  flame: [[F(386201, "Match - Lighting and burning close stereo", "ldezem")(0.2, 2.2), F(86342, "Bonfire CU with hiss.aif", "surrey_film")(3, 2.2)], "lowpass=f=2600,afade=t=in:d=0.08"],
  horn: [[F(261846, "Staten Island Ferry Horn.mp3", "nathanvladimirovich")(0.3, 3.2)], "lowpass=f=1400,afade=t=in:d=0.12"],
  splash: [[F(316586, "Water_Paddle_medsoft_008.wav", "EpicWizard")(0, 1.5), F(316580, "Water_Paddle_med_018.wav", "EpicWizard")(0, 1.3), F(316596, "Water_Paddle_med_013.wav", "EpicWizard")(0, 1.3)], "highpass=f=180,lowpass=f=6000"],
  coach: [[F(134898, "Truck Driving", "jberkuta14")(3, 3)], "lowpass=f=900,afade=t=in:d=0.6"],
  bell: [[F(347139, "Antique fireplace clock bell one strike", "Kinoton")(0, 5)], "highpass=f=200,lowpass=f=7000"],
  pen: [[F(335512, "writing-long-sketch-06", "newagesoup")(0, 1.4), F(337089, "writing - pencil 01.wav", "Anthousai")(2, 1.4)], "highpass=f=300"],
  goat: [[F(200333, "Baby goat bleating", "jsbarrett")(0.2, 1.8)], "highpass=f=250,lowpass=f=5000"],
  key: [[F(337178, "pentax me - film wind 03.wav", "Anthousai")(0.1, 1.2)], "highpass=f=300,lowpass=f=6000"],
  buzz: [[F(434344, "Buzzing old fridge", "draftcraft")(4, 1.6)], "highpass=f=90,lowpass=f=1200,afade=t=in:d=0.3"],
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
    const out2 = t.len > 1.2 ? t.len * 0.35 : 0.06; // what is long dies away slowly
    const fade = t.len ? `,afade=t=out:st=${Math.max(0, t.len - out2)}:d=${out2}` : "";
    run(`${filter},volume=${(-3 - peak).toFixed(1)}dB${fade}`, ["-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "80k", OUT + out]);
    bytes += statSync(OUT + out).size;
    rows.push(`| \`public/sounds/${out}\` | ${t.title}${t.len ? `, ${t.at} s to ${(t.at + t.len).toFixed(2)} s` : ""} | ${t.by} | CC0 1.0 | ${t.link} |`);
  });
}
// The room: two long takes that go round without a seam (their end is laid over their beginning), fetched after everything else.
const beds = [["sea", wavesAt(0, 24), "highpass=f=120,lowpass=f=2600"], ["night", F(210585, "crickets ambient background.wav", "Agonda")(0, 14.2), "highpass=f=900,lowpass=f=7000"]];
for (const [name, t, filter] of beds) {
  const x = 3, body = t.len - x;
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", `${SFX}/${t.file}`, "-filter_complex", `[0:a]aformat=channel_layouts=mono,aresample=44100,atrim=0:${t.len},asetpts=PTS-STARTPTS,${filter},asplit[a][b];[a]atrim=${x}:${t.len},asetpts=PTS-STARTPTS[m];[b]atrim=0:${x},asetpts=PTS-STARTPTS[h];[m][h]acrossfade=d=${x}:c1=qsin:c2=qsin,loudnorm=I=-26:TP=-6[o]`, "-map", "[o]", "-ar", "44100", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "56k", `${OUT}bed-${name}.mp3`]);
  bytes += statSync(`${OUT}bed-${name}.mp3`).size;
  rows.push(`| \`public/sounds/bed-${name}.mp3\` | ${t.title}, 0 s to ${t.len} s, made to go round (${body} s) | ${t.by} | CC0 1.0 | ${t.link} |`);
}
// The music: four pieces of the Open Goldberg Variations, played by a person at a grand piano. Sources beside the films, outside git.
const MUSIC = process.env.MUSIC ?? "../zeiTown-film/music-source";
const TUNES = [["aria", "01_-_Aria", "Aria"], ["canon", "10_-_Variatio_9_a_1_Clav_Canone_alla_Terza", "Variatio 9"], ["slow", "14_-_Variatio_13_a_2_Clav", "Variatio 13"], ["box", "20_-_Variatio_19_a_1_Clav", "Variatio 19"]];
const MOUT = new URL("../public/music/", import.meta.url).pathname;
mkdirSync(MOUT, { recursive: true });
for (const [name, file, title] of TUNES) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", `${MUSIC}/${file}.mp3`, "-af", "loudnorm=I=-24:TP=-4:LRA=9,lowpass=f=9000", "-ar", "44100", "-map_metadata", "-1", "-map", "0:a", "-c:a", "libmp3lame", "-b:a", "64k", "-joint_stereo", "1", `${MOUT}${name}.mp3`]);
  rows.push(`| \`public/music/${name}.mp3\` | J. S. Bach, Goldberg Variations BWV 988, ${title} (The Open Goldberg Variations, 2012) | Kimiko Ishizaka, piano | CC0 1.0 | https://archive.org/details/The_Open_Goldberg_Variations-11823 |`);
}
writeFileSync(new URL("../src/play/sounds.json", import.meta.url), JSON.stringify(index) + "\n");
writeFileSync(new URL("../CREDITS.md", import.meta.url), `# Credits

Everything in this list may be used, changed and passed on, also commercially. CC0 asks for no credit; we give it gladly.

## Sounds and music

Each take was cut, filtered and brought to one level by \`tools/sounds.mjs\`.

| File | Source | By | Licence | Link |
|---|---|---|---|---|
${rows.join("\n")}

No sound and no music is made by a machine: \`src/play/sound.ts\` plays these takes a shade higher or lower, louder or softer, several at once, and lays them into one small room.

## Models, pictures and lettering

- All models in \`public/models\` are made in code by \`tools/models\`.
- Tile motifs and signs are drawn in code by \`src/scene/paint.ts\`; wood grain, stone, plaster and the rest by \`src/scene/textures.ts\`.
- Zeigarn Bold and Zeigarn Text: © zeigarn, not under the licence of the code, see \`src/assets/fonts/Zeigarn-FONT-LICENSE.txt\`.
`);
console.log(rows.length, "takes,", Math.round(bytes / 1024), "KB");
