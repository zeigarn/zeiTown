// Bench for judging pictures: look.html?cam=x,y,z&at=x,y,z&fov=24, or ?portrait=frog, or ?figure=frog
import { Group } from "three";
import "./slice/fonts.css";
import { STOPS } from "./town/board";
import { Stage, stopAt } from "./scene/stage";
import { model } from "./scene/load";
import { COLOURS, type FigureId } from "./slice/figures";
const q = new URLSearchParams(location.search);
const v = (k: string, d: number[]) => (q.get(k)?.split(",").map(Number) ?? d) as [number, number, number];
await Promise.all([document.fonts.load('700 40px "Zeigarn"'), document.fonts.load('600 40px "Zeigarn Text"')]);
const s = new Stage(document.querySelector("canvas")!, { phone: q.has("phone") });
const look = (cam: [number, number, number], at: [number, number, number], fov: number) => {
  s.camera.fov = fov;
  s.camera.position.set(...cam);
  s.camera.lookAt(...at);
  s.lens.focus = Number(q.get("focus") ?? Math.hypot(cam[0] - at[0], cam[1] - at[1], cam[2] - at[2]));
};
const face = q.get("portrait");
if (face) {
  const f = await model(face);
  f.group.rotation.y = face === "frog" ? 0.5 : 0.55;
  f.group.position.set(0, 0, 4.4);
  s.scene.add(f.group);
  const { Color } = await import("three");
  s.scene.background = new Color(COLOURS[face as FigureId]).multiplyScalar(0.55);
  look(face === "frog" ? [0, 0.95, 7.4] : [0.12, 1.0, 7.2], face === "frog" ? [0, 0.36, 4.4] : [0.1, 0.73, 4.5], face === "frog" ? 18 : 15);
  s.lens.blur = 0;
  s.lens.vignette = 0;
} else if (q.has("mark")) {
  const f = await model("mark");
  f.group.rotation.y = -0.5;
  f.group.position.set(0.02, -0.62, 4.4);
  s.scene.add(f.group);
  const { Color } = await import("three");
  s.scene.background = new Color("#123a7c").multiplyScalar(1.15);
  s.scene.environmentIntensity = 0.95;
  look([0, 1.75, 9.4], [-0.02, 0.2, 4.4], 27);
  s.lens.blur = 0;
  s.lens.vignette = 0.35;
} else {
  await s.build(["square", "safranbolu", "alacati", "goreme", "ayvalik", "assos", "bodrum", "amasra", "teagarden", ...Array.from({ length: 23 }, (_, i) => ((i + 9) % 8 === 0 ? "square" : "blank"))]);
  s.signs.write(STOPS.map((x) => ({ name: x.id[0].toUpperCase() + x.id.slice(1), note: "price" in x ? `${x.price} akçe` : "" })));
  const lv = (q.get("levels") ?? "3,4,4,0,4,2,3").split(",").map(Number);
  const own = (q.get("own") ?? "1,1,1,1,1,1,1").split(",").map(Number);
  for (let i = 0; i < 32; i += 1) s.set(i, i > 0 && i < 8 ? lv[i - 1] : 0, i % 8 === 0 || (i < 8 && !!own[i - 1]));
  for (const [n, i, dx] of [["kangal", 2, -0.2], ["frog", 3, 0.2]] as [string, number, number][]) {
    const f = await model(n);
    const g = new Group();
    g.add((await model("stand")).group, f.group);
    f.group.position.y = 0.064;
    const p = stopAt(i);
    g.position.set(p.x + dx, 0.001, p.z);
    g.scale.setScalar(0.42);
    g.rotation.y = 0.5;
    s.add(g);
  }
  look(v("cam", [0, 5.6, 15]), v("at", [0, 0.1, 5.6]), Number(q.get("fov") ?? 24));
  if (q.has("blur")) s.lens.blur = Number(q.get("blur"));
}
s.resize(innerWidth, innerHeight, devicePixelRatio);
s.frame(0.016);
s.frame(0.016);
Object.assign(window, { ready: true, stage: s });
