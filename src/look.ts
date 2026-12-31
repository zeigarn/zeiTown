// Bench for judging pictures, no game behind it:
//   look.html?side=1                      the second side from in front (0 to 3)
//   look.html?town=mardin                 one plot close up; &level=0..4 (4: landmark, default), &own=0 for raw clay
//   look.html?side=2&levels=3,4,0,2,4,1,3&own=1,1,0,1,1,1,1     states of the seven stops of that side
//   look.html?town=van&az=30&el=20&dist=5 &fov &blur &dx &dy     another point of view, in degrees round the plot
//   look.html?figure=bear&az=150          a figure on its stand, seen from behind (0: from in front)
//   look.html?figures=bear,pig            figures side by side on the road; &gap=0.5 closer together
//   ... &act=1&k=0.5                      in the middle of its second gesture; &mood=win&k=0.6 seconds into a mood
//   ... &live                             they live; a press makes them walk one stop, the keys 1 to 3 start a gesture
//   look.html?portrait=frog               the picture for the purses
import { Color, Vector3 } from "three";
import "./play/fonts.css";
import { STOPS, STOP_INDEX } from "./town/board";
import { DIM, Stage, stopAt } from "./scene/stage";
import { model } from "./scene/load";
import { COLOURS, Figure, type FigureId, type Mood } from "./play/figures";
import { Sounds } from "./play/sound";
import { Time } from "./play/time";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([document.fonts.load('700 40px "Zeigarn"'), document.fonts.load('600 40px "Zeigarn Text"')]);
const s = new Stage(document.querySelector("canvas")!, { phone: q.has("phone") });
/** Round `at`, in degrees. */
const look = (at: Vector3, dist: number, az: number, el: number, fov: number) => {
  const [a, e] = [(az * Math.PI) / 180, (el * Math.PI) / 180];
  s.camera.fov = fov;
  s.camera.position.set(at.x + Math.sin(a) * Math.cos(e) * dist, at.y + Math.sin(e) * dist, at.z + Math.cos(a) * Math.cos(e) * dist);
  s.camera.lookAt(at);
  s.lens.focus = num("focus", dist);
};
const missing: string[] = [];
const here = await fetch("/models/index.json").then((r) => r.json());
const nameOf = (i: number) => (STOPS[i].kind === "board" ? "notice" : STOPS[i].id);
const has = (n: string) => { if (here[n]) return true; missing.push(n); return false; };
const face = q.get("portrait");
if (face) {
  const POSE: Record<string, { ry: number; el: number; dist: number; at: [number, number, number]; fov: number }> = {
    kangal: { ry: 0.62, el: 8, dist: 3, at: [0.07, 0.75, 0.1], fov: 17 },
    frog: { ry: 0.5, el: 11, dist: 3.05, at: [0, 0.36, 0], fov: 18 },
    bear: { ry: 0.45, el: 8, dist: 3, at: [0.02, 0.68, 0], fov: 17 },
    badger: { ry: 0.55, el: 12, dist: 3, at: [0.09, 0.35, 0.05], fov: 17.5 },
    orca: { ry: 0.95, el: 9, dist: 3.2, at: [0.02, 0.56, 0], fov: 21.5 },
    pig: { ry: 0.6, el: 11, dist: 3, at: [0.02, 0.47, 0], fov: 18.5 },
    coil: { ry: 0.35, el: 12, dist: 3.4, at: [0, 0.54, 0], fov: 19.5 },
    tractor: { ry: 0.75, el: 13, dist: 3.1, at: [-0.02, 0.4, 0], fov: 20.5 },
  };
  const p = POSE[face] ?? { ry: num("ry", 0.55), el: num("el", 9), dist: num("dist", 3), at: [num("dx", 0), num("dy", 0.45), 0], fov: num("fov", 18) };
  const f = await model(face);
  f.material.u.uLit.value = 1;
  f.group.rotation.y = p.ry;
  f.group.position.set(0, 0, 4.4);
  s.scene.add(f.group);
  s.scene.background = new Color(COLOURS[face as FigureId]).multiplyScalar(0.55);
  look(new Vector3(p.at[0], p.at[1], 4.4 + p.at[2]), p.dist, 0, p.el, p.fov);
  s.lens.blur = 0;
  s.lens.vignette = 0;
} else {
  const town = q.get("town");
  const fig = q.get("figure") ?? q.get("figures");
  const side = town ? Math.floor(STOP_INDEX.get(town)! / 8) : num("side", 0);
  const near = (i: number) => (i >= side * 8 && i <= side * 8 + 8) || i === (side * 8 + 8) % 32;
  await s.build(STOPS.map((x, i) => (near(i) ? (has(nameOf(i)) ? nameOf(i) : x.kind === "corner" ? "square" : "blank") : null)));
  s.signs.write(STOPS.map((x) => ({ name: x.id[0].toUpperCase() + x.id.slice(1), note: "price" in x ? `${x.price} akçe` : "" })));
  const lv = (q.get("levels") ?? "4,4,4,4,4,4,4").split(",").map(Number);
  const own = (q.get("own") ?? "1,1,1,1,1,1,1").split(",").map(Number);
  await Promise.all(s.towns.map((t) => t?.rest()));
  for (let i = 0; i < 32; i += 1) {
    const k = (i % 8) - 1;
    s.set(i, i === STOP_INDEX.get(town ?? "") ? num("level", 4) : (lv[k] ?? 0), k < 0 || STOPS[i].kind === "board" || !!(town ? num("own", 1) : own[k]));
  }
  s.turntable.rotation.y = (-side * Math.PI) / 2;
  const front = (i: number) => { const k = i % 8; return new Vector3(k ? -DIM.half + DIM.C + DIM.W * (k - 0.5) : -DIM.half + DIM.C / 2, 0, DIM.half - DIM.D - (k ? DIM.P / 2 : 0.3)); };
  if (fig) {
    const list = fig.split(",") as FigureId[];
    const time = new Time(s);
    const gap = num("gap", 1);
    const all = await Promise.all(list.map((id) => new Figure(id, s, time, new Sounds(), () => q.has("calm")).build()));
    const inner = all as unknown as { begin: (n: number) => void; p: { k: number } }[];
    const place = (n: number) => { const p = stopAt(3 + n * gap); return new Vector3(p.x, 0.002, p.z); };
    all.forEach((f, n) => f.put(place(n), q.has("figure") ? (-num("az", 25) * Math.PI) / 180 : 0.5));
    if (q.has("act")) inner.forEach((f) => f.begin(num("act", 0)));
    if (q.has("mood")) for (const f of all) void f.feel(q.get("mood") as Mood);
    if (q.has("act") || q.has("mood")) for (let t = 0; t < (q.has("mood") ? num("k", 0.5) : 9); t += 1 / 60) { if (q.has("act") && inner[0].p.k >= num("k", 0.5)) break; for (const f of s.ticks) f(1 / 60, t); await null; }
    Object.assign(window, { figures: all, begin: (n: number) => inner.forEach((f) => f.begin(n)) });
    if (q.has("live")) {
      let n = 0;
      addEventListener("pointerdown", () => { n += 1; all.forEach((f, i) => void f.step(place(i + n), n, true)); });
      addEventListener("keydown", (e) => { if ("123".includes(e.key)) inner.forEach((f) => f.begin(Number(e.key) - 1)); });
    }
    const p = stopAt(3 + ((list.length - 1) * gap) / 2);
    look(new Vector3(p.x, num("dy", 0.24), p.z), num("dist", list.length > 1 ? 5.4 : 2.6), 0, num("el", 14), num("fov", 24));
  } else if (town) {
    const p = front(STOP_INDEX.get(town)!);
    p.y = num("dy", 0.22);
    p.x += num("dx", 0);
    look(p, num("dist", 5), num("az", 8), num("el", 26), num("fov", 24));
  } else look(new Vector3(num("dx", 0), num("dy", 0.1), 5.6), num("dist", 11.5), num("az", 0), num("el", 27), num("fov", 24));
  if (q.has("blur")) s.lens.blur = num("blur", 2);
  else s.lens.blur = 1.2;
}
s.resize(innerWidth, innerHeight, devicePixelRatio);
s.frame(0.016);
s.frame(0.016);
if (missing.length) console.log("not modelled yet:", missing.join(" "));
Object.assign(window, { ready: true, stage: s });
if (q.has("live")) {
  let before = performance.now();
  const go = (now: number) => { s.frame(Math.min(0.05, (now - before) / 1000)); before = now; requestAnimationFrame(go); };
  requestAnimationFrame(go);
}
