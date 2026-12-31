// Bench for judging pictures, no game behind it:
//   look.html?side=1                      the second side from in front (0 to 3)
//   look.html?town=mardin                 one plot close up; &level=0..4 (4: landmark, default), &own=0 for raw clay
//   look.html?side=2&levels=3,4,0,2,4,1,3&own=1,1,0,1,1,1,1     states of the seven stops of that side
//   look.html?town=van&az=30&el=20&dist=5 &fov &blur &dx &dy     another point of view, in degrees round the plot
//   look.html?figure=bear&az=150          a figure on its stand, seen from behind (0: from in front)
//   look.html?figures=bear,pig            figures side by side on the road
//   look.html?portrait=frog               the picture for the purses
import { Color, Group, Vector3 } from "three";
import "./play/fonts.css";
import { STOPS, STOP_INDEX } from "./town/board";
import { DIM, Stage, stopAt } from "./scene/stage";
import { model } from "./scene/load";
import { clay } from "./scene/clay";
import { COLOURS, type FigureId } from "./play/figures";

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
const figure = async (id: string) => {
  const g = new Group();
  const c = new Color(COLOURS[id as FigureId] ?? "#888");
  const st = await model("stand", clay());
  st.material.u.uTint.value.set(c.r, c.g, c.b, 1);
  const f = await model(id);
  f.group.position.y = 0.064;
  g.add(st.group, f.group);
  return g;
};
const face = q.get("portrait");
if (face) {
  const POSE: Record<string, { ry: number; el: number; dist: number; at: [number, number, number]; fov: number }> = {
    kangal: { ry: 0.55, el: 6, dist: 2.7, at: [0.1, 0.73, 0.1], fov: 15 },
    frog: { ry: 0.5, el: 11, dist: 3.05, at: [0, 0.36, 0], fov: 18 },
  };
  const p = POSE[face] ?? { ry: num("ry", 0.55), el: num("el", 9), dist: num("dist", 3), at: [num("dx", 0), num("dy", 0.45), 0], fov: num("fov", 18) };
  const f = await model(face);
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
    const list = fig.split(",");
    for (const [n, id] of list.entries()) {
      const g = await figure(id);
      const p = stopAt(3 + n);
      g.position.set(p.x, 0.001, p.z);
      g.scale.setScalar(0.42);
      g.rotation.y = q.has("figure") ? (-num("az", 25) * Math.PI) / 180 : 0.5;
      s.add(g);
    }
    const p = stopAt(3 + (list.length - 1) / 2);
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
