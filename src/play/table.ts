// The table: takes the moves of a game, asks the rules what comes of them, and then lets it be seen and heard.
// What is shown is worked out from the difference between two states of the game, so it can never tell a
// different story than the rules do.
import { BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, Vector4 } from "three";
import { clay } from "../scene/clay";
import { model, type Model } from "../scene/load";
import { stopAt as placeOf, type Stage } from "../scene/stage";
import { STOPS, STOP_INDEX, isDeed, type Town } from "../town/board";
import { think, play } from "../town/minds";
import * as R from "../town/rules";
import { Camera, type Pose } from "./camera";
import { DIE, FELT, throwFor } from "./dice";
import { COLOURS, Figure, type FigureId } from "./figures";
import type { Sounds } from "./sound";
import type { Words } from "./words";
import { Time, ease, mix } from "./time";

export interface View {
  game: R.Game;
  /** What the players' purses show; it follows the coins. */
  cash: Record<string, number>;
  busy: boolean;
  /** The last thing that happened, for the caption and for screen readers. */
  lines: { n: number; k: string; p?: R.Line["p"] }[];
  over: boolean;
  started: boolean;
}
export interface Options {
  stage: Stage;
  sounds: Sounds;
  game: R.Game;
  /** Throws laid down beforehand; when they run out the slice is over, or luck takes over. */
  throws: [number, number][];
  free: boolean;
  calm: () => boolean;
  rnd: () => number;
}
const UP = new Vector3(0, 1, 0);
const seatOffset = [new Vector3(-0.26, 0, 0.05), new Vector3(0.27, 0, 0.08)];

export class Table {
  view: View;
  time: Time;
  camera: Camera;
  phone = false;
  /** A card lies on the right (or below, on a phone). */
  private card = false;
  private figures: Figure[] = [];
  private flags = new Map<string, { group: Group; cloth: Mesh; open: number }>();
  private dice: Mesh[] = [];
  private coins!: InstancedMesh;
  private coinAt: { p: Vector3; q: Quaternion; s: number }[] = [];
  private stalls: { at: number; group: Group }[] = [];
  private listeners = new Set<() => void>();
  private count = 0;
  private words: Words | null = null;
  private shot: "wide" | "figure" | "tray" | "town" = "wide";
  private shotStop = 0;
  private o: Options;
  constructor(o: Options) {
    this.o = o;
    this.time = new Time(o.stage);
    this.camera = new Camera(o.stage, o.calm);
    this.view = { game: o.game, cash: this.purses(o.game), busy: true, lines: [], over: false, started: false };
  }
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => void this.listeners.delete(f);
  };
  snapshot = () => this.view;
  private set(v: Partial<View>) {
    this.view = { ...this.view, ...v };
    this.listeners.forEach((f) => f());
  }
  private purses = (g: R.Game) => Object.fromEntries(g.players.map((p) => [p.id, p.cash]));
  private say(k: string, p?: R.Line["p"]) {
    this.count += 1;
    this.set({ lines: [...this.view.lines.slice(-5), { n: this.count, k, p }] });
  }
  private get g() {
    return this.view.game;
  }

  // ---------- setting the table ----------

  signs(w: Words) {
    this.words = w;
    const g = this.g;
    this.o.stage.signs.write(STOPS.map((s) => ({ name: w.place(s.id), note: !isDeed(s) ? "" : g.deeds[s.id].owner ? w.rent(R.rentOf(g, s.id)) : w.money(s.price) })));
  }

  async build() {
    const { stage } = this.o;
    const [die, coin, stall] = await Promise.all([model("die"), model("coin"), model("stall")]);
    for (let i = 0; i < 2; i += 1) {
      const d = i ? die.parts.die.clone() : die.parts.die;
      d.scale.setScalar(die.parts.die.userData.scale * DIE);
      d.position.set(i * 0.7 - 0.5, FELT + DIE / 2, 0.3 - i * 0.35);
      d.rotation.y = 0.4 + i;
      stage.scene.add(d);
      this.dice.push(d);
    }
    this.coins = new InstancedMesh(coin.parts.coin.geometry, clay(), 24);
    this.coins.count = 0;
    this.coins.castShadow = this.coins.receiveShadow = true;
    this.coins.frustumCulled = false;
    this.coins.userData.s = coin.parts.coin.userData.scale;
    stage.add(this.coins);
    this.figures = await Promise.all(this.g.players.map((p) => new Figure(p.figure as FigureId, stage, this.time, this.o.sounds, this.o.calm).build()));
    this.g.players.forEach((p, i) => this.figures[i].put(this.spot(p.pos, i), this.facing(p.pos)));
    for (let i = 0; i < 32; i += 1) {
      const s = STOPS[i];
      const d = isDeed(s) ? this.g.deeds[s.id] : null;
      stage.set(i, d?.level ?? 0, !d || !!d.owner);
      const t = stage.towns[i];
      // The glaze comes in from the road.
      const road = placeOf(i);
      if (t && d) t.uniforms.uFrom.value.set(mix(road.x, t.group.position.x, 0.42), mix(road.z, t.group.position.z, 0.42));
      if (d?.owner) this.flag(s.id, d.owner, 1);
    }
    for (let k = 0; k < 3; k += 1) {
      const m = k ? await model("stall") : stall;
      this.stalls.push({ at: -1, group: m.group });
      stage.add(m.group);
    }
    this.market(true);
    stage.ticks.push((dt, t) => this.alive(dt, t));
    this.aim("wide");
    this.camera.jump();
  }
  private spot(i: number, seat: number) {
    const p = placeOf(i);
    const o = p.corner ? new Vector3(seat * 0.6 - 0.05, 0, 0.1 + seat * 0.2) : seatOffset[seat];
    return new Vector3(p.x, 0.002, p.z).add(o.clone().applyAxisAngle(UP, p.ry));
  }
  /** Figures look a little towards you, along the road. */
  private facing = (i: number) => placeOf(i).ry + 0.75;
  private flag(id: string, owner: string, open: number) {
    const i = STOP_INDEX.get(id)!;
    const t = this.o.stage.towns[i];
    this.flags.get(id)?.group.removeFromParent();
    const group = new Group();
    group.position.copy(t.flag ?? new Vector3(0.5, 0.02, 0.72));
    void model("pole").then((m) => group.add(m.group));
    const nx = 10;
    const ny = 4;
    const geo = new BufferGeometry();
    const n = (nx + 1) * (ny + 1);
    const c = new Color(COLOURS[R.playerById(this.g, owner)!.figure as FigureId]);
    c.convertLinearToSRGB();
    const fill = (v: number[]) => new Float32BufferAttribute(Array.from({ length: n }, () => v).flat(), v.length);
    geo.setAttribute("position", new Float32BufferAttribute(n * 3, 3));
    geo.setAttribute("normal", fill([0, 0, 1]));
    geo.setAttribute("aPaint", fill([c.r, c.g, c.b, 6 / 255]));
    geo.setAttribute("aLight", fill([1, 1, 1, 1]));
    geo.setAttribute("aStands", fill([1, 1, 1, 1]));
    geo.setAttribute("aEdge", fill([0]));
    const idx: number[] = [];
    for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) { const q = y * (nx + 1) + x; idx.push(q, q + nx + 1, q + nx + 2, q, q + nx + 2, q + 1); }
    geo.setIndex(idx);
    const m = clay();
    m.side = 2;
    const cloth = new Mesh(geo, m);
    cloth.castShadow = cloth.receiveShadow = true;
    cloth.frustumCulled = false;
    group.add(cloth);
    t.group.add(group);
    const f = { group, cloth, open };
    this.flags.set(id, f);
    return f;
  }
  /** What moves by itself: sails, boats, the balloon, flags. */
  private alive(dt: number, t: number) {
    const still = this.o.calm();
    this.o.stage.towns.forEach((m, i) => {
      const p = m.parts;
      const s = STOPS[i];
      const own = isDeed(s) && !!this.g.deeds[s.id].owner;
      if (p.wheel?.visible && !still) p.wheel.rotation.z -= dt * 0.55;
      if (p.balloon?.visible) {
        const at = p.balloon.userData.at as number[];
        const lift = (p.balloon.userData.lift as number | undefined) ?? 1;
        p.balloon.position.set(at[0] + (still ? 0 : Math.sin(t * 0.23) * 0.12 * lift), mix(at[1] - 0.62, at[1] + (still ? 0 : Math.sin(t * 0.5) * 0.05), lift), at[2] + (still ? 0 : Math.cos(t * 0.19) * 0.07 * lift));
        p.balloon.rotation.y = still ? 0 : t * 0.12;
      }
      for (const [k, b] of [["boat1", 0], ["boat2", 2], ["ferry", 4]] as const)
        if (p[k]) {
          const at = p[k].userData.at as number[];
          p[k].position.y = at[1] + (still || !own ? 0 : Math.sin(t * 1.1 + b) * 0.006);
          p[k].rotation.z = still || !own ? 0 : Math.sin(t * 0.9 + b * 2) * (k === "ferry" ? 0.012 : 0.05);
        }
    });
    for (const { cloth, open, group } of this.flags.values()) {
      const a = cloth.geometry.getAttribute("position") as Float32BufferAttribute;
      const w = still ? 0 : 1;
      const seed = group.id;
      for (let y = 0; y <= 4; y += 1)
        for (let x = 0; x <= 10; x += 1) {
          const u = x / 10;
          const wave = Math.sin(u * 5.5 - t * 4.2 + seed) * 0.022 * u * w * open;
          // Furled it hangs down along the pole; open it stands off, with a swallow tail.
          const notch = u > 0.72 ? (0.5 - Math.abs(y / 4 - 0.5)) * (u - 0.72) * 0.7 : 0;
          a.setXYZ(y * 11 + x, 0.008 + (0.27 * u - notch * 0.27) * mix(0.12, 1, open), 0.452 - (y / 4) * 0.16 * (1 - 0.12 * u) - (1 - open) * u * 0.16 - u * 0.012, wave);
        }
      a.needsUpdate = true;
      cloth.geometry.computeVertexNormals();
    }
  }

  // ---------- looking ----------

  private aim(shot: "wide" | "figure" | "tray" | "town", stop = this.shotStop) {
    this.shot = shot;
    this.shotStop = stop;
    const cam = this.camera;
    const ph = this.phone;
    const p = R.active(this.g);
    let pose: Pose;
    if (shot === "wide") {
      this.side(0);
      pose = ph ? { at: new Vector3(-1.75, 0.25, 5.2), dist: 13.5, az: -9, el: 29, up: 0.1, blur: 2.2 } : { at: new Vector3(-0.35, 0.3, 5.6), dist: 11.6, az: -13, el: 23, right: 0.15, blur: 2 };
    } else if (shot === "tray") pose = { at: new Vector3(0, 0, ph ? -0.3 : -0.55), dist: ph ? 12.6 : 7.6, az: 0, el: 55, up: ph ? 0.07 : 0.05, blur: 1.6 };
    else {
      const i = shot === "town" ? stop : p.pos;
      const place = placeOf(i);
      this.side(Math.floor(i / 8));
      const m = this.o.stage.towns[i].group.position;
      const at = cam.onTable(shot === "town" ? m.clone().lerp(new Vector3(place.x, 0, place.z), 0.25) : new Vector3(place.x, 0, place.z).lerp(m, 0.2));
      at.x = place.corner ? at.x + (ph ? 0.05 : 0.5) : mix(at.x, 0, 0.06);
      at.y = shot === "town" ? 0.32 : 0.26;
      pose = shot === "town" ? { at, dist: ph ? 9.2 : 6, az: at.x * -2 + 10, el: 25, right: this.card && !ph ? -0.15 : 0, up: ph ? (this.card ? 0.27 : 0.08) : 0.0, blur: 2 } : { at, dist: ph ? 9.6 : 7.2, az: at.x * -2.4 - 6, el: ph ? 31 : 26, right: this.card && !ph ? -0.15 : 0, up: ph ? (this.card ? 0.27 : 0.1) : 0.035, blur: 1.7 };
    }
    cam.goal = pose;
  }
  /** Turn the board the short way so that this side lies in front. */
  private side(s: number) {
    const to = -(s * Math.PI) / 2;
    const c = this.camera;
    c.spin = to + Math.round((c.spin - to) / (Math.PI * 2)) * Math.PI * 2;
  }
  layout(phone: boolean, jump = false) {
    this.phone = phone;
    this.aim(this.shot);
    if (jump) this.camera.jump();
  }
  setCard(on: boolean) {
    if (this.card === on) return;
    this.card = on;
    if (this.view.started) this.aim(on ? "town" : this.shot === "town" ? "figure" : this.shot, R.active(this.g).pos);
  }

  // ---------- playing ----------

  async begin() {
    this.set({ started: true });
    this.camera.pace = 0.95;
    this.aim("figure");
    this.say("start", { name: R.active(this.g).name });
    await this.time.wait(1.5);
    this.camera.pace = 0.5;
    this.say("turn", { name: R.active(this.g).name });
    this.set({ busy: false });
  }
  /** A move of the person at the table. */
  async move(m: Parameters<typeof play>[1]) {
    if (this.view.busy || R.active(this.g).mind || this.view.over) return;
    this.set({ busy: true });
    await this.show(m);
    while (R.active(this.g).mind && !this.view.over) await this.computer();
    if (!this.view.over) this.set({ busy: false });
  }
  private async computer() {
    await this.time.wait(0.55);
    let asked = 0;
    for (let guard = 0; guard < 24 && R.active(this.g).mind && !this.view.over; guard += 1) {
      const m = think(this.g, this.o.rnd, asked);
      if (m.do === "offer") {
        asked += 1;
        continue; // trading has no table in the slice yet
      }
      await this.show(m);
      await this.time.wait(m.do === "roll" ? 0.35 : 0.5);
    }
  }
  private async show(m: Parameters<typeof play>[1]) {
    const before = this.g;
    if (m.do === "roll") {
      const next = this.o.throws.shift() ?? R.throwDice(this.o.rnd);
      return this.roll(R.roll(before, next));
    }
    if (m.do === "end" && !this.o.free && !this.o.throws.length) {
      this.set({ over: true, game: before });
      this.say("sliceOver");
      this.camera.pace = 1.1;
      this.aim("wide");
      return;
    }
    const after = play(before, m, this.o.rnd);
    if (after === before) return;
    const who = before.turn;
    // The journey first; the purses only change once somebody has arrived.
    if (after.legs.length > (m.do === "go" ? 0 : before.legs.length)) {
      const p = after.players[who];
      if (after.players[who].tea < before.players[who].tea) this.o.sounds.play("tea", { gain: 0.9 });
      this.set({ game: { ...before, stage: "walk", players: before.players.map((q, i) => (i === who ? { ...q, tea: p.tea } : q)) } });
      this.camera.pace = 0.42;
      for (const leg of after.legs.slice(m.do === "go" ? 0 : before.legs.length)) await this.walk(who, leg);
      this.camera.pace = 0.5;
      this.say("arrived", { name: p.name, stop: STOPS[p.pos].id });
    }
    this.set({ game: after });
    if (m.do === "go") this.aim("figure");
    await this.differences(before, after, who);
    if (after.turn !== before.turn) {
      this.o.sounds.play("slip", { gain: 0.35 });
      this.aim("figure");
      this.say("turn", { name: R.active(after).name });
      if (after.day !== before.day) {
        await this.time.wait(0.5);
        this.market();
        this.signs(this.words!);
        this.say("market", { family: after.calendar[0] });
      }
      await this.time.wait(0.5);
    }
  }
  private async roll(after: R.Game) {
    const t = throwFor(after.dice!, this.o.rnd);
    const { sounds } = this.o;
    this.aim("tray");
    // Picked up …
    const from = this.dice.map((d) => ({ p: d.position.clone(), q: d.quaternion.clone() }));
    sounds.play("clack", { gain: 0.5, rate: 1.2 });
    sounds.play("clack", { gain: 0.35, rate: 1.1, delay: 0.11 });
    await this.time.run(this.o.calm() ? 0.15 : 0.42, (k) => this.dice.forEach((d, i) => { d.position.lerpVectors(from[i].p, t.poses[i][0].p, k); d.position.y += Math.sin(k * Math.PI) * 0.35; d.quaternion.slerpQuaternions(from[i].q, t.poses[i][0].q, k); }), ease.soft);
    if (!this.o.calm()) {
      // … shaken once in the hand …
      for (const s of [0, 0.12, 0.22]) sounds.play("clack", { gain: 0.4, rate: 1.15, delay: s });
      await this.time.run(0.3, (k) => this.dice.forEach((d, i) => { d.position.copy(t.poses[i][0].p); d.position.x += Math.sin(k * 25 + i * 2) * 0.05 * (1 - k); d.position.y += Math.cos(k * 31 + i) * 0.04 * (1 - k); }));
      // … and thrown.
      let next = 0;
      await this.time.run(t.seconds, (k) => {
        const f = Math.min(t.poses[0].length - 1, k * t.seconds * 60);
        const a = Math.floor(f);
        const b = Math.min(a + 1, t.poses[0].length - 1);
        this.dice.forEach((d, i) => { d.position.lerpVectors(t.poses[i][a].p, t.poses[i][b].p, f - a); d.quaternion.slerpQuaternions(t.poses[i][a].q, t.poses[i][b].q, f - a); });
        for (; next < t.knocks.length && t.knocks[next].t <= k * t.seconds; next += 1) {
          const h = t.knocks[next];
          const pan = this.dice[h.who].position.x * 0.3;
          const g = 0.12 + h.force * 0.95;
          if (h.on === "felt") { sounds.play("felt", { gain: g, rate: 1.12, pan }); sounds.play("clack", { gain: g * 0.4, rate: 0.72, pan }); }
          else if (h.on === "wood") { sounds.play("rim", { gain: g, rate: 0.92, pan }); sounds.play("felt", { gain: g * 0.3, pan }); }
          else sounds.play("clack", { gain: g * 1.3, rate: 1.1, pan });
        }
      });
    } else {
      this.dice.forEach((d, i) => { const e = t.poses[i][t.poses[i].length - 1]; d.position.copy(e.p); d.quaternion.copy(e.q); });
      sounds.play("felt", { gain: 0.8 });
    }
    // Lean in to read them.
    const lie = this.dice[0].position.clone().add(this.dice[1].position).multiplyScalar(0.5);
    const apart = this.dice[0].position.distanceTo(this.dice[1].position);
    this.camera.goal = { ...this.camera.goal, at: new Vector3(lie.x, 0.1, lie.z), dist: this.phone ? 8.6 + apart * 1.6 : 5.2 + apart * 0.7, el: 60 };
    this.set({ game: after });
    this.say("rolled", { name: R.active(after).name, a: after.dice![0], b: after.dice![1] });
    await this.time.wait(1);
    this.aim("figure");
    await this.time.wait(1.25);
  }
  private async walk(who: number, leg: R.Game["legs"][number]) {
    const f = this.figures[who];
    let n = 0;
    for (const i of leg.path) {
      const g = this.g;
      this.set({ game: { ...g, players: g.players.map((p, k) => (k === who ? { ...p, pos: i } : p)) } });
      this.aim("figure");
      n += 1;
      const last = n === leg.path.length;
      if (leg.by === "ferry") {
        const from = f.group.position.clone();
        const to = this.spot(i, who);
        await this.time.run(1.8, (k) => { f.group.position.lerpVectors(from, to, k); f.group.position.y = 0.002 + Math.sin(k * Math.PI) * 0.55; }, ease.both);
        this.o.sounds.play("wood");
      } else await f.step(this.spot(i, who), n, last);
    }
    await f.turn(this.facing(leg.path[leg.path.length - 1]), 0.3);
  }
  /** Everything else that is different now. */
  private async differences(a: R.Game, b: R.Game, who: number) {
    const f = this.figures[who];
    const change = b.players.map((p, i) => p.cash - a.players[i].cash);
    const debt = a.stage === "debt" && !b.debt ? a.debt : null;
    const taker = debt?.to.length ? b.players.findIndex((p) => p.id === debt.to[0]) : change.findIndex((n) => n > 0);
    const payer = debt ? who : change.findIndex((n) => n < 0);
    const fewer = Object.keys(b.deeds).filter((k) => b.deeds[k].level < a.deeds[k].level);
    if (fewer.length) {
      this.say("sold", { name: b.players[who].name, count: fewer.reduce((n, k) => n + a.deeds[k].level - b.deeds[k].level, 0) });
      await Promise.all(fewer.map((k) => this.lower(STOP_INDEX.get(k)!, b.deeds[k].level)));
    }
    const deed = Object.keys(b.deeds).find((k) => b.deeds[k].owner !== a.deeds[k].owner || b.deeds[k].level > a.deeds[k].level);
    const pos = b.players[who].pos;
    if (payer >= 0 && taker >= 0) {
      const id = STOPS[pos].id;
      this.say("paid", { name: b.players[payer].name, other: b.players[taker].name, amount: change[taker], stop: id });
      const near = this.figures[taker].group.position.clone();
      const here = this.figures[payer].group.position.clone();
      // Whoever is paid may be far away: then the coins go onto the plot, under the flag.
      const to = near.distanceTo(here) < 3 ? near.add(new Vector3(0.3, 0, 0.26)) : this.o.stage.towns[pos].group.localToWorld(new Vector3(0.12, 0.03, 0.72));
      void this.figures[payer].feel("pay");
      const had = b.players[payer].cash + change[taker];
      await this.pay(here, to, change[taker], (k) => this.purse({ [b.players[payer].id]: Math.round(had - change[taker] * k), [b.players[taker].id]: Math.round(a.players[taker].cash + change[taker] * k) }));
      void this.figures[taker].feel("win");
      await this.time.wait(0.5);
    } else if (payer >= 0) {
      const id = R.active(b).id;
      if (deed && !a.deeds[deed].owner) void f.turn(placeOf(pos).ry + Math.PI * 0.9, 0.35);
      await this.pay(f.group.position.clone(), new Vector3(placeOf(pos).x, 0.002, placeOf(pos).z).add(new Vector3(0.04, 0, 0.36).applyAxisAngle(UP, placeOf(pos).ry)), -change[payer], (k) => this.purse({ [id]: Math.round(a.players[payer].cash + change[payer] * k) }));
    } else if (taker >= 0) {
      this.o.sounds.play("purse");
      this.purse(this.purses(b));
    }
    if (deed) {
      const i = STOP_INDEX.get(deed)!;
      if (b.deeds[deed].owner && !a.deeds[deed].owner) await this.awaken(i, deed, b.deeds[deed].owner!);
      else if (b.deeds[deed].level > a.deeds[deed].level) await this.raise(i, deed, b.deeds[deed].level);
      void f.feel("proud");
      await this.time.wait(0.3);
      this.aim("figure");
    }
    if (b.players[who].tea > a.players[who].tea) {
      this.o.sounds.play("tea");
      this.say("tea", { name: b.players[who].name });
    }
    if (b.invited && !a.invited) this.say("invited", { name: b.players[who].name, family: b.calendar[1] });
    this.purse(this.purses(b));
    if (deed || fewer.length) this.signs(this.words!);
  }
  private purse(c: Record<string, number>) {
    this.set({ cash: { ...this.view.cash, ...c } });
  }
  private async pay(from: Vector3, to: Vector3, amount: number, count: (k: number) => void) {
    const n = Math.max(3, Math.min(14, Math.round(amount / 22)));
    const { sounds } = this.o;
    this.coins.count = n;
    this.coinAt = Array.from({ length: n }, () => ({ p: from.clone(), q: new Quaternion(), s: 0 }));
    const turn = Array.from({ length: n }, () => ({ axis: new Vector3(Math.random() - 0.5, 0.2, Math.random() - 0.5).normalize(), ry: Math.random() * 6, dx: (Math.random() - 0.5) * 0.022, dz: (Math.random() - 0.5) * 0.022 }));
    const quick = this.o.calm() ? 0.2 : 1;
    const gap = 0.105 * quick;
    const fly = 0.42 * quick;
    const total = gap * (n - 1) + fly;
    let down = 0;
    await this.time.run(total, (k) => {
      const t = k * total;
      for (let i = 0; i < n; i += 1) {
        const c = this.coinAt[i];
        const u = Math.max(0, Math.min(1, (t - i * gap) / fly));
        c.s = u > 0 ? Math.min(1, u * 6) : 0;
        c.p.lerpVectors(from, to, u);
        c.p.x += turn[i].dx * u;
        c.p.z += turn[i].dz * u;
        c.p.y = mix(from.y + 0.3, to.y + i * 0.0225, u) + 0.55 * 4 * u * (1 - u) * 0.6;
        c.q.setFromAxisAngle(turn[i].axis, (1 - u) * 9).multiply(new Quaternion().setFromAxisAngle(UP, turn[i].ry));
        if (u >= 1 && down === i) {
          down += 1;
          sounds.play("coin", { gain: 0.62 + 0.3 * (i / n), rate: 0.98 + i * 0.012, pan: this.o.stage.panOf(this.figures[0].group) * 0.5 });
          count(down / n);
        }
      }
      this.placeCoins();
    });
    count(1);
    void this.time.wait(0.8).then(async () => {
      sounds.play("purse", { gain: 0.5 });
      await this.time.run(0.28, (k) => { for (const c of this.coinAt) { c.s = 1 - k; c.p.y += 0.006; } this.placeCoins(); }, ease.in);
      this.coins.count = 0;
    });
    await this.time.wait(0.25);
  }
  private placeCoins() {
    const m = new Matrix4();
    const s = this.coins.userData.s as number;
    this.coinAt.forEach((c, i) => this.coins.setMatrixAt(i, m.compose(c.p, c.q, new Vector3().setScalar(Math.max(0.0001, c.s) * s))));
    this.coins.instanceMatrix.needsUpdate = true;
  }
  /** Bought: the raw clay is glazed, the lamps go on, the flag goes up. */
  private async awaken(i: number, id: string, owner: string) {
    const { stage, sounds } = this.o;
    const u = stage.towns[i].uniforms;
    this.say("bought", { name: R.playerById(this.g, owner)!.name, stop: id });
    this.camera.pace = 0.8;
    this.aim("town", i);
    await this.time.wait(0.45);
    sounds.play("glaze");
    this.camera.goal = { ...this.camera.goal, deep: 0.4, blur: 1.7 };
    await this.time.run(this.o.calm() ? 0.4 : 2.9, (k) => { u.uGlaze.value = Math.min(0.9985, k); }, ease.soft);
    u.uGlaze.value = 1;
    const f = this.flag(id, owner, 0);
    const y = f.group.position.y;
    f.group.position.y = y + 0.7;
    void this.time.run(0.9, (k) => { u.uLit.value = k; }, ease.soft);
    await this.time.run(0.2, (k) => { f.group.position.y = y + 0.7 * (1 - k); }, ease.in);
    sounds.play("block", { gain: 0.7, rate: 1.5 });
    sounds.play("coin", { gain: 0.25, rate: 1.5 });
    void this.time.wait(0.1).then(() => sounds.play("cloth", { gain: 0.8 }));
    await this.time.run(0.7, (k) => { f.open = k; }, (k) => 1 - Math.exp(-5 * k) * Math.cos(k * 9) * (1 - k));
    f.open = 1;
    this.camera.pace = 0.5;
  }
  /** Built: the piece comes from above, finds its socket and clicks. */
  private async raise(i: number, id: string, level: number) {
    const { stage, sounds } = this.o;
    const t = stage.towns[i];
    const u = t.uniforms;
    const great = level === R.LANDMARK;
    this.say(great ? "landmark" : "built", { name: R.active(this.g).name, stop: id, level });
    if (!t.parts.house1) return void sounds.play("plank", { gain: 0.4 });
    this.camera.pace = 0.7;
    this.aim("town", i);
    this.camera.goal = { ...this.camera.goal, deep: great ? 0.95 : 0.35, blur: 1.6 };
    const parts = Object.values(t.parts).filter((p) => p.userData.group === level && p.name !== "balloon");
    const own = (m: Mesh) => m.userData.scale as number;
    const stands = u.uStands.value as Vector4;
    const key = (["x", "y", "z", "w"] as const)[level - 1];
    const high = great ? 1.5 : 1.05;
    const at = (h: number, s: number) => parts.forEach((p) => { p.visible = true; p.position.y = (p.userData.at as number[])[1] + h; p.scale.setScalar(own(p) * s); });
    at(high, 0.001);
    sounds.play("slip", { gain: 0.4 });
    await this.time.run(0.4, (k) => at(high, k), ease.out);
    await this.time.run(great ? 0.8 : 0.42, (k) => { at(mix(high, great ? 0.5 : 0.36, k), 1); stands[key] = 0.25 * k; }, ease.both);
    await this.time.wait(0.12);
    await this.time.run(great ? 0.2 : 0.15, (k) => { at(mix(great ? 0.5 : 0.36, 0, k), 1); stands[key] = 0.25 + 0.75 * k; }, ease.in);
    const pan = stage.panOf(t.group);
    sounds.play("plank", { gain: 1, rate: great ? 0.72 : 1, pan });
    sounds.play("block", { gain: great ? 1 : 0.75, rate: great ? 0.7 : 1.12, pan, delay: 0.012 });
    sounds.play("coin", { gain: 0.16, rate: 1.7, pan, delay: 0.03 });
    if (great) sounds.play("stamp", { gain: 0.9, rate: 0.7 });
    stage.nudge(great ? 0.05 : 0.018);
    const others = Object.values(t.parts).filter((p) => p.visible && (p.userData.group as number) > 0 && (p.userData.group as number) < level);
    await this.time.run(0.4, (k) => {
      const b = Math.exp(-5 * k) * Math.abs(Math.sin(k * Math.PI * 3)) * (great ? 0.05 : 0.03);
      at(b, 1);
      if (great) others.forEach((p) => { p.position.y = (p.userData.at as number[])[1] + b * 0.6; });
    });
    at(0, 1);
    const balloon = great ? t.parts.balloon : null;
    if (balloon) {
      balloon.visible = true;
      balloon.userData.lift = 0;
      balloon.scale.setScalar(0.001);
      sounds.play("burner", { pan });
      await this.time.run(0.7, (k) => balloon.scale.setScalar(own(balloon) * k), ease.out);
      await this.time.run(this.o.calm() ? 0.3 : 2.6, (k) => { balloon.userData.lift = k; }, ease.soft);
    }
    await this.time.wait(0.35);
    this.camera.pace = 0.5;
  }
  /** Sold back: the houses are lifted out of their sockets. */
  private async lower(i: number, level: number) {
    const t = this.o.stage.towns[i];
    const parts = Object.values(t.parts).filter((p) => p.visible && (p.userData.group as number) > level);
    if (!parts.length) return;
    this.o.sounds.play("block", { gain: 0.6, rate: 1.3, pan: this.o.stage.panOf(t.group) });
    const v = t.uniforms.uStands.value as Vector4;
    await this.time.run(0.7, (k) => { for (const p of parts) { p.position.y = (p.userData.at as number[])[1] + k * 1.2; p.scale.setScalar((p.userData.scale as number) * (1 - 0.999 * Math.max(0, k * 2 - 1))); } (["x", "y", "z", "w"] as const).forEach((c, n) => { if (n >= level) v[c] = Math.min(v[c], 1 - k); }); }, ease.both);
    for (const p of parts) { p.visible = false; p.position.y = (p.userData.at as number[])[1]; p.scale.setScalar(p.userData.scale as number); }
  }
  /** The stalls stand where the market is today. */
  private market(now = false) {
    const f = this.g.calendar[0];
    const to = STOPS.map((s, i) => (s.kind === "town" && (s as Town).family === f ? i : -1)).filter((i) => i >= 0);
    this.stalls.forEach((s, k) => {
      const i = to[k];
      const t: Model = this.o.stage.towns[i];
      const from = s.group.position.clone();
      const p = new Vector3(-0.4, 0.03, 0.76).applyAxisAngle(UP, t.group.rotation.y).add(t.group.position);
      s.at = i;
      const place = () => { s.group.position.copy(p); s.group.rotation.y = t.group.rotation.y + 0.16; s.group.scale.setScalar(0.86); };
      if (now) return place();
      void this.time.run(0.45, (q) => { s.group.position.y = from.y + q * 1.4; s.group.scale.setScalar(0.86 * (1 - q * 0.999)); }, ease.in).then(async () => {
        place();
        await this.time.run(0.5, (q) => { s.group.position.y = p.y + (1 - q) * 1.4; s.group.scale.setScalar(0.86 * (0.001 + q * 0.999)); }, ease.in);
        if (i < 8) this.o.sounds.play("plank", { gain: 0.6, rate: 1.2 });
      });
    });
  }
}
